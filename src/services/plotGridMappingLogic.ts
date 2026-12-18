/**
 * Czysta logika mapowania pól frontmattera na siatkę PlotGridu.
 * Bez API Obsidiana — dzięki temu zachowanie jest testowalne w `node --test`.
 */
import type {
	PlotGridColumnType,
	PlotGridFieldMapping,
	PlotGridMappingType,
	PlotGridTextMode,
} from '../models/PlotGridMapping';
import {
	BEAT_STRUCTURAL_KEYS,
} from '../models/PlotGridMapping';
import type { SecretEventKind } from '../models/Secret';

const MAPPING_TYPES: PlotGridMappingType[] = ['cell', 'secret', 'attribute', 'ignore'];
const COLUMN_TYPES: PlotGridColumnType[] = ['arc', 'subplot', 'mechanic'];
const CELL_PREFIXES = ['arc_', 'subplot_', 'mechanic_'];

function asString(value: unknown): string {
	if (typeof value === 'string') return value.trim();
	if (typeof value === 'number' || typeof value === 'boolean') return String(value);
	return '';
}

function normalizeAscii(value: string): string {
	return value
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]/g, '');
}

/**
 * Parses the mapping list from the book frontmatter (`plotgrid_field_map`).
 */
export function parseFieldMappings(value: unknown): PlotGridFieldMapping[] {
	if (!Array.isArray(value)) return [];
	const result: PlotGridFieldMapping[] = [];
	for (const item of value) {
		if (!item || typeof item !== 'object') continue;
		const rec = item as Record<string, unknown>;
		const source = asString(rec['source'] ?? rec['field']);
		const rawType = asString(rec['type'] ?? 'cell').toLowerCase();
		const type = MAPPING_TYPES.find(t => t === rawType) ?? 'cell';

		const targetRaw = asString(rec['target'] ?? rec['cell']);
		const target = targetRaw || (type === 'attribute' || type === 'ignore' ? source : '');
		if (!source || !target) continue;

		const rawColumnType = asString(rec['column_type'] ?? rec['columnType'] ?? rec['column']).toLowerCase();
		const columnType = COLUMN_TYPES.find(t => t === rawColumnType);

		const rawEvent = asString(rec['event'] ?? rec['kind']).toLowerCase();
		const eventAliases: Record<string, SecretEventKind> = {
			seed: 'seed',
			partial: 'partial',
			reveal: 'reveal',
			undermine: 'undermine',
		};
		const event = eventAliases[rawEvent];

		const rawTextMode = asString(rec['text_mode'] ?? rec['textMode']).toLowerCase();
		const textMode: PlotGridTextMode | undefined =
			rawTextMode === 'block' ? 'block'
				: rawTextMode === 'lines' ? 'lines'
					: undefined;

		const showRaw = rec['show_in_table'] ?? rec['showInTable'];
		const showInTable = typeof showRaw === 'boolean' ? showRaw : undefined;

		const mapping: PlotGridFieldMapping = { source, type, target };
		const subcolumn = asString(rec['subcolumn'] ?? rec['sub']);
		if (subcolumn) mapping.subcolumn = subcolumn;
		if (columnType) mapping.columnType = columnType;
		if (event) mapping.event = event;
		const label = asString(rec['label']);
		if (label) mapping.label = label;
		if (textMode) mapping.textMode = textMode;
		if (showInTable !== undefined) mapping.showInTable = showInTable;
		result.push(mapping);
	}
	return result;
}

/** Format zapisywany w pliku książki. Pomijamy puste pola. */
export function fieldMappingsToFrontmatter(mappings: PlotGridFieldMapping[]): Record<string, unknown>[] {
	return mappings.map(mapping => {
		const out: Record<string, unknown> = {
			source: mapping.source,
			type: mapping.type,
			target: mapping.target,
		};
		if (mapping.subcolumn) out['subcolumn'] = mapping.subcolumn;
		if (mapping.columnType) out['column_type'] = mapping.columnType;
		if (mapping.event) out['event'] = mapping.event;
		if (mapping.label) out['label'] = mapping.label;
		if (mapping.textMode) out['text_mode'] = mapping.textMode;
		if (mapping.showInTable !== undefined) out['show_in_table'] = mapping.showInTable;
		return out;
	});
}

/** Pełny klucz komórki wynikający z mapowania (z prefiksem i podkolumną). */
export function mappingCellKey(mapping: PlotGridFieldMapping): string {
	let key = mapping.target.trim();
	const lower = key.toLowerCase();
	if (!CELL_PREFIXES.some(prefix => lower.startsWith(prefix))) {
		key = `${mapping.columnType ?? 'mechanic'}_${key}`;
	}
	if (mapping.subcolumn) {
		const sub = mapping.subcolumn.trim();
		if (sub && !key.toLowerCase().endsWith(`_${sub.toLowerCase()}`)) key = `${key}_${sub}`;
	}
	return key;
}



/** Wartość pola jako lista wpisów komórki: tablica, wiele linii albo pojedynczy blok tekstu. */
export function toEntryValues(raw: unknown, mode: PlotGridTextMode = 'lines'): string[] {
	if (raw === null || raw === undefined) return [];
	if (Array.isArray(raw)) {
		return raw.map(item => String(item).trim()).filter(Boolean);
	}
	if (typeof raw === 'string') {
		if (mode === 'block') {
			const trimmed = raw.trim();
			return trimmed ? [trimmed] : [];
		}
		return raw.split(/\r?\n/).map(part => part.trim()).filter(Boolean);
	}
	if (typeof raw === 'number' || typeof raw === 'boolean') return [String(raw)];
	return [];
}

