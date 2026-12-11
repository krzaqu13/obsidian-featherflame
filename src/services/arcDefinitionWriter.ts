/**
 * Zapis definicji podkolumn Arc. Definicje mogą leżeć w mapie YAML `definicje:`
 * albo w treści pod `## Definicje` / `### Nazwa` — wybieramy miejsce, w którym
 * definicja już jest, żeby nie duplikować danych użytkownika.
 */
import { App, TFile } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import { removeRecordKey, renameRecordKey } from './arcDefinitionLogic';
import {
	formatPodkolumnaEntry,
	normalizeSubcolumnName,
	parsePodkolumnyList,
	uniqueSubcolumnSlug,
} from './beatSectionsLogic';

const BACKUP_ROOT = '.feather-flame/backups';

export interface ArcDefinitionUpdate {
	tekst?: string;
	stan?: string;
	uwagi?: string;
	lustro?: string;
	/** Gdy true, dopisuje nazwę definicji do `podkolumny:` (i zdejmuje z `hidden_subcolumns`). */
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
			// Kopia zapasowa nie może zablokować samej edycji.
		}
	}

	/** Znajduje sekcję `### nazwa` w bloku `## Definicje`. */
	private bodySection(content: string, name: string): { start: number; end: number } | null {
		const defs = content.match(/^##\s+Definicje\s*$/im);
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

	/** Zapisuje (lub tworzy) definicję podkolumny / aspektu arcu. */
	async setDefinition(filePath: string, name: string, update: ArcDefinitionUpdate): Promise<void> {
		const file = this.getFile(filePath);
		if (!file) throw new Error('Nie znaleziono pliku łuku.');
		const trimmed = name.trim();
		if (!trimmed) throw new Error('Nazwa definicji nie może być pusta.');

		if (update.tekst !== undefined) {
			const trimmedText = update.tekst.trim();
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
					const defs = fm['definicje'] && typeof fm['definicje'] === 'object' && !Array.isArray(fm['definicje'])
						? { ...(fm['definicje'] as Record<string, unknown>) }
						: {};
					if (trimmedText) {
						defs[trimmed] = trimmedText;
					} else {
						delete defs[trimmed];
					}
					if (Object.keys(defs).length > 0) fm['definicje'] = defs;
					else delete fm['definicje'];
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
			if (update.stan !== undefined) writeMap('aspekty_stan', update.stan);
			if (update.uwagi !== undefined) writeMap('uwagi', update.uwagi);
			if (update.lustro !== undefined) writeMap('lustro', update.lustro);

			if (update.addAsSubcolumn) {
				const parsed = parsePodkolumnyList(fm['podkolumny'], fm['hidden_subcolumns']);
				const targetNorm = normalizeSubcolumnName(trimmed);
				const existing = parsed.subcolumns.find(
					s => normalizeSubcolumnName(s.label) === targetNorm || s.slug === trimmed,
				);
				const sub = existing ?? {
					slug: uniqueSubcolumnSlug(trimmed, parsed.subcolumns.map(s => s.slug)),
					label: trimmed,
				};
				const nextList = existing ? parsed.subcolumns : [...parsed.subcolumns, sub];
				fm['podkolumny'] = nextList.map(formatPodkolumnaEntry);
				const filteredHidden = parsed.hiddenSlugs.filter(slug => slug !== sub.slug);
				if (filteredHidden.length > 0) fm['hidden_subcolumns'] = filteredHidden;
				else delete fm['hidden_subcolumns'];
			}
		});
	}

	/** Zmienia nazwę definicji i powiązanych metadanych (używane przy renameSubcolumn). */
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
			for (const key of ['definicje', 'aspekty_stan', 'uwagi', 'lustro']) {
				const next = renameRecordKey(fm[key], from, trimmedTo);
				if (next) fm[key] = next;
			}
		});
	}

	/** Usuwa definicję — robi kopię zapasową pliku łuku. */
	async removeDefinition(filePath: string, name: string, createBackup = true): Promise<void> {
		const file = this.getFile(filePath);
		if (!file) throw new Error('Nie znaleziono pliku łuku.');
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
			for (const key of ['definicje', 'aspekty_stan', 'uwagi', 'lustro']) {
				const next = removeRecordKey(fm[key], name);
				if (next) fm[key] = next;
				else delete fm[key];
			}
		});
	}
}
