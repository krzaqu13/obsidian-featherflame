/**
 * Zapisy zmian struktury siatki PlotGridu i wpisów sekcji w plikach markdown.
 * Czysta warstwa Obsidian (vault / fileManager / workspace) — bez Node `fs`.
 */
import { App, MarkdownView, TFile } from 'obsidian';
import type { EditorView } from '@codemirror/view';
import type FeatherFlamePlugin from '../../main';
import { allowBeatMarkerMutation } from '../writing/beatSectionEditorExtension';
import type { Beat } from '../../models/Beat';
import { DEFAULT_ENTRY_CONFIDENCE, type EntryConfidence } from '../../models/EntryConfidence';
import type { SecretEventKind } from '../../models/Secret';
import { ArcDefinitionWriter } from '../../services/arcDefinitionWriter';
import {
	buildSectionId,
	fillMissingBeatSections,
	formatSubcolumnEntry,
	mergeBeatSections,
	normalizeOwnerId,
	normalizeSubcolumnName,
	parseBeatSections,
	parseSubcolumnList,
	removeBeatSection,
	renameBeatSectionHeading,
	rewriteBeatSectionId,
	upsertBeatSectionContent,
	uniqueSubcolumnSlug,
	type ExpectedBeatSection,
	type PlotGridSectionKind,
	type SectionEntry,
} from '../../services/beatSectionsLogic';
import { invalidateBeatSectionCache } from '../../services/PlotGridReader';
import { secretEventKey } from '../../services/secretMatchingLogic';

export type PlotGridColumnKind = PlotGridSectionKind;

export interface PlotGridColumnRef {
	filePath: string;
	id: string;
	kind: PlotGridColumnKind;
	label?: string;
}

export interface PlotGridChangeResult {
	affectedBeats: number;
	backups: number;
}

export interface BeatCellMeta {
	ownerLabel: string;
	subLabel?: string;
	/** Wpisy zastane z legacy FM przed migracją — przenoszone do nowej sekcji przy pierwszym zapisie. */
	seedEntries?: string[];
	seedStatuses?: EntryConfidence[];
}

const BACKUP_ROOT = '.feather-flame/backups';

/** Serwis operacji na podkolumnach właściciela i sekcjach komórek w beatach. */
export class PlotGridWriter {
	constructor(
		private readonly app: App,
		private readonly plugin: FeatherFlamePlugin,
	) {}

	private getFile(ref: { filePath: string }): TFile | null {
		const file = this.app.vault.getAbstractFileByPath(ref.filePath);
		return file instanceof TFile ? file : null;
	}

	private getBeatFile(filePath: string): TFile | null {
		const file = this.app.vault.getAbstractFileByPath(filePath);
		return file instanceof TFile ? file : null;
	}

	private sectionId(ref: PlotGridColumnRef, subSlug: string | null): string {
		return buildSectionId(ref.kind, ref.id, subSlug);
	}

	/** Reads subcolumns from frontmatter using the `subcolumns` key. */
	private parseSubcolumns(fm: Record<string, unknown>) {
		return parseSubcolumnList(fm['subcolumns'], fm['hidden_subcolumns']);
	}

	/** Writes subcolumns back to frontmatter using the `subcolumns` key. */
	private writeSubcolumns(fm: Record<string, unknown>, subcolumns: { slug: string; label: string }[]): void {
		if (subcolumns.length > 0) fm['subcolumns'] = subcolumns.map(formatSubcolumnEntry);
		else delete fm['subcolumns'];
	}

	private affectedBeatsForSection(beats: Beat[], sectionId: string): Beat[] {
		return beats.filter(beat =>
			beat.bodySectionIds?.includes(sectionId)
			|| (beat.cells[sectionId]?.length ?? 0) > 0,
		);
	}

	/** Kopiuje pliki przed zmianą destrukcyjną. Zwraca liczbę utworzonych kopii. */
	async backup(files: TFile[]): Promise<number> {
		const unique = Array.from(new Map(files.map(f => [f.path, f])).values());
		if (unique.length === 0) return 0;
		const stamp = new Date().toISOString().replace(/[:.]/g, '-');
		try {
			await this.plugin.bookService.ensureFolder(`${BACKUP_ROOT}/${stamp}`);
		} catch {
			return 0;
		}
		let count = 0;
		for (const file of unique) {
			try {
				const target = `${BACKUP_ROOT}/${stamp}/${file.path.replace(/\//g, '__')}`;
				await this.app.vault.copy(file, target);
				count++;
			} catch {
				// Kopia zapasowa nie może zablokować samej operacji.
			}
		}
		return count;
	}