/** Formatuje wartość pola z frontmattera jako pojedynczy tekst do atrybutu/inspektora. */
export function toAttributeText(raw: unknown): string {
	if (raw === null || raw === undefined) return '';
	if (Array.isArray(raw)) {
		return raw.map(item => String(item).trim()).filter(Boolean).join('\n');
	}
	if (typeof raw === 'string') return raw.trim();
	if (typeof raw === 'number' || typeof raw === 'boolean') return String(raw);
	return '';
}

/**
 * Zwraca klucze frontmattera beatu, których wtyczka nie obsługuje wbudowanie.
 * Używane do podpowiadania źródeł w edytorze mapowań.
 */
export function detectBeatFields(
	frontmatters: Array<Record<string, unknown>>,
	alreadyMapped: string[] = [],
): string[] {
	const mapped = new Set(alreadyMapped.map(key => key.toLowerCase()));
	const found = new Set<string>();
	for (const fm of frontmatters) {
		for (const key of Object.keys(fm)) {
			const lower = key.toLowerCase();
			if (BEAT_STRUCTURAL_KEYS.has(lower) || mapped.has(lower)) continue;
			if (lower.startsWith('arc_')
				|| lower.startsWith('subplot_') || lower.startsWith('mechanic_')
				|| lower.startsWith('secret_')) continue;
			found.add(key);
		}
	}
	return [...found].sort((a, b) => a.localeCompare(b));
}

export interface SuggestColumnTarget {
	id: string;
	label: string;
	kind: PlotGridColumnType;
}

function humanizeFieldName(field: string): string {
	return field
		.replace(/([a-z])([A-Z])/g, '$1 $2')
		.replace(/[_-]+/g, ' ')
		.trim();
}

function toSlug(field: string): string {
	return field
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/([a-z])([A-Z])/g, '$1-$2')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '') || 'field';
}

/**
 * Heuristic suggesting mappings for unused Beat frontmatter fields.
 */
export function suggestBeatMappings(
	detectedFields: string[],
	columns: SuggestColumnTarget[],
	existingMappings: PlotGridFieldMapping[] = [],
): PlotGridFieldMapping[] {
	const mapped = new Set(existingMappings.map(m => m.source.toLowerCase()));
	const suggestions: PlotGridFieldMapping[] = [];

	for (const field of detectedFields) {
		if (!field || mapped.has(field.toLowerCase())) continue;
		const norm = normalizeAscii(field);

		// 1. Arc influence field (e.g. MerharinArcImpact → arc_merharin)
		const arcCol = columns.find(col => {
			if (col.kind !== 'arc') return false;
			const colNorm = normalizeAscii(col.id);
			const labelNorm = normalizeAscii(col.label);
			return norm.includes('arc')
				&& (norm.includes(colNorm) || (labelNorm.includes(colNorm) && norm.endsWith(colNorm)));
		});
		if (arcCol) {
			suggestions.push({
				source: field,
				type: 'cell',
				target: `arc_${arcCol.id}`,
				textMode: 'block',
				label: humanizeFieldName(field),
			});
			continue;
		}

		// 2. Existing column with matching name/id
		const directCol = columns.find(col =>
			normalizeAscii(col.id) === norm || normalizeAscii(col.label) === norm);
		if (directCol) {
			suggestions.push({
				source: field,
				type: 'cell',
				target: `${directCol.kind}_${directCol.id}`,
				textMode: 'block',
				label: humanizeFieldName(field),
			});
			continue;
		}

		// 3. Beat row metadata attribute
		suggestions.push({
			source: field,
			type: 'attribute',
			target: field,
			label: humanizeFieldName(field),
			showInTable: norm !== 'beatnumber' && norm !== 'beatno',
		});
	}

	return suggestions;
}

/** Wyłuskuje pierwszą (lub bieżącą po strzałce) liczbę ze skali np. „2 → 3 (nawrót)”, „4”. */
export function parseTrajectoryValue(raw: string): { value: number; max: number } | null {
	const trimmed = raw.trim();
	if (!trimmed) return null;
	// Jeśli jest zapis „2 → 3”, bierzemy wartość docelową po strzałce
	const afterArrow = trimmed.split(/→|->/).pop()?.trim() ?? trimmed;
	const match = afterArrow.match(/\d+(?:[.,]\d+)?/);
	if (!match) return null;
	const num = parseFloat(match[0].replace(',', '.'));
	if (!Number.isFinite(num)) return null;
	return { value: num, max: num > 4 ? 10 : 4 };
}

/** Whether a value uses a dedicated trajectory notation rather than prose containing numbers. */
export function isTrajectoryValueFormat(raw: string): boolean {
	const trimmed = raw.trim();
	if (/^\d+(?:[.,]\d+)?$/.test(trimmed)) return true;
	if (/^\d+(?:[.,]\d+)?\s*(?:→|->)\s*\d+(?:[.,]\d+)?(?:\s*\([^)]*\))?$/.test(trimmed)) return true;
	return /^\d+\s*:\s*[^0-9]{1,80}$/.test(trimmed);
}
