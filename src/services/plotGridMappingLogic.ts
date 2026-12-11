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
const CELL_PREFIXES = ['arc_', 'subplot_', 'mechanic_', 'kom_'];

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
 * Parsuje listę mapowań z frontmattera książki (`plotgrid_field_map`).
 * Akceptuje kilka wariantów nazw kluczy, żeby ręczne wpisy użytkownika
 * nie musiały być idealnie zgodne z generowanym formatem.
 */
export function parseFieldMappings(value: unknown): PlotGridFieldMapping[] {
	if (!Array.isArray(value)) return [];
	const result: PlotGridFieldMapping[] = [];
	for (const item of value) {
		if (!item || typeof item !== 'object') continue;
		const rec = item as Record<string, unknown>;
		const pole = asString(rec['pole'] ?? rec['source'] ?? rec['field'] ?? rec['klucz']);
		const rawType = asString(rec['typ'] ?? rec['type'] ?? 'cell').toLowerCase();
		const typ = MAPPING_TYPES.find(t =>
			t === rawType
			|| (t === 'cell' && (rawType === 'komórka' || rawType === 'komorka'))
			|| (t === 'attribute' && rawType === 'atrybut'))
			?? 'cell';

		const celRaw = asString(rec['cel'] ?? rec['target'] ?? rec['cell']);
		const cel = celRaw || (typ === 'attribute' || typ === 'ignore' ? pole : '');
		if (!pole || !cel) continue;

		const rawColumn = asString(rec['kolumna'] ?? rec['column'] ?? rec['column_type']).toLowerCase();
		const kolumna = COLUMN_TYPES.find(t => t === rawColumn);

		// W arkuszu `o` = odsłona częściowa, a `O` = pełna — wielkość litery ma znaczenie.
		const rawEvent = asString(rec['zdarzenie'] ?? rec['event'] ?? rec['kind']);
		const eventAliases: Record<string, SecretEventKind> = {
			z: 'zasiew', seed: 'zasiew', zasiew: 'zasiew',
			o: 'czesciowo', czesciowo: 'czesciowo', 'częściowo': 'czesciowo', partial: 'czesciowo',
			O: 'pelne', pelne: 'pelne', 'pełna': 'pelne', reveal: 'pelne',
			p: 'podwazenie', podwazenie: 'podwazenie', 'podważenie': 'podwazenie', undermine: 'podwazenie',
		};
		const zdarzenie = eventAliases[rawEvent] ?? eventAliases[rawEvent.toLowerCase()];

		const rawTextMode = asString(rec['trybTekstu'] ?? rec['tryb_tekstu'] ?? rec['textMode']).toLowerCase();
		const trybTekstu: PlotGridTextMode | undefined =
			rawTextMode === 'block' || rawTextMode === 'blok' ? 'block'
				: rawTextMode === 'lines' || rawTextMode === 'linie' ? 'lines'
					: undefined;

		const showRaw = rec['pokazWTabeli'] ?? rec['pokaz_w_tabeli'] ?? rec['showInTable'];
		const pokazWTabeli = typeof showRaw === 'boolean' ? showRaw : undefined;

		const mapping: PlotGridFieldMapping = { pole, typ, cel };
		const podkolumna = asString(rec['podkolumna'] ?? rec['subcolumn'] ?? rec['sub']);
		if (podkolumna) mapping.podkolumna = podkolumna;
		if (kolumna) mapping.kolumna = kolumna;
		if (zdarzenie) mapping.zdarzenie = zdarzenie;
		const etykieta = asString(rec['etykieta'] ?? rec['label']);
		if (etykieta) mapping.etykieta = etykieta;
		if (trybTekstu) mapping.trybTekstu = trybTekstu;
		if (pokazWTabeli !== undefined) mapping.pokazWTabeli = pokazWTabeli;
		result.push(mapping);
	}
	return result;
}

/** Format zapisywany w pliku książki. Pomijamy puste pola. */
export function fieldMappingsToFrontmatter(mappings: PlotGridFieldMapping[]): Record<string, unknown>[] {
	return mappings.map(mapping => {
		const out: Record<string, unknown> = {
			pole: mapping.pole,
			typ: mapping.typ,
			cel: mapping.cel,
		};
		if (mapping.podkolumna) out['podkolumna'] = mapping.podkolumna;
		if (mapping.kolumna) out['kolumna'] = mapping.kolumna;
		if (mapping.zdarzenie) out['zdarzenie'] = mapping.zdarzenie;
		if (mapping.etykieta) out['etykieta'] = mapping.etykieta;
		if (mapping.trybTekstu) out['trybTekstu'] = mapping.trybTekstu;
		if (mapping.pokazWTabeli !== undefined) out['pokazWTabeli'] = mapping.pokazWTabeli;
		return out;
	});
}

