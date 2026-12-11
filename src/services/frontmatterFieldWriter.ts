import { App, Notice, TFile } from 'obsidian';
import type { EditableFieldType } from '../areas/writing/plotgrid/components/EditableFieldRow';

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
		if (!trimmed) {
			delete fm[key];
			return;
		}
		if (type === 'number') {
			fm[key] = Number(trimmed);
		} else if (key === 'POV' && !trimmed.includes('[[')) {
			// POV jest czytany jako alias linku — zachowujemy format wikilinka.
			fm[key] = `[[Postacie/${trimmed}|${trimmed}]]`;
		} else {
			fm[key] = trimmed;
		}
	});
	new Notice(`Zapisano pole "${key}" w "${file.basename}".`);
	return file;
}
