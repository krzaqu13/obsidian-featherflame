import { App, Notice, TFile } from 'obsidian';
import type { EditableFieldType } from '../areas/writing/plotgrid/components/EditableFieldRow';
import { normalizeOwnerId } from './beatSectionsLogic';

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

/**
 * Updates or removes a single arc's axis position (`arc_positions.<arcId>`) in a beat frontmatter.
 * Passing `undefined` deletes the arc key (never writes `0`).
 * Clamps numeric values to integer [-5, 5].
 */
export async function saveBeatArcPosition(
	app: App,
	filePath: string,
	arcId: string,
	position: number | undefined,
): Promise<{ file: TFile | null; clamped: boolean }> {
	const file = app.vault.getAbstractFileByPath(filePath);
	if (!(file instanceof TFile)) return { file: null, clamped: false };

	let clamped = false;
	let normalized: number | undefined;
	if (position !== undefined) {
		if (!Number.isFinite(position)) return { file: null, clamped: false };
		const rounded = Math.round(position);
		normalized = Math.max(-5, Math.min(5, rounded));
		clamped = normalized !== position;
	}

	const normalizedArcId = normalizeOwnerId(arcId);
	if (!normalizedArcId) return { file: null, clamped: false };

	await app.fileManager.processFrontMatter(file, (fm: Record<string, any>) => {
		const existing = fm['arc_positions'] && typeof fm['arc_positions'] === 'object' && !Array.isArray(fm['arc_positions'])
			? { ...(fm['arc_positions'] as Record<string, unknown>) }
			: {};
		if (normalized === undefined) {
			delete existing[normalizedArcId];
		} else {
			existing[normalizedArcId] = normalized;
		}
		if (Object.keys(existing).length > 0) {
			fm['arc_positions'] = existing;
		} else {
			delete fm['arc_positions'];
		}
	});

	return { file, clamped };
}

/**
 * Updates or removes a single arc's anchor list (`arc_anchors.<arcId>`) in a beat frontmatter.
 * Removes the arc entry when empty, and removes `arc_anchors` entirely when no arcs remain.
 */
export async function saveBeatArcAnchors(
	app: App,
	filePath: string,
	arcId: string,
	anchors: string[],
): Promise<TFile | null> {
	const file = app.vault.getAbstractFileByPath(filePath);
	if (!(file instanceof TFile)) return null;

	const normalizedArcId = normalizeOwnerId(arcId);
	if (!normalizedArcId) return null;

	const cleaned = [...new Set(anchors.map(a => a.trim()).filter(Boolean))];

	await app.fileManager.processFrontMatter(file, (fm: Record<string, any>) => {
		const existing = fm['arc_anchors'] && typeof fm['arc_anchors'] === 'object' && !Array.isArray(fm['arc_anchors'])
			? { ...(fm['arc_anchors'] as Record<string, unknown>) }
			: {};
		if (cleaned.length === 0) {
			delete existing[normalizedArcId];
		} else {
			existing[normalizedArcId] = cleaned;
		}
		if (Object.keys(existing).length > 0) {
			fm['arc_anchors'] = existing;
		} else {
			delete fm['arc_anchors'];
		}
	});

	return file;
}


