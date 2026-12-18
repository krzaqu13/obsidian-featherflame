/**
 * Writes arc subcolumn definitions. Definitions may live in the YAML map
 * `definitions:` or in the body under `## Definitions` / `### Name` — the
 * existing location is used so the user's data is not duplicated.
 */
import { App, TFile } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import { removeRecordKey, renameRecordKey } from './arcDefinitionLogic';
import {
	formatSubcolumnEntry,
	normalizeSubcolumnName,
	parseSubcolumnList,
	uniqueSubcolumnSlug,
} from './beatSectionsLogic';

const BACKUP_ROOT = '.feather-flame/backups';

export interface ArcDefinitionUpdate {
	text?: string;
	status?: string;
	notes?: string;
	mirror?: string;
	/** When true, adds the definition name to `subcolumns:` (and removes from `hidden_subcolumns`). */
	addAsSubcolumn?: boolean;
}

export class ArcDefinitionWriter {
	constructor(
		private readonly app: App,
		private readonly plugin: FeatherFlamePlugin,
	) {}

	private getFile(filePath: string): TFile | null {
		const file = this.app.vault.getAbstractFileByPath(filePath);
		return file instanceof TFile ? file : null;
	}

	private async backup(file: TFile): Promise<void> {
		try {
			const stamp = new Date().toISOString().replace(/[:.]/g, '-');
			const folder = `${BACKUP_ROOT}/${stamp}`;
			await this.plugin.bookService.ensureFolder(folder);
			await this.app.vault.copy(file, `${folder}/${file.path.replace(/\//g, '__')}`);
		} catch {
			// Backup failure must not block editing.
		}
	}

	/** Finds the `### name` section under `## Definitions`. */
	private bodySection(content: string, name: string): { start: number; end: number } | null {
		const defs = content.match(/^##\s+Definitions?\s*$/im);
		if (!defs || defs.index === undefined) return null;
		const after = content.slice(defs.index + defs[0].length);
		const heading = new RegExp(`^###\\s+${this.escape(name)}\\s*$`, 'im');
		const found = heading.exec(after);
		if (!found || found.index === undefined) return null;
		const start = defs.index + defs[0].length + found.index;
		const rest = after.slice(found.index + found[0].length);
		const next = rest.search(/^#{1,3}\s+/m);
		const end = next >= 0 ? start + found[0].length + next : content.length;
		return { start, end };
	}

	private escape(value: string): string {
		return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	}

	/** Saves (or creates) a subcolumn definition / aspect of an arc. */
	async setDefinition(filePath: string, name: string, update: ArcDefinitionUpdate): Promise<void> {
		const file = this.getFile(filePath);
		if (!file) throw new Error('Arc file not found.');
		const trimmed = name.trim();
		if (!trimmed) throw new Error('Definition name cannot be empty.');

		if (update.text !== undefined) {
			const trimmedText = update.text.trim();
			const content = await this.app.vault.read(file);
			const section = this.bodySection(content, trimmed);
			if (section) {
				if (trimmedText) {
					const heading = `### ${trimmed}\n${trimmedText}\n\n`;
					await this.app.vault.process(file, current => {
						const found = this.bodySection(current, trimmed);
						if (!found) return current;
						return `${current.slice(0, found.start)}${heading}${current.slice(found.end)}`;
					});
				} else {
					await this.app.vault.process(file, current => {
						const found = this.bodySection(current, trimmed);
						if (!found) return current;
						return `${current.slice(0, found.start)}${current.slice(found.end)}`;
					});
				}
			} else {
				await this.app.fileManager.processFrontMatter(file, fm => {
					const defs = fm['definitions'] && typeof fm['definitions'] === 'object' && !Array.isArray(fm['definitions'])
						? { ...(fm['definitions'] as Record<string, unknown>) }
						: {};
					if (trimmedText) {
						defs[trimmed] = trimmedText;
					} else {
						delete defs[trimmed];
					}
					if (Object.keys(defs).length > 0) fm['definitions'] = defs;
					else delete fm['definitions'];
				});
			}
		}

		await this.app.fileManager.processFrontMatter(file, fm => {
			const writeMap = (key: string, value: string | undefined): void => {
				const map = fm[key] && typeof fm[key] === 'object' && !Array.isArray(fm[key])
					? { ...(fm[key] as Record<string, unknown>) }
					: {};
				if (value && value.trim()) map[trimmed] = value.trim();
				else delete map[trimmed];
				if (Object.keys(map).length > 0) fm[key] = map;
				else delete fm[key];
			};
			if (update.status !== undefined) writeMap('definition_status', update.status);
			if (update.notes !== undefined) writeMap('notes', update.notes);
			if (update.mirror !== undefined) writeMap('mirror', update.mirror);

			if (update.addAsSubcolumn) {
				const parsed = parseSubcolumnList(fm['subcolumns'], fm['hidden_subcolumns']);
				const targetNorm = normalizeSubcolumnName(trimmed);
				const existing = parsed.subcolumns.find(
					s => normalizeSubcolumnName(s.label) === targetNorm || s.slug === trimmed,
				);
				const sub = existing ?? {
					slug: uniqueSubcolumnSlug(trimmed, parsed.subcolumns.map(s => s.slug)),
					label: trimmed,
				};
				const nextList = existing ? parsed.subcolumns : [...parsed.subcolumns, sub];
				fm['subcolumns'] = nextList.map(formatSubcolumnEntry);
				const filteredHidden = parsed.hiddenSlugs.filter(slug => slug !== sub.slug);
				if (filteredHidden.length > 0) fm['hidden_subcolumns'] = filteredHidden;
				else delete fm['hidden_subcolumns'];
			}
		});
	}

	/** Renames a definition and all related metadata. */
	async renameDefinition(filePath: string, from: string, to: string): Promise<void> {
		const file = this.getFile(filePath);
		if (!file) return;
		const trimmedTo = to.trim();
		if (!trimmedTo || from === trimmedTo) return;

		const content = await this.app.vault.read(file);
		if (this.bodySection(content, from)) {
			await this.app.vault.process(file, current => {
				const found = this.bodySection(current, from);
				if (!found) return current;
				const slice = current.slice(found.start, found.end);
				const updated = slice.replace(
					new RegExp(`^###\\s+${this.escape(from)}\\s*$`, 'im'),
					`### ${trimmedTo}`,
				);
				return `${current.slice(0, found.start)}${updated}${current.slice(found.end)}`;
			});
		}

		await this.app.fileManager.processFrontMatter(file, fm => {
			for (const key of ['definitions', 'definition_status', 'notes', 'mirror']) {
				const next = renameRecordKey(fm[key], from, trimmedTo);
				if (next) fm[key] = next;
			}
		});
	}

	/** Deletes a definition — backs up the arc file first. */
	async removeDefinition(filePath: string, name: string, createBackup = true): Promise<void> {
		const file = this.getFile(filePath);
		if (!file) throw new Error('Arc file not found.');
		if (createBackup) await this.backup(file);

		const content = await this.app.vault.read(file);
		if (this.bodySection(content, name)) {
			await this.app.vault.process(file, current => {
				const found = this.bodySection(current, name);
				if (!found) return current;
				return `${current.slice(0, found.start)}${current.slice(found.end)}`;
			});
		}

		await this.app.fileManager.processFrontMatter(file, fm => {
			for (const key of ['definitions', 'definition_status', 'notes', 'mirror']) {
				const next = removeRecordKey(fm[key], name);
				if (next) fm[key] = next;
				else delete fm[key];
			}
		});
	}
}