	/**
	 * Modyfikuje treść pliku beatu: jeśli plik jest otwarty w edytorze MarkdownView,
	 * aplikuje minimalną zmianę przez API edytora (żeby nie nadpisać niezapisanego tekstu),
	 * a w przeciwnym razie przez `Vault.process`.
	 */
	async modifyBeatContent(file: TFile, transform: (content: string) => string): Promise<boolean> {
		const openView = this.findOpenMarkdownView(file.path);
		if (openView?.editor) {
			const editor = openView.editor;
			const current = editor.getValue();
			const next = transform(current);
			if (next === current) return false;

			let start = 0;
			const minLen = Math.min(current.length, next.length);
			while (start < minLen && current[start] === next[start]) start++;

			let endCurrent = current.length;
			let endNext = next.length;
			while (
				endCurrent > start
				&& endNext > start
				&& current[endCurrent - 1] === next[endNext - 1]
			) {
				endCurrent--;
				endNext--;
			}

			const cm = (editor as unknown as { cm?: EditorView }).cm;
			if (cm) {
				cm.dispatch({
					changes: { from: start, to: endCurrent, insert: next.slice(start, endNext) },
					annotations: allowBeatMarkerMutation.of(true),
				});
			} else {
				editor.replaceRange(
					next.slice(start, endNext),
					editor.offsetToPos(start),
					editor.offsetToPos(endCurrent),
				);
			}
			if (typeof (openView as unknown as { save?: () => Promise<void> }).save === 'function') {
				await (openView as unknown as { save: () => Promise<void> }).save();
			}
			invalidateBeatSectionCache(file.path);
			return true;
		}

		let changed = false;
		await this.app.vault.process(file, current => {
			const next = transform(current);
			if (next !== current) changed = true;
			return next;
		});
		if (changed) invalidateBeatSectionCache(file.path);
		return changed;
	}

	private findOpenMarkdownView(filePath: string): MarkdownView | null {
		const leaves = this.app.workspace.getLeavesOfType('markdown');
		for (const leaf of leaves) {
			if (leaf.view instanceof MarkdownView && leaf.view.file?.path === filePath) {
				return leaf.view;
			}
		}
		return null;
	}

	private resolveEntries(
		content: string,
		sectionId: string,
		meta: BeatCellMeta,
	): SectionEntry[] {
		const parsed = parseBeatSections(content);
		if (Object.prototype.hasOwnProperty.call(parsed.sections, sectionId)) {
			return [...(parsed.sections[sectionId] ?? [])];
		}
		if (meta.seedEntries && meta.seedEntries.length > 0) {
			return meta.seedEntries.map((text, idx) => ({
				text,
				status: meta.seedStatuses?.[idx] ?? DEFAULT_ENTRY_CONFIDENCE,
			}));
		}
		return [];
	}

	// =========================================================================
	// Operacje na pojedynczych wpisach komórek w sekcjach beatu
	// =========================================================================

	async addEntry(
		beatFilePath: string,
		sectionId: string,
		value: string,
		meta: BeatCellMeta,
		status: EntryConfidence = DEFAULT_ENTRY_CONFIDENCE,
	): Promise<void> {
		const file = this.getBeatFile(beatFilePath);
		if (!file) throw new Error('Beat file not found.');
		await this.modifyBeatContent(file, content => {
			const entries = this.resolveEntries(content, sectionId, meta);
			entries.push({ text: value, status });
			return upsertBeatSectionContent(content, sectionId, entries, {
				ownerLabel: meta.ownerLabel,
				subLabel: meta.subLabel,
				createIfEmpty: true,
			});
		});
	}

	async editEntry(
		beatFilePath: string,
		sectionId: string,
		index: number,
		value: string,
		meta: BeatCellMeta,
	): Promise<void> {
		const file = this.getBeatFile(beatFilePath);
		if (!file) throw new Error('Beat file not found.');
		await this.modifyBeatContent(file, content => {
			const entries = this.resolveEntries(content, sectionId, meta);
			if (index < 0 || index >= entries.length) return content;
			const current = entries[index]!;
			entries[index] = { text: value, status: current.status };
			return upsertBeatSectionContent(content, sectionId, entries, {
				ownerLabel: meta.ownerLabel,
				subLabel: meta.subLabel,
				createIfEmpty: true,
			});
		});
	}

