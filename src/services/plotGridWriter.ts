/**
 * Zapisy zmian struktury siatki PlotGridu w plikach markdown.
 * Czysta warstwa Obsidian (vault / fileManager) — bez Node `fs`.
 */
import { App, TFile } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import type { Beat } from '../models/Beat';
import { DEFAULT_ENTRY_CONFIDENCE, type EntryConfidence } from '../models/EntryConfidence';
import { ArcDefinitionWriter } from './arcDefinitionWriter';

export type PlotGridColumnKind = 'arc' | 'subplot' | 'mechanic';

export interface PlotGridColumnRef {
	filePath: string;
	id: string;
	kind: PlotGridColumnKind;
}

export interface PlotGridChangeResult {
	affectedBeats: number;
	backups: number;
}

const BACKUP_ROOT = '.feather-flame/backups';

/** Serwis operacji na podkolumnach właściciela i kluczach komórek w beatach. */
export class PlotGridWriter {
	constructor(
		private readonly app: App,
		private readonly plugin: FeatherFlamePlugin,
	) {}

	private getFile(ref: PlotGridColumnRef): TFile | null {
		const file = this.app.vault.getAbstractFileByPath(ref.filePath);
		return file instanceof TFile ? file : null;
	}

	private keysFor(ref: PlotGridColumnRef, name: string): string[] {
		return [`${ref.kind}_${ref.id}_${name}`, `kom_${ref.id}_${name}`];
	}

	private newKey(ref: PlotGridColumnRef, name: string): string {
		return `${ref.kind}_${ref.id}_${name}`;
	}

	private affectedBeats(beats: Beat[], keys: string[]): Beat[] {
		return beats.filter(beat => keys.some(key => Object.prototype.hasOwnProperty.call(beat.cells ?? {}, key)));
	}

	/** Kopiuje pliki przed zmianą destrukcyjną. Zwraca liczbę utworzonych kopii. */
	private async backup(files: TFile[]): Promise<number> {
		if (files.length === 0) return 0;
		const stamp = new Date().toISOString().replace(/[:.]/g, '-');
		try {
			await this.plugin.bookService.ensureFolder(`${BACKUP_ROOT}/${stamp}`);
		} catch {
			return 0;
		}
		let count = 0;
		for (const file of files) {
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

	/** Dodaje podkolumnę do pliku właściciela. Nie tworzy nowego pliku. */
	async addSubcolumn(ref: PlotGridColumnRef, name: string, hidden: string[] = []): Promise<void> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Nie znaleziono pliku kolumny.');
		await this.app.fileManager.processFrontMatter(file, fm => {
			const current = Array.isArray(fm['podkolumny']) ? fm['podkolumny'].map(String) : [];
			const hiddenNames = Array.isArray(fm['hidden_subcolumns']) ? fm['hidden_subcolumns'].map(String) : [];
			const restore = hidden.includes(name) && hiddenNames.includes(name);
			if (!current.includes(name)) fm['podkolumny'] = [...current, name];
			if (restore) fm['hidden_subcolumns'] = hiddenNames.filter(item => item !== name);
		});
	}

	/** Zmienia nazwę podkolumny i przepisuje wartości we wszystkich beatach. */
	async renameSubcolumn(
		ref: PlotGridColumnRef,
		from: string,
		to: string,
		beats: Beat[],
	): Promise<PlotGridChangeResult> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Nie znaleziono pliku kolumny.');
		const affected = this.affectedBeats(beats, this.keysFor(ref, from));
		const backups = await this.backup([file, ...affected.map(beat => this.getFile({ ...ref, filePath: beat.filePath })).filter((f): f is TFile => !!f)]);

		await this.app.fileManager.processFrontMatter(file, fm => {
			const rename = (list: unknown): unknown => Array.isArray(list)
				? list.map(String).map(item => item === from ? to : item)
				: list;
			fm['podkolumny'] = rename(fm['podkolumny']);
			if (Array.isArray(fm['hidden_subcolumns'])) fm['hidden_subcolumns'] = rename(fm['hidden_subcolumns']);
		});

		if (ref.kind === 'arc') {
			await new ArcDefinitionWriter(this.app, this.plugin).renameDefinition(ref.filePath, from, to);
		}

		const oldKeys = this.keysFor(ref, from);
		const nextKey = this.newKey(ref, to);
		for (const beat of affected) {
			const beatFile = this.getFile({ ...ref, filePath: beat.filePath });
			if (!beatFile) continue;
			await this.app.fileManager.processFrontMatter(beatFile, fm => {
				for (const old of oldKeys) {
					if (fm[old] !== undefined && fm[nextKey] === undefined) {
						fm[nextKey] = fm[old];
					}
					delete fm[old];
				}
			});
		}
		return { affectedBeats: affected.length, backups };
	}