/** Pełny klucz komórki wynikający z mapowania (z prefiksem i podkolumną). */
export function mappingCellKey(mapping: PlotGridFieldMapping): string {
	let key = mapping.cel.trim();
	const lower = key.toLowerCase();
	if (!CELL_PREFIXES.some(prefix => lower.startsWith(prefix))) {
		key = `${mapping.kolumna ?? 'mechanic'}_${key}`;
	}
	if (mapping.podkolumna) {
		const sub = mapping.podkolumna.trim();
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
			if (lower.endsWith('_stan') || lower.startsWith('arc_')
				|| lower.startsWith('subplot_') || lower.startsWith('mechanic_')
				|| lower.startsWith('kom_') || lower.startsWith('secret_')
				|| lower.startsWith('sekret_')) continue;
			found.add(key);
		}
	}
	return [...found].sort((a, b) => a.localeCompare(b, 'pl'));
}

export interface SuggestColumnTarget {
	id: string;
	label: string;
	kind: PlotGridColumnType;
}

const KNOWN_LABELS: Record<string, string> = {
	beatnr: 'Nr beatu',
	fazalokacja: 'Faza / lokacja',
	etaptestuklamstwa: 'Etap testu Kłamstwa',
	izolacja: 'Izolacja',
	pewnewydarzenia: 'Pewne wydarzenia',
	dowymyslenia: 'Do wymyślenia [?]',
	wielkimistrzgrupA: 'Wielki Mistrz i grupa',
	odslonaorganizacji: 'Odsłona organizacji',
};

function humanizeFieldName(field: string): string {
	const norm = normalizeAscii(field);
	if (norm === 'wielkimistrzgrupA'.toLowerCase()) return 'Wielki Mistrz i grupa';
	if (KNOWN_LABELS[norm]) return KNOWN_LABELS[norm];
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
		.replace(/^-|-$/g, '') || 'pole';
}

/**
 * Heurystyka proponująca mapowania dla niewykorzystanych pól plików Beat
 * (np. `WplywLukMerharina` → `arc_merharin`, `FazaLokacja` → `attribute`).
 */
export function suggestBeatMappings(
	detectedFields: string[],
	columns: SuggestColumnTarget[],
	existingMappings: PlotGridFieldMapping[] = [],
): PlotGridFieldMapping[] {
	const mapped = new Set(existingMappings.map(m => m.pole.toLowerCase()));
	const suggestions: PlotGridFieldMapping[] = [];

	for (const pole of detectedFields) {
		if (!pole || mapped.has(pole.toLowerCase())) continue;
		const norm = normalizeAscii(pole);

		// 1. Wpływ na łuk postaci (np. WplywLukMerharina → arc_merharin)
		const arcCol = columns.find(col => {
			if (col.kind !== 'arc') return false;
			const colNorm = normalizeAscii(col.id);
			const labelNorm = normalizeAscii(col.label);
			return (norm.includes('luk') || norm.includes('arc'))
				&& (norm.includes(colNorm) || labelNorm.includes(colNorm) && norm.endsWith(colNorm));
		});
		if (arcCol) {
			suggestions.push({
				pole,
				typ: 'cell',
				cel: `arc_${arcCol.id}`,
				trybTekstu: 'block',
				etykieta: humanizeFieldName(pole),
			});
			continue;
		}

		// 2. Kolumna już istniejąca o dopasowanej nazwie/id
		const directCol = columns.find(col =>
			normalizeAscii(col.id) === norm || normalizeAscii(col.label) === norm);
		if (directCol) {
			suggestions.push({
				pole,
				typ: 'cell',
				cel: `${directCol.kind}_${directCol.id}`,
				trybTekstu: 'block',
				etykieta: humanizeFieldName(pole),
			});
			continue;
		}

		// 3. Pola narracyjne osi beatów, które najlepiej działają jako kolumny w macierzy
		if (norm === 'wielkimistrzgrupa' || norm === 'odslonaorganizacji' || norm === 'etaptestuklamstwa') {
			suggestions.push({
				pole,
				typ: 'cell',
				cel: `mechanic_${toSlug(pole)}`,
				trybTekstu: 'block',
				etykieta: humanizeFieldName(pole),
			});
			continue;
		}

		// 4. Metadane wiersza beatu (FazaLokacja, Izolacja, PewneWydarzenia, DoWymyslenia, BeatNr…)
		suggestions.push({
			pole,
			typ: 'attribute',
			cel: pole,
			etykieta: humanizeFieldName(pole),
			pokazWTabeli: norm !== 'pewnewydarzenia' && norm !== 'beatnr',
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