	async deleteEntry(
		beatFilePath: string,
		sectionId: string,
		index: number,
		meta: BeatCellMeta,
	): Promise<void> {
		const file = this.getBeatFile(beatFilePath);
		if (!file) throw new Error('Beat file not found.');
		await this.modifyBeatContent(file, content => {
			const entries = this.resolveEntries(content, sectionId, meta);
			if (index < 0 || index >= entries.length) return content;
			entries.splice(index, 1);
			return upsertBeatSectionContent(content, sectionId, entries, {
				ownerLabel: meta.ownerLabel,
				subLabel: meta.subLabel,
				createIfEmpty: true,
			});
		});
	}

	async setEntryStatus(
		beatFilePath: string,
		sectionId: string,
		index: number,
		status: EntryConfidence,
		meta: BeatCellMeta,
	): Promise<void> {
		const file = this.getBeatFile(beatFilePath);
		if (!file) throw new Error('Beat file not found.');
		await this.modifyBeatContent(file, content => {
			const entries = this.resolveEntries(content, sectionId, meta);
			if (index < 0 || index >= entries.length) return content;
			entries[index] = { text: entries[index]!.text, status };
			return upsertBeatSectionContent(content, sectionId, entries, {
				ownerLabel: meta.ownerLabel,
				subLabel: meta.subLabel,
				createIfEmpty: true,
			});
		});
	}

	async fillMissingSections(
		beatFilePath: string,
		expectedSections: ExpectedBeatSection[],
	): Promise<boolean> {
		const file = this.getBeatFile(beatFilePath);
		if (!file) return false;
		return this.modifyBeatContent(file, content => fillMissingBeatSections(content, expectedSections));
	}

	// =========================================================================
	// Operacje na podkolumnach (stały slug + `slug | Nazwa` w pliku właściciela)
	// =========================================================================

	/** Dodaje podkolumnę do pliku właściciela. Opcjonalnie przenosi wpisy bez podkolumny. */
	async addSubcolumn(
		ref: PlotGridColumnRef,
		label: string,
		options?: { moveUnassignedFromBeats?: Beat[] },
	): Promise<{ slug: string; label: string }> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Column file not found.');

		const trimmed = label.trim();
		const targetNorm = normalizeSubcolumnName(trimmed);
		const ownerFm = (this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) as Record<string, unknown>;
		const current = this.parseSubcolumns(ownerFm);
		const existing = current.subcolumns.find(s => normalizeSubcolumnName(s.label) === targetNorm);
		const createdSlug = existing?.slug
			?? uniqueSubcolumnSlug(trimmed, current.subcolumns.map(s => s.slug));
		const baseId = this.sectionId(ref, null);
		const toMove = options?.moveUnassignedFromBeats?.length
			? this.affectedBeatsForSection(options.moveUnassignedFromBeats, baseId)
			: [];
		const beatFiles = toMove
			.map(beat => this.getBeatFile(beat.filePath))
			.filter((beatFile): beatFile is TFile => !!beatFile);
		if (beatFiles.length !== toMove.length) {
			throw new Error('Not all beats to be moved were found.');
		}
		if (toMove.length > 0) {
			const backupFiles = [file, ...beatFiles];
			const expectedBackups = new Set(backupFiles.map(backupFile => backupFile.path)).size;
			const backupsCreated = await this.backup(backupFiles);
			if (backupsCreated !== expectedBackups) {
				throw new Error(`Backup covered ${backupsCreated} of ${expectedBackups} files. Changes were cancelled.`);
			}
		}