	/** Zmienia kolejność podkolumn w pliku właściciela. */
	async reorderSubcolumns(ref: PlotGridColumnRef, names: string[]): Promise<void> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Nie znaleziono pliku kolumny.');
		await this.app.fileManager.processFrontMatter(file, fm => {
			if (Array.isArray(fm['podkolumny'])) fm['podkolumny'] = names;
		});
	}

	/**
	 * Ukrywa podkolumnę: usuwa ją z listy widocznych i zapisuje w
	 * `hidden_subcolumns`. Wartości w beatach zostają nienaruszone.
	 */
	async hideSubcolumn(ref: PlotGridColumnRef, name: string): Promise<void> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Nie znaleziono pliku kolumny.');
		await this.app.fileManager.processFrontMatter(file, fm => {
			const current = Array.isArray(fm['podkolumny']) ? fm['podkolumny'].map(String) : [];
			fm['podkolumny'] = current.filter(item => item !== name);
			const hidden = Array.isArray(fm['hidden_subcolumns']) ? fm['hidden_subcolumns'].map(String) : [];
			if (!hidden.includes(name)) fm['hidden_subcolumns'] = [...hidden, name];
		});
	}

	/** Przywraca ukrytą podkolumnę na koniec listy widocznych. */
	async unhideSubcolumn(ref: PlotGridColumnRef, name: string): Promise<void> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Nie znaleziono pliku kolumny.');
		await this.app.fileManager.processFrontMatter(file, fm => {
			const hidden = Array.isArray(fm['hidden_subcolumns']) ? fm['hidden_subcolumns'].map(String) : [];
			fm['hidden_subcolumns'] = hidden.filter(item => item !== name);
			const current = Array.isArray(fm['podkolumny']) ? fm['podkolumny'].map(String) : [];
			if (!current.includes(name)) fm['podkolumny'] = [...current, name];
		});
	}

	/** Ustawia poziom pewności jednego wpisu w komórce beatu. */
	async setEntryStatus(
		beatFilePath: string,
		key: string,
		index: number,
		status: EntryConfidence,
	): Promise<void> {
		const file = this.app.vault.getAbstractFileByPath(beatFilePath);
		if (!(file instanceof TFile)) throw new Error('Nie znaleziono pliku beatu.');
		const legacyKey = key.replace(/^(arc|subplot|mechanic)_/, 'kom_');
		await this.app.fileManager.processFrontMatter(file, fm => {
			const contentKey = typeof fm[key] !== 'undefined' ? key : legacyKey;
			const statusKey = `${contentKey}_stan`;
			const entries = Array.isArray(fm[contentKey]) ? fm[contentKey] : [fm[contentKey]].filter(Boolean);
			const current = Array.isArray(fm[statusKey]) ? fm[statusKey].map(String) : [];
			while (current.length < entries.length) current.push(DEFAULT_ENTRY_CONFIDENCE);
			if (index >= 0 && index < current.length) current[index] = status;
			fm[statusKey] = current;
		});
	}

	/** Usuwa podkolumnę wraz z wartościami w beatach. Wymaga potwierdzenia w UI. */
	async removeSubcolumn(
		ref: PlotGridColumnRef,
		name: string,
		beats: Beat[],
	): Promise<PlotGridChangeResult> {
		const file = this.getFile(ref);
		if (!file) throw new Error('Nie znaleziono pliku kolumny.');
		const affected = this.affectedBeats(beats, this.keysFor(ref, name));
		const backups = await this.backup([file, ...affected.map(beat => this.getFile({ ...ref, filePath: beat.filePath })).filter((f): f is TFile => !!f)]);

		await this.app.fileManager.processFrontMatter(file, fm => {
			const remove = (list: unknown): unknown => Array.isArray(list)
				? list.map(String).filter(item => item !== name)
				: list;
			fm['podkolumny'] = remove(fm['podkolumny']);
			if (Array.isArray(fm['hidden_subcolumns'])) fm['hidden_subcolumns'] = remove(fm['hidden_subcolumns']);
		});

		if (ref.kind === 'arc') {
			await new ArcDefinitionWriter(this.app, this.plugin).removeDefinition(ref.filePath, name, false);
		}

		const oldKeys = this.keysFor(ref, name);
		for (const beat of affected) {
			const beatFile = this.getFile({ ...ref, filePath: beat.filePath });
			if (!beatFile) continue;
			await this.app.fileManager.processFrontMatter(beatFile, fm => {
				for (const old of oldKeys) delete fm[old];
			});
		}
		return { affectedBeats: affected.length, backups };
	}
}
