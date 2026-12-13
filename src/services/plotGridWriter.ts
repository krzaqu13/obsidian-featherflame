/**
 * Zapisy zmian struktury siatki PlotGridu i wpisów sekcji w plikach markdown.
 * Czysta warstwa Obsidian (vault / fileManager / workspace) — bez Node `fs`.
 */
import { App, MarkdownView, TFile } from 'obsidian';
import type { EditorView } from '@codemirror/view';
import type FeatherFlamePlugin from '../main';
import { allowBeatMarkerMutation } from '../areas/writing/beatSectionEditorExtension';
import type { Beat } from '../models/Beat';
import { DEFAULT_ENTRY_CONFIDENCE, type EntryConfidence } from '../models/EntryConfidence';
import type { SecretEventKind } from '../models/Secret';
import { ArcDefinitionWriter } from './arcDefinitionWriter';
import {
	buildSectionId,
	fillMissingBeatSections,
	formatPodkolumnaEntry,
	mergeBeatSections,
	normalizeOwnerId,
	normalizeSubcolumnName,
	parseBeatSections,
	parsePodkolumnyList,
	removeBeatSection,
	renameBeatSectionHeading,
	rewriteBeatSectionId,
	upsertBeatSectionContent,
	uniqueSubcolumnSlug,
	type ExpectedBeatSection,
	type PlotGridSectionKind,
	type SectionEntry,
} from './beatSectionsLogic';
import { invalidateBeatSectionCache } from './PlotGridReader';
import { secretEventKeys } from './secretMatchingLogic';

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

	private affectedBeatsForSection(beats: Beat[], sectionId: string, extraLegacyKeys: string[] = []): Beat[] {
		const keys = [sectionId, ...extraLegacyKeys];
		return beats.filter(beat =>
			beat.bodySectionIds?.includes(sectionId)
			|| keys.some(k => (beat.cells[k]?.length ?? 0) > 0 || beat.legacyCellKeys?.includes(k)),
		);
	}

	private legacyMainCellKeys(beat: Beat, ref: PlotGridColumnRef): string[] {
		const expectedOwners = new Set([
			normalizeOwnerId(ref.id),
			normalizeOwnerId(ref.label ?? ref.id),
		]);
		const prefixes = [`${ref.kind}_`, 'kom_'];
		return (beat.legacyCellKeys ?? []).filter(key => {
			if (key.toLowerCase().endsWith('_stan')) return false;
			const lower = key.toLowerCase();
			return prefixes.some(prefix =>
				lower.startsWith(prefix)
				&& expectedOwners.has(normalizeOwnerId(key.slice(prefix.length))),
			);
		});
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
		if (!file) throw new Error('Nie znaleziono pliku beatu.');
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
		if (!file) throw new Error('Nie znaleziono pliku beatu.');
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
		if (!file) throw new Error('Nie znaleziono pliku beatu.');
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
		if (!file) throw new Error('Nie znaleziono pliku beatu.');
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
		if (!file) throw new Error('Nie znaleziono pliku kolumny.');

		const trimmed = label.trim();
		const targetNorm = normalizeSubcolumnName(trimmed);
		const ownerFm = (this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) as Record<string, unknown>;
		const current = parsePodkolumnyList(ownerFm['podkolumny'], ownerFm['hidden_subcolumns']);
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
			throw new Error('Nie znaleziono wszystkich beatów do przeniesienia.');
		}
		if (toMove.length > 0) {
			const backupFiles = [file, ...beatFiles];
			const expectedBackups = new Set(backupFiles.map(backupFile => backupFile.path)).size;
			const backupsCreated = await this.backup(backupFiles);
			if (backupsCreated !== expectedBackups) {
				throw new Error(`Kopia zapasowa objęła ${backupsCreated} z ${expectedBackups} plików. Zmiany zostały anulowane.`);
			}
		}

		await this.app.fileManager.processFrontMatter(file, fm => {
			const parsed = parsePodkolumnyList(fm['podkolumny'], fm['hidden_subcolumns']);
			const collision = parsed.subcolumns.find(s => normalizeSubcolumnName(s.label) === targetNorm);
			if (collision) {
				if (parsed.hiddenSlugs.includes(collision.slug)) {
					const remainingHidden = parsed.hiddenSlugs.filter(s => s !== collision.slug);
					if (remainingHidden.length > 0) fm['hidden_subcolumns'] = remainingHidden;
					else delete fm['hidden_subcolumns'];
					fm['podkolumny'] = parsed.subcolumns.map(formatPodkolumnaEntry);
					return;
				}
				throw new Error(`Podkolumna o nazwie kolidującej z „${collision.label}" już istnieje.`);
			}

			const next = [...parsed.subcolumns, { slug: createdSlug, label: trimmed }];
			fm['podkolumny'] = next.map(formatPodkolumnaEntry);
			if (!fm['podkolumna_domyslna']) {
				if (parsed.subcolumns.length === 0) fm['podkolumna_domyslna'] = createdSlug;
				else if (parsed.subcolumns.length === 1) fm['podkolumna_domyslna'] = parsed.subcolumns[0]!.slug;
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
		if (!file) throw new Error('Nie znaleziono pliku kolumny.');
		const fm = (this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) as Record<string, unknown>;
		const target = parsePodkolumnyList(fm['podkolumny'], fm['hidden_subcolumns'])
			.subcolumns.find(sub => sub.slug === targetSlug);
		if (!target) throw new Error('Nie znaleziono docelowej podkolumny.');

		const sourceId = this.sectionId(ref, null);
		const targetId = this.sectionId(ref, target.slug);
		const affected = beats.filter(beat =>
			beat.bodySectionIds?.includes(sourceId)
			|| (beat.cells[sourceId]?.length ?? 0) > 0
			|| this.legacyMainCellKeys(beat, ref).length > 0,
		);
		if (affected.length === 0) return { affectedBeats: 0, backups: 0 };
		const files = affected
			.map(beat => this.getBeatFile(beat.filePath))
			.filter((beatFile): beatFile is TFile => !!beatFile);
		if (files.length !== affected.length) {
			throw new Error('Nie znaleziono wszystkich beatów do przeniesienia.');
		}
		const expectedBackups = new Set(files.map(beatFile => beatFile.path)).size;
		const backups = await this.backup(files);
		if (backups !== expectedBackups) {
			throw new Error(`Kopia zapasowa objęła ${backups} z ${expectedBackups} beatów. Przenoszenie zostało anulowane.`);
		}

		for (const beat of affected) {
			const beatFile = this.getBeatFile(beat.filePath);
			if (!beatFile) throw new Error(`Nie znaleziono pliku beatu: ${beat.filePath}`);
			const legacyKeys = this.legacyMainCellKeys(beat, ref);
			const legacyEntries: SectionEntry[] = legacyKeys.flatMap(key =>
				(beat.legacyCells?.[key] ?? []).map((text, index) => ({
					text,
					status: beat.legacyEntryStatuses?.[key]?.[index] ?? DEFAULT_ENTRY_CONFIDENCE,
				})),
			);
			await this.modifyBeatContent(beatFile, content => {
				const rewritten = rewriteBeatSectionId(content, sourceId, targetId, {
					ownerLabel: ref.label ?? ref.id,
					subLabel: target.label,
				});
				if (legacyEntries.length === 0) return rewritten;
				const targetEntries = parseBeatSections(rewritten).sections[targetId] ?? [];
				return upsertBeatSectionContent(rewritten, targetId, [...targetEntries, ...legacyEntries], {
					ownerLabel: ref.label ?? ref.id,
					subLabel: target.label,
				});
			});
			if (legacyKeys.length > 0) {
				await this.app.fileManager.processFrontMatter(beatFile, fm => {
					for (const key of legacyKeys) {
						delete fm[key];
						delete fm[`${key}_stan`];
					}
				});
			}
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
		if (!file) throw new Error('Nie znaleziono pliku kolumny.');

		const trimmedTo = toLabel.trim();
		const targetNorm = normalizeSubcolumnName(trimmedTo);
		let targetSlug = '';
		let oldLabel = slugOrLabel;

		await this.app.fileManager.processFrontMatter(file, fm => {
			const parsed = parsePodkolumnyList(fm['podkolumny'], fm['hidden_subcolumns']);
			const entry = parsed.subcolumns.find(s => s.slug === slugOrLabel || s.label === slugOrLabel);
			if (!entry) throw new Error(`Nie znaleziono podkolumny „${slugOrLabel}".`);

			const collision = parsed.subcolumns.find(
				s => s.slug !== entry.slug && normalizeSubcolumnName(s.label) === targetNorm,
			);
			if (collision) {
				throw new Error(`Nazwa „${trimmedTo}" koliduje z istniejącą podkolumną „${collision.label}".`);
			}

			targetSlug = entry.slug;
			oldLabel = entry.label;
			const next = parsed.subcolumns.map(s =>
				s.slug === entry.slug ? { slug: s.slug, label: trimmedTo } : s,
			);
			fm['podkolumny'] = next.map(formatPodkolumnaEntry);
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
		if (!file) throw new Error('Nie znaleziono pliku kolumny.');
		await this.app.fileManager.processFrontMatter(file, fm => {
			const parsed = parsePodkolumnyList(fm['podkolumny'], fm['hidden_subcolumns']);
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
			fm['podkolumny'] = next.map(formatPodkolumnaEntry);
		});
	}

	/**
	 * Ukrywa podkolumnę: zapisuje jej slug w `hidden_subcolumns`,
	 * nie usuwając jej z `podkolumny` (zachowuje pozycję po przywróceniu).
	 */
	async hideSubcolumn(ref: PlotGridColumnRef, slugOrLabel: string): Promise<void> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Nie znaleziono pliku kolumny.');
		await this.app.fileManager.processFrontMatter(file, fm => {
			const parsed = parsePodkolumnyList(fm['podkolumny'], fm['hidden_subcolumns']);
			const entry = parsed.subcolumns.find(s => s.slug === slugOrLabel || s.label === slugOrLabel);
			const slug = entry?.slug ?? slugOrLabel;
			fm['podkolumny'] = parsed.subcolumns.map(formatPodkolumnaEntry);
			if (!parsed.hiddenSlugs.includes(slug)) {
				fm['hidden_subcolumns'] = [...parsed.hiddenSlugs, slug];
			}
		});
	}

	/** Przywraca ukrytą podkolumnę w jej oryginalnym miejscu z `podkolumny`. */
	async unhideSubcolumn(ref: PlotGridColumnRef, slugOrLabel: string): Promise<void> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Nie znaleziono pliku kolumny.');
		await this.app.fileManager.processFrontMatter(file, fm => {
			const parsed = parsePodkolumnyList(fm['podkolumny'], fm['hidden_subcolumns']);
			const entry = parsed.subcolumns.find(s => s.slug === slugOrLabel || s.label === slugOrLabel);
			const slug = entry?.slug ?? slugOrLabel;
			const remaining = parsed.hiddenSlugs.filter(s => s !== slug);
			if (remaining.length > 0) fm['hidden_subcolumns'] = remaining;
			else delete fm['hidden_subcolumns'];
			fm['podkolumny'] = parsed.subcolumns.map(formatPodkolumnaEntry);
		});
	}

	/** Usuwa podkolumnę wraz z sekcjami w beatach. Robi kopię zapasową przed zmianą. */
	async removeSubcolumn(
		ref: PlotGridColumnRef,
		slugOrLabel: string,
		beats: Beat[],
	): Promise<PlotGridChangeResult> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Nie znaleziono pliku kolumny.');

		let removedSlug = slugOrLabel;
		let removedLabel = slugOrLabel;
		await this.app.fileManager.processFrontMatter(file, fm => {
			const parsed = parsePodkolumnyList(fm['podkolumny'], fm['hidden_subcolumns']);
			const entry = parsed.subcolumns.find(s => s.slug === slugOrLabel || s.label === slugOrLabel);
			if (entry) {
				removedSlug = entry.slug;
				removedLabel = entry.label;
			}
			const remainingCols = parsed.subcolumns.filter(s => s.slug !== removedSlug);
			const remainingHidden = parsed.hiddenSlugs.filter(s => s !== removedSlug);
			if (remainingCols.length > 0) fm['podkolumny'] = remainingCols.map(formatPodkolumnaEntry);
			else delete fm['podkolumny'];
			if (remainingHidden.length > 0) fm['hidden_subcolumns'] = remainingHidden;
			else delete fm['hidden_subcolumns'];
		});

		const secId = this.sectionId(ref, removedSlug);
		const legacyKeys = [
			`${ref.kind}_${ref.id}_${removedLabel}`,
			`kom_${ref.id}_${removedLabel}`,
			`${ref.kind}_${ref.id}_${removedSlug}`,
			`kom_${ref.id}_${removedSlug}`,
			`${ref.kind}_${normalizeOwnerId(ref.id)}_${removedLabel}`,
		];
		const affected = this.affectedBeatsForSection(beats, secId, legacyKeys);
		const beatFiles = affected
			.map(b => this.getBeatFile(b.filePath))
			.filter((f): f is TFile => !!f);
		const backups = await this.backup([file, ...beatFiles]);

		if (ref.kind === 'arc') {
			await new ArcDefinitionWriter(this.app, this.plugin).removeDefinition(ref.filePath, removedLabel, false);
		}

		for (const beatFile of beatFiles) {
			await this.modifyBeatContent(beatFile, content => removeBeatSection(content, secId));
			await this.app.fileManager.processFrontMatter(beatFile, fm => {
				for (const old of legacyKeys) {
					delete fm[old];
					delete fm[`${old}_stan`];
				}
			});
		}
		return { affectedBeats: affected.length, backups };
	}

	/**
	 * Scala podkolumnę źródłową z docelową: dopisuje jej wpisy na koniec docelowej
	 * sekcji w każdym beacie i usuwa podkolumnę źródłową.
	 */
	async mergeSubcolumn(
		ref: PlotGridColumnRef,
		sourceSlugOrLabel: string,
		targetSlugOrLabel: string,
		beats: Beat[],
	): Promise<PlotGridChangeResult> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Nie znaleziono pliku kolumny.');

		let sourceSlug = sourceSlugOrLabel;
		let sourceLabel = sourceSlugOrLabel;
		let targetSlug = targetSlugOrLabel;
		let targetLabel = targetSlugOrLabel;

		await this.app.fileManager.processFrontMatter(file, fm => {
			const parsed = parsePodkolumnyList(fm['podkolumny'], fm['hidden_subcolumns']);
			const src = parsed.subcolumns.find(s => s.slug === sourceSlugOrLabel || s.label === sourceSlugOrLabel);
			const dst = parsed.subcolumns.find(s => s.slug === targetSlugOrLabel || s.label === targetSlugOrLabel);
			if (!src || !dst) throw new Error('Nie znaleziono wskazanych podkolumn do scalenia.');
			if (src.slug === dst.slug) throw new Error('Nie można scalić podkolumny samej ze sobą.');
			sourceSlug = src.slug;
			sourceLabel = src.label;
			targetSlug = dst.slug;
			targetLabel = dst.label;

			const remaining = parsed.subcolumns.filter(s => s.slug !== src.slug);
			const remainingHidden = parsed.hiddenSlugs.filter(s => s !== src.slug);
			fm['podkolumny'] = remaining.map(formatPodkolumnaEntry);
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

	/** Przełącza (dodaje lub usuwa) zdarzenie sekretu `S/P/R/U` we frontmatterze beatu. */
	async toggleSecretEvent(
		beatFilePath: string,
		secret: { id: string; filePath?: string },
		kind: SecretEventKind,
	): Promise<boolean> {
		const file = this.app.vault.getAbstractFileByPath(beatFilePath);
		if (!(file instanceof TFile)) throw new Error('Nie znaleziono pliku beatu.');

		const { primary, legacy } = secretEventKeys(kind);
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

			const primaryList = toList(fm[primary]);
			const legacyList = toList(fm[legacy]);
			const hasPrimary = primaryList.some(item => aliasOf(item) === secret.id);
			const hasLegacy = legacyList.some(item => aliasOf(item) === secret.id);

			if (hasPrimary || hasLegacy) {
				const nextPrimary = primaryList.filter(item => aliasOf(item) !== secret.id);
				const nextLegacy = legacyList.filter(item => aliasOf(item) !== secret.id);
				if (nextPrimary.length > 0) fm[primary] = nextPrimary;
				else delete fm[primary];
				if (nextLegacy.length > 0) fm[legacy] = nextLegacy;
				else delete fm[legacy];
				added = false;
			} else {
				const targetLink = secret.filePath
					? `[[${secret.filePath.replace(/\.md$/i, '')}|${secret.id}]]`
					: secret.id;
				fm[primary] = [...primaryList, targetLink];
				added = true;
			}
		});
		return added;
	}

	/** Zapisuje zatwierdzone powiązanie sekretu z beatami po utworzeniu kopii. */
	async linkSecretToBeats(
		secret: { id: string; filePath: string },
		beats: Beat[],
	): Promise<void> {
		if (beats.length === 0) throw new Error('Nie wybrano beatów do powiązania.');
		const secretFile = this.app.vault.getAbstractFileByPath(secret.filePath);
		if (!(secretFile instanceof TFile)) throw new Error('Nie znaleziono pliku sekretu.');
		const beatFiles = beats.map(beat => this.getBeatFile(beat.filePath));
		if (beatFiles.some(file => !file)) throw new Error('Nie znaleziono wszystkich beatów do powiązania.');
		const files = [secretFile, ...beatFiles.filter((file): file is TFile => !!file)];
		const expectedBackups = new Set(files.map(file => file.path)).size;
		const backupsCreated = await this.backup(files);
		if (backupsCreated !== expectedBackups) {
			throw new Error(`Kopia zapasowa objęła ${backupsCreated} z ${expectedBackups} plików. Powiązanie nie zostało zapisane.`);
		}

		const eventsByBeat = new Map<string, SecretEventKind[]>();
		for (const [index, beat] of beats.entries()) {
			const kinds: SecretEventKind[] = beats.length === 1
				? ['zasiew', 'pelne']
				: index === 0
					? ['zasiew']
					: index === beats.length - 1
						? ['pelne']
						: ['czesciowo'];
			eventsByBeat.set(beat.filePath, kinds);
		}

		for (const beat of beats) {
			const file = this.getBeatFile(beat.filePath);
			if (!file) throw new Error(`Nie znaleziono pliku beatu: ${beat.filePath}`);
			await this.app.fileManager.processFrontMatter(file, fm => {
				for (const kind of eventsByBeat.get(beat.filePath) ?? []) {
					const { primary, legacy } = secretEventKeys(kind);
					const values = (raw: unknown): string[] => Array.isArray(raw)
						? raw.map(value => String(value).trim()).filter(Boolean)
						: typeof raw === 'string' && raw.trim() ? [raw.trim()] : [];
					const alias = (raw: string): string => {
						const linked = raw.match(/\[\[.*?\|(.*?)\]\]/);
						if (linked?.[1]) return linked[1].trim();
						const bare = raw.match(/\[\[(.*?)\]\]/);
						return bare?.[1] ? (bare[1].split('/').pop() ?? bare[1]).trim() : raw.trim();
					};
					const currentPrimary = values(fm[primary]);
					const currentLegacy = values(fm[legacy]);
					if ([...currentPrimary, ...currentLegacy].some(value => alias(value) === secret.id)) continue;
					currentPrimary.push(`[[${secret.filePath.replace(/\.md$/i, '')}|${secret.id}]]`);
					fm[primary] = currentPrimary;
				}
			});
		}

		const revealTarget = beats[beats.length - 1]!;
		await this.app.fileManager.processFrontMatter(secretFile, fm => {
			fm['reveal_target'] = revealTarget.name;
		});
	}
}