		await this.app.fileManager.processFrontMatter(file, fm => {
			const parsed = this.parseSubcolumns(fm);
			const collision = parsed.subcolumns.find(s => normalizeSubcolumnName(s.label) === targetNorm);
			if (collision) {
				if (parsed.hiddenSlugs.includes(collision.slug)) {
					const remainingHidden = parsed.hiddenSlugs.filter(s => s !== collision.slug);
					if (remainingHidden.length > 0) fm['hidden_subcolumns'] = remainingHidden;
					else delete fm['hidden_subcolumns'];
					this.writeSubcolumns(fm, parsed.subcolumns);
					return;
				}
				throw new Error(`A subcolumn that conflicts with “${collision.label}” already exists.`);
			}

			const next = [...parsed.subcolumns, { slug: createdSlug, label: trimmed }];
			this.writeSubcolumns(fm, next);
			if (!fm['default_subcolumn']) {
				if (parsed.subcolumns.length === 0) fm['default_subcolumn'] = createdSlug;
				else if (parsed.subcolumns.length === 1) fm['default_subcolumn'] = parsed.subcolumns[0]!.slug;
			}
		});

		if (toMove.length > 0 && createdSlug) {
			const targetId = this.sectionId(ref, createdSlug);
			const ownerLabel = ref.label ?? ref.id;
			for (const beat of toMove) {
				const beatFile = this.getBeatFile(beat.filePath);
				if (!beatFile) continue;
				await this.modifyBeatContent(beatFile, content =>
					rewriteBeatSectionId(content, baseId, targetId, {
						ownerLabel,
						subLabel: trimmed,
					}),
				);
			}
		}

