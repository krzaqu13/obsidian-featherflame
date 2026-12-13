import { App, Notice, TFile } from 'obsidian';
import type { EditableFieldType } from '../areas/writing/plotgrid/components/EditableFieldRow';
import { canonicalFrontmatterKey, frontmatterValue } from './frontmatterKeys';

/**
 * Zapisuje pojedyncze pole frontmattera w wybranym pliku projektu.
 * Zwraca zmodyfikowany plik lub null, jeśli ścieżka nie istnieje albo wartość jest niepoprawna.
 */
export async function saveFrontmatterField(
	app: App,
	filePath: string,
	key: string,
	rawValue: string,
	type: EditableFieldType = 'text',
): Promise<TFile | null> {
	const file = app.vault.getAbstractFileByPath(filePath);
	if (!(file instanceof TFile)) return null;

	const trimmed = rawValue.trim();
	if (type === 'number' && trimmed && !Number.isFinite(Number(trimmed))) {
		new Notice('Podaj poprawną liczbę.');
		return null;
	}

	await app.fileManager.processFrontMatter(file, (fm: Record<string, any>) => {
		const className = frontmatterValue(fm, ['Class']);
		const subtype = frontmatterValue(fm, ['podtyp', 'subtype', 'typ', 'type']);
		const effectiveClassName = typeof className === 'string'
			&& ['thread', 'wątek', 'watek'].includes(className.trim().toLowerCase())
			&& typeof subtype === 'string'
			? subtype
			: className;
		const canonicalKey = canonicalFrontmatterKey(
			typeof effectiveClassName === 'string' ? effectiveClassName : undefined,
			key,
		);
		if (!trimmed) {
			delete fm[canonicalKey];
			if (canonicalKey !== key) delete fm[key];
			return;
		}
		if (type === 'number') {
			fm[canonicalKey] = Number(trimmed);
		} else if (canonicalKey === 'POV' && !trimmed.includes('[[')) {
			// POV jest czytany jako alias linku — zachowujemy format wikilinka.
			fm[canonicalKey] = `[[Postacie/${trimmed}|${trimmed}]]`;
		} else {
			fm[canonicalKey] = trimmed;
		}
		if (canonicalKey !== key) delete fm[key];
	});
	new Notice(`Zapisano pole "${key}" w "${file.basename}".`);
	return file;
}
