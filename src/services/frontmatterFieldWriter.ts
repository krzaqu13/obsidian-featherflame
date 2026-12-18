import { App, Notice, TFile } from 'obsidian';
import type { EditableFieldType } from '../areas/writing/plotgrid/components/EditableFieldRow';

/**
 * Saves a single frontmatter field in the selected project file.
 * Returns the modified file or null if the path does not exist or the value is invalid.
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
		new Notice('Enter a valid number.');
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
			// POV is read as a link alias — keep the wikilink format.
			fm[key] = `[[Characters/${trimmed}|${trimmed}]]`;
		} else {
			fm[key] = trimmed;
		}
	});
	new Notice(`Saved field "${key}" in "${file.basename}".`);
	return file;
}