		return { slug: createdSlug, label: trimmed };
	}

	/** Przenosi wszystkie wpisy z komórki głównej do istniejącej podkolumny. */
	async moveUnassignedEntries(
		ref: PlotGridColumnRef,
		targetSlug: string,
		beats: Beat[],
	): Promise<PlotGridChangeResult> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Column file not found.');
		const fm = (this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) as Record<string, unknown>;
		const target = this.parseSubcolumns(fm)
			.subcolumns.find(sub => sub.slug === targetSlug);
		if (!target) throw new Error('Target subcolumn not found.');

		const sourceId = this.sectionId(ref, null);
		const targetId = this.sectionId(ref, target.slug);
		const affected = beats.filter(beat =>
			beat.bodySectionIds?.includes(sourceId)
			|| (beat.cells[sourceId]?.length ?? 0) > 0,
		);
		if (affected.length === 0) return { affectedBeats: 0, backups: 0 };
		const files = affected
			.map(beat => this.getBeatFile(beat.filePath))
			.filter((beatFile): beatFile is TFile => !!beatFile);
		if (files.length !== affected.length) {
			throw new Error('Not all beats to be moved were found.');
		}
		const expectedBackups = new Set(files.map(beatFile => beatFile.path)).size;
		const backups = await this.backup(files);
		if (backups !== expectedBackups) {
			throw new Error(`Backup covered ${backups} of ${expectedBackups} beats. The move was cancelled.`);
		}

		for (const beat of affected) {
			const beatFile = this.getBeatFile(beat.filePath);
			if (!beatFile) throw new Error(`Beat file not found: ${beat.filePath}`);
			await this.modifyBeatContent(beatFile, content =>
				rewriteBeatSectionId(content, sourceId, targetId, {
					ownerLabel: ref.label ?? ref.id,
					subLabel: target.label,
				}),
			);
		}
		return { affectedBeats: affected.length, backups };
	}

	/**
	 * Zmienia wyświetlaną nazwę podkolumny w pliku właściciela (slug pozostaje niezmienny).
	 * Opcjonalnie aktualizuje nagłówki `###` w beatach w jednej partii z kopią zapasową.
	 */
	async renameSubcolumn(
		ref: PlotGridColumnRef,
		slugOrLabel: string,
		toLabel: string,
		beats: Beat[],
		updateBeatHeadings = true,
	): Promise<PlotGridChangeResult> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Column file not found.');

		const trimmedTo = toLabel.trim();
		const targetNorm = normalizeSubcolumnName(trimmedTo);
		let targetSlug = '';
		let oldLabel = slugOrLabel;

		await this.app.fileManager.processFrontMatter(file, fm => {
			const parsed = this.parseSubcolumns(fm);
			const entry = parsed.subcolumns.find(s => s.slug === slugOrLabel || s.label === slugOrLabel);
			if (!entry) throw new Error(`Subcolumn “${slugOrLabel}” not found.`);

			const collision = parsed.subcolumns.find(
				s => s.slug !== entry.slug && normalizeSubcolumnName(s.label) === targetNorm,
			);
			if (collision) {
				throw new Error(`Name “${trimmedTo}” conflicts with the existing subcolumn “${collision.label}”.`);
			}

			targetSlug = entry.slug;
			oldLabel = entry.label;
			const next = parsed.subcolumns.map(s =>
				s.slug === entry.slug ? { slug: s.slug, label: trimmedTo } : s,
			);
			this.writeSubcolumns(fm, next);
			if (parsed.hiddenSlugs.length > 0) fm['hidden_subcolumns'] = parsed.hiddenSlugs;
		});

		if (ref.kind === 'arc' && oldLabel !== trimmedTo) {
			await new ArcDefinitionWriter(this.app, this.plugin).renameDefinition(ref.filePath, oldLabel, trimmedTo);
		}

		if (!updateBeatHeadings || !targetSlug) {
			return { affectedBeats: 0, backups: 0 };
		}

		const secId = this.sectionId(ref, targetSlug);
		const affected = this.affectedBeatsForSection(beats, secId);
		const beatFiles = affected
			.map(b => this.getBeatFile(b.filePath))
			.filter((f): f is TFile => !!f);
		const backups = await this.backup([file, ...beatFiles]);

		let updatedCount = 0;
		for (const beatFile of beatFiles) {
			const changed = await this.modifyBeatContent(beatFile, content =>
				renameBeatSectionHeading(content, secId, trimmedTo),
			);
			if (changed) updatedCount++;
		}
		return { affectedBeats: updatedCount, backups };
	}

	/** Zmienia kolejność widocznych podkolumn w pliku właściciela (ukryte zachowują pozycję). */
	async reorderSubcolumns(ref: PlotGridColumnRef, orderedVisibleSlugs: string[]): Promise<void> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Column file not found.');
		await this.app.fileManager.processFrontMatter(file, fm => {
			const parsed = this.parseSubcolumns(fm);
			const hiddenSet = new Set(parsed.hiddenSlugs);
			const bySlug = new Map(parsed.subcolumns.map(s => [s.slug, s]));
			const reorderedVisible = orderedVisibleSlugs
				.map(slug => bySlug.get(slug))
				.filter((s): s is { slug: string; label: string } => Boolean(s));

			let visIdx = 0;
			const next = parsed.subcolumns.map(item => {
				if (hiddenSet.has(item.slug)) return item;
				const replacement = reorderedVisible[visIdx++];
				return replacement ?? item;
			});
			this.writeSubcolumns(fm, next);
		});
	}

	/**
	 * Ukrywa podkolumnę: zapisuje jej slug w `hidden_subcolumns`,
	 * nie usuwając jej z `podkolumny` (zachowuje pozycję po przywróceniu).
	 */
	async hideSubcolumn(ref: PlotGridColumnRef, slugOrLabel: string): Promise<void> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Column file not found.');
		await this.app.fileManager.processFrontMatter(file, fm => {
			const parsed = this.parseSubcolumns(fm);
			const entry = parsed.subcolumns.find(s => s.slug === slugOrLabel || s.label === slugOrLabel);
			const slug = entry?.slug ?? slugOrLabel;
			this.writeSubcolumns(fm, parsed.subcolumns);
			if (!parsed.hiddenSlugs.includes(slug)) {
				fm['hidden_subcolumns'] = [...parsed.hiddenSlugs, slug];
			}
		});
	}

	/** Przywraca ukrytą podkolumnę w jej oryginalnym miejscu z `podkolumny`. */
	async unhideSubcolumn(ref: PlotGridColumnRef, slugOrLabel: string): Promise<void> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Column file not found.');
		await this.app.fileManager.processFrontMatter(file, fm => {
			const parsed = this.parseSubcolumns(fm);
			const entry = parsed.subcolumns.find(s => s.slug === slugOrLabel || s.label === slugOrLabel);
			const slug = entry?.slug ?? slugOrLabel;
			const remaining = parsed.hiddenSlugs.filter(s => s !== slug);
			if (remaining.length > 0) fm['hidden_subcolumns'] = remaining;
			else delete fm['hidden_subcolumns'];
			this.writeSubcolumns(fm, parsed.subcolumns);
		});
	}

	/** Removes a subcolumn and its sections in beats. Backs up files first. */
	async removeSubcolumn(
		ref: PlotGridColumnRef,
		slugOrLabel: string,
		beats: Beat[],
	): Promise<PlotGridChangeResult> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Column file not found.');

		let removedSlug = slugOrLabel;
		let removedLabel = slugOrLabel;
		await this.app.fileManager.processFrontMatter(file, fm => {
			const parsed = this.parseSubcolumns(fm);
			const entry = parsed.subcolumns.find(s => s.slug === slugOrLabel || s.label === slugOrLabel);
			if (entry) {
				removedSlug = entry.slug;
				removedLabel = entry.label;
			}
			const remainingCols = parsed.subcolumns.filter(s => s.slug !== removedSlug);
			const remainingHidden = parsed.hiddenSlugs.filter(s => s !== removedSlug);
			this.writeSubcolumns(fm, remainingCols);
			if (remainingHidden.length > 0) fm['hidden_subcolumns'] = remainingHidden;
			else delete fm['hidden_subcolumns'];
		});

		const secId = this.sectionId(ref, removedSlug);
		const affected = this.affectedBeatsForSection(beats, secId);
		const beatFiles = affected
			.map(b => this.getBeatFile(b.filePath))
			.filter((f): f is TFile => !!f);
		const backups = await this.backup([file, ...beatFiles]);

		if (ref.kind === 'arc') {
			await new ArcDefinitionWriter(this.app, this.plugin).removeDefinition(ref.filePath, removedLabel, false);
		}

		for (const beatFile of beatFiles) {
			await this.modifyBeatContent(beatFile, content => removeBeatSection(content, secId));
		}
		return { affectedBeats: affected.length, backups };
	}

	/**
	 * Merges the source subcolumn into the target subcolumn: appends its entries
	 * to the end of the target section in each beat and removes the source subcolumn.
	 */
	async mergeSubcolumn(
		ref: PlotGridColumnRef,
		sourceSlugOrLabel: string,
		targetSlugOrLabel: string,
		beats: Beat[],
	): Promise<PlotGridChangeResult> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Column file not found.');

		let sourceSlug = sourceSlugOrLabel;
		let sourceLabel = sourceSlugOrLabel;
		let targetSlug = targetSlugOrLabel;
		let targetLabel = targetSlugOrLabel;

		await this.app.fileManager.processFrontMatter(file, fm => {
			const parsed = this.parseSubcolumns(fm);
			const src = parsed.subcolumns.find(s => s.slug === sourceSlugOrLabel || s.label === sourceSlugOrLabel);
			const dst = parsed.subcolumns.find(s => s.slug === targetSlugOrLabel || s.label === targetSlugOrLabel);
			if (!src || !dst) throw new Error('Selected subcolumns to merge were not found.');
			if (src.slug === dst.slug) throw new Error('A subcolumn cannot be merged into itself.');
			sourceSlug = src.slug;
			sourceLabel = src.label;
			targetSlug = dst.slug;
			targetLabel = dst.label;

			const remaining = parsed.subcolumns.filter(s => s.slug !== src.slug);
			const remainingHidden = parsed.hiddenSlugs.filter(s => s !== src.slug);
			this.writeSubcolumns(fm, remaining);
			if (remainingHidden.length > 0) fm['hidden_subcolumns'] = remainingHidden;
			else delete fm['hidden_subcolumns'];
		});

		const srcSecId = this.sectionId(ref, sourceSlug);
		const dstSecId = this.sectionId(ref, targetSlug);
		const affected = this.affectedBeatsForSection(beats, srcSecId);
		const beatFiles = affected
			.map(b => this.getBeatFile(b.filePath))
			.filter((f): f is TFile => !!f);
		const backups = await this.backup([file, ...beatFiles]);

		if (ref.kind === 'arc') {
			await new ArcDefinitionWriter(this.app, this.plugin).removeDefinition(ref.filePath, sourceLabel, false);
		}

		const ownerLabel = ref.label ?? ref.id;
		for (const beatFile of beatFiles) {
			await this.modifyBeatContent(beatFile, content =>
				mergeBeatSections(content, srcSecId, dstSecId, {
					ownerLabel,
					subLabel: targetLabel,
				}),
			);
		}
		return { affectedBeats: affected.length, backups };
	}

	/** Toggles (adds or removes) a secret `S/P/R/U` event in the beat frontmatter. */
	async toggleSecretEvent(
		beatFilePath: string,
		secret: { id: string; filePath?: string },
		kind: SecretEventKind,
	): Promise<boolean> {
		const file = this.app.vault.getAbstractFileByPath(beatFilePath);
		if (!(file instanceof TFile)) throw new Error('Beat file not found.');

		const key = secretEventKey(kind);
		const aliasOf = (raw: unknown): string => {
			const str = String(raw ?? '').trim();
			const withAlias = str.match(/\[\[.*?\|(.*?)\]\]/);
			if (withAlias?.[1]) return withAlias[1].trim();
			const bare = str.match(/\[\[(.*?)\]\]/);
			if (bare?.[1]) return (bare[1].split('/').pop() ?? bare[1]).trim();
			return str;
		};

		let added = false;
		await this.app.fileManager.processFrontMatter(file, fm => {
			const toList = (val: unknown): string[] => Array.isArray(val)
				? val.map(v => String(v).trim()).filter(Boolean)
				: (typeof val === 'string' && val.trim() ? [val.trim()] : []);

			const currentList = toList(fm[key]);
			const hasEntry = currentList.some(item => aliasOf(item) === secret.id);

			if (hasEntry) {
				const next = currentList.filter(item => aliasOf(item) !== secret.id);
				if (next.length > 0) fm[key] = next;
				else delete fm[key];
				added = false;
			} else {
				const targetLink = secret.filePath
					? `[[${secret.filePath.replace(/\.md$/i, '')}|${secret.id}]]`
					: secret.id;
				fm[key] = [...currentList, targetLink];
				added = true;
			}
		});
		return added;
	}

	/** Saves approved links between a secret and beats after creating backups. */
	async linkSecretToBeats(
		secret: { id: string; filePath: string },
		beats: Beat[],
	): Promise<void> {
		if (beats.length === 0) throw new Error('No beats selected for linking.');
		const secretFile = this.app.vault.getAbstractFileByPath(secret.filePath);
		if (!(secretFile instanceof TFile)) throw new Error('Secret file not found.');
		const beatFiles = beats.map(beat => this.getBeatFile(beat.filePath));
		if (beatFiles.some(file => !file)) throw new Error('Not all beats to be linked were found.');
		const files = [secretFile, ...beatFiles.filter((file): file is TFile => !!file)];
		const expectedBackups = new Set(files.map(file => file.path)).size;
		const backupsCreated = await this.backup(files);
		if (backupsCreated !== expectedBackups) {
			throw new Error(`Backup covered ${backupsCreated} of ${expectedBackups} files. The link was not saved.`);
		}

		const eventsByBeat = new Map<string, SecretEventKind[]>();
		for (const [index, beat] of beats.entries()) {
			const kinds: SecretEventKind[] = beats.length === 1
				? ['seed', 'reveal']
				: index === 0
					? ['seed']
					: index === beats.length - 1
						? ['reveal']
						: ['partial'];
			eventsByBeat.set(beat.filePath, kinds);
		}

		for (const beat of beats) {
			const file = this.getBeatFile(beat.filePath);
			if (!file) throw new Error(`Beat file not found: ${beat.filePath}`);
			await this.app.fileManager.processFrontMatter(file, fm => {
				for (const kind of eventsByBeat.get(beat.filePath) ?? []) {
					const key = secretEventKey(kind);
					const values = (raw: unknown): string[] => Array.isArray(raw)
						? raw.map(value => String(value).trim()).filter(Boolean)
						: typeof raw === 'string' && raw.trim() ? [raw.trim()] : [];
					const alias = (raw: string): string => {
						const linked = raw.match(/\[\[.*?\|(.*?)\]\]/);
						if (linked?.[1]) return linked[1].trim();
						const bare = raw.match(/\[\[(.*?)\]\]/);
						return bare?.[1] ? (bare[1].split('/').pop() ?? bare[1]).trim() : raw.trim();
					};
					const current = values(fm[key]);
					if (current.some(value => alias(value) === secret.id)) continue;
					current.push(`[[${secret.filePath.replace(/\.md$/i, '')}|${secret.id}]]`);
					fm[key] = current;
				}
			});
		}

		const revealTarget = beats[beats.length - 1]!;
		await this.app.fileManager.processFrontMatter(secretFile, fm => {
			fm['reveal_target'] = revealTarget.name;
		});
	}
}
