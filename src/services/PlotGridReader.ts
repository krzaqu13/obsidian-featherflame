import type { App, TFile } from 'obsidian';
import type { Beat, BeatStan } from '../models/Beat';
import type { Arc, SubcolumnDef } from '../models/Arc';
import type { Subplot } from '../models/Subplot';
import type { Mechanic } from '../models/Mechanic';
import type { Secret } from '../models/Secret';
import type { Decision, DecisionStatus } from '../models/Decision';
import type { Character } from '../models/Character';
import type { PlotGridFieldMapping, PlotGridReaderOptions } from '../models/PlotGridMapping';
import { BEAT_STRUCTURAL_KEYS } from '../models/PlotGridMapping';
import {
	detectBeatFields,
	mappingCellKey,
	toAttributeText,
	toEntryValues,
} from './plotGridMappingLogic';
import { buildArcDefinitionMeta } from './arcDefinitionLogic';
import {
	buildSectionId,
	foldPolishAscii,
	normalizeOwnerId,
	parseBeatSections,
	parsePodkolumnyList,
	type ParsedBeatBody,
	type PlotGridSectionKind,
} from './beatSectionsLogic';
import {
	DEFAULT_ENTRY_CONFIDENCE,
	parseEntryConfidence,
	weakestConfidence,
	type EntryConfidence,
} from '../models/EntryConfidence';
import {
	findFrontmatterKeyChanges,
	frontmatterValue,
	hasFrontmatterKey,
	type FrontmatterKeyFilePlan,
} from './frontmatterKeys';
import { parseDecisionIdList } from './openQuestionsLogic';

const beatBodyCache = new Map<string, { mtime: number; parsed: ParsedBeatBody }>();

/** Czyści cache parsowania treści beatów (np. po zapisie lub migracji). */
export function invalidateBeatSectionCache(filePath?: string): void {
	if (filePath) beatBodyCache.delete(filePath);
	else beatBodyCache.clear();
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Wyciąga string z wartości frontmattera (string lub array[0]). */
function fmString(
	fm: Record<string, unknown>,
	keys: string[],
): string | undefined {
	const value = frontmatterValue(fm, keys);
	if (typeof value === 'string' && value.trim()) return value.trim();
	if (Array.isArray(value) && typeof value[0] === 'string' && value[0].trim()) return value[0].trim();
	return undefined;
}

/** Wyciąga number z wartości frontmattera. */
function fmNumber(
	fm: Record<string, unknown>,
	keys: string[],
): number | undefined {
	const value = frontmatterValue(fm, keys);
	if (typeof value === 'number' && Number.isFinite(value)) return value;
	if (typeof value === 'string') {
		const n = parseFloat(value);
		if (Number.isFinite(n)) return n;
	}
	return undefined;
}

/** Wyciąga string[] z wartości frontmattera (lista lub pojedynczy string). */
function fmStringList(
	fm: Record<string, unknown>,
	keys: string | string[],
): string[] {
	const v = frontmatterValue(fm, Array.isArray(keys) ? keys : [keys]);
	if (!v) return [];
	if (Array.isArray(v)) return v.map(String).map(s => s.trim()).filter(Boolean);
	if (typeof v === 'string' && v.trim()) return [v.trim()];
	return [];
}

function resolveDefaultSubcolumnSlug(
	raw: string | undefined,
	subcolumns: SubcolumnDef[],
): string | undefined {
	if (raw) {
		const normalized = raw.trim().toLowerCase();
		const configured = subcolumns.find(sub =>
			sub.slug.toLowerCase() === normalized || sub.label.toLowerCase() === normalized,
		);
		if (configured) return configured.slug;
	}
	return subcolumns.length === 1 ? subcolumns[0]?.slug : undefined;
}

/**
 * Wyciąga alias z linku YAML: "[[Sekrety/S1|S1]]" → "S1".
 * Jeśli brak aliasu, zwraca ostatni segment ścieżki ("[[Sekrety/S1]]" → "S1").
 */
function extractAlias(link: string): string {
	const withAlias = link.match(/\[\[.*?\|(.*?)\]\]/);
	if (withAlias?.[1]) return withAlias[1].trim();
	const bare = link.match(/\[\[(.*?)\]\]/);
	if (bare?.[1]) {
		const parts = bare[1].split('/');
		return (parts[parts.length - 1] ?? bare[1]).trim();
	}
	return link.trim();
}

/**
 * Parsuje listę linków YAML i zwraca aliasy sekretów.
 */
function extractSecretIds(fm: Record<string, unknown>, key: string): string[] {
	const raw = fm[key];
	if (!raw) return [];
	const arr: string[] = Array.isArray(raw)
		? raw.map(v => String(v))
		: [String(raw)];
	return arr.map(extractAlias).filter(Boolean);
}

/** Czyta mapę klucz → tekst z frontmattera (np. `aspekty_stan`, `lustro`, `uwagi`). */
function fmStringMap(fm: Record<string, unknown>, key: string): Record<string, string> {
	const raw = frontmatterValue(fm, [key]);
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
	const result: Record<string, string> = {};
	for (const [name, value] of Object.entries(raw as Record<string, unknown>)) {
		if (typeof value === 'string' && value.trim()) result[name] = value.trim();
		else if (Array.isArray(value)) {
			const joined = value.map(item => String(item).trim()).filter(Boolean).join('\n');
			if (joined) result[name] = joined;
		}
	}
	return result;
}

/** Czyta mapę `definicje:` — tekst może być stringiem albo obiektem z metadanych. */
function parseDefinitionMap(value: unknown): Record<string, { tekst: string; stan?: string; uwagi?: string }> {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
	const result: Record<string, { tekst: string; stan?: string; uwagi?: string }> = {};
	for (const [name, raw] of Object.entries(value as Record<string, unknown>)) {
		if (typeof raw === 'string') {
			if (raw.trim()) result[name] = { tekst: raw.trim() };
			continue;
		}
		if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
		const rec = raw as Record<string, unknown>;
		const tekst = fmString(rec, ['tekst', 'text', 'opis', 'description', 'definicja']);
		if (!tekst) continue;
		const entry: { tekst: string; stan?: string; uwagi?: string } = { tekst };
		const stan = fmString(rec, ['stan', 'status']);
		const uwagi = fmString(rec, ['uwagi', 'notes', 'notatka']);
		if (stan) entry.stan = stan;
		if (uwagi) entry.uwagi = uwagi;
		result[name] = entry;
	}
	return result;
}

/**
 * Parsuje sekcję ## Definicje z treści pliku arcu.
 * Zwraca mapę nagłówek-### → tekst-akapitu.
 */
function parseDefinitions(content: string): Record<string, string> {
	const defs: Record<string, string> = {};
	const defsMatch = content.match(/^##\s+Definicje\s*$/im);
	if (!defsMatch) return defs;
	const afterDefs = content.slice(content.indexOf(defsMatch[0]) + defsMatch[0].length);
	const subSections = afterDefs.split(/^###\s+/m);
	for (const section of subSections.slice(1)) {
		const lines = section.split('\n');
		const heading = (lines[0] ?? '').trim();
		if (!heading) continue;
		const bodyLines: string[] = [];
		for (let i = 1; i < lines.length; i++) {
			if (/^##/.test(lines[i] ?? '')) break;
			bodyLines.push(lines[i] ?? '');
		}
		const body = bodyLines.join('\n').trim();
		if (heading) defs[heading] = body;
	}
	return defs;
}

/** Sprawdza wartość Class w FM (uwzględnia Class: Thread z podtyp: arc/subplot/mechanic). */
function matchClass(fm: Record<string, unknown>, expected: string): boolean {
	const v = fmString(fm, ['Class', 'class']);
	if (!v) return false;
	const norm = v.toLowerCase();
	// Zasada 4: plik z Class: Test jest ignorowany
	if (norm === 'test') return false;

	if (norm === expected.toLowerCase()) return true;

	// Wariant z Class: Thread i podtyp: arc / subplot / mechanic
	if (norm === 'thread' || norm === 'wątek' || norm === 'watek') {
		const subtype = fmString(fm, ['podtyp', 'subtype', 'subType', 'typ', 'type'])?.toLowerCase();
		if (subtype === expected.toLowerCase()) return true;
	}
	return false;
}

// ---------------------------------------------------------------------------
// Aliasy klucza kolejności kolumny
// ---------------------------------------------------------------------------

/**
 * Kreator książki zapisuje `ColumnOrder` (BookService), a narzędzie konfiguracji
 * akceptuje też `column_order` / `kolumna`. `fmNumber` porównuje klucze dokładnie,
 * więc wszystkie warianty muszą być wymienione explicite — inaczej poprawnie
 * ponumerowana kolumna dostaje fallback 999.
 */
const COLUMN_ORDER_KEYS: string[] = [
	'column_order',
	'columnOrder',
	'ColumnOrder',
	'column order',
	'kolumna',
	'order',
	'Order',
];

// ---------------------------------------------------------------------------
// Prefiksy kluczy komórek
// ---------------------------------------------------------------------------

/** Prefiksy nowego formatu kluczy komórek. */
const CELL_PREFIXES = ['arc_', 'subplot_', 'mechanic_'] as const;
/** Stary prefiks dla wstecznej kompatybilności (dual-read). */
const LEGACY_PREFIX = 'kom_';

/**
 * Rozpoznaje typ kolumny z klucza komórki.
 * Zwraca typ ('arc' | 'subplot' | 'mechanic') i resztę klucza, lub null.
 */
function parseCellKeyType(key: string): { type: 'arc' | 'subplot' | 'mechanic'; rest: string } | null {
	for (const prefix of CELL_PREFIXES) {
		if (key.startsWith(prefix)) {
			return { type: prefix.slice(0, -1) as 'arc' | 'subplot' | 'mechanic', rest: key.slice(prefix.length) };
		}
	}
	return null;
}

// ---------------------------------------------------------------------------
// PlotGridReader
// ---------------------------------------------------------------------------

/**
 * Serwis odczytu danych PlotGrid z vaultu Obsidian.
 * Czyta pliki Beat, Arc, Subplot, Mechanic, Secret z podanego rootFolder.
 * Nie używa Node.js fs — wyłącznie Obsidian API.
 *
 * Dual-Read: odczytuje nowe klucze (arc_, subplot_, mechanic_, secret_seed/partial/reveal/undermine)
 * z fallbackiem na stare klucze (kom_*, sekret_zasiew/czesciowo/pelne/podwazenie).
 */
export class PlotGridReader {
	constructor(
		private readonly app: App,
		/** Ścieżka główna projektu (bez trailing slash). */
		private readonly rootFolder: string,
		/** Konfiguracja z pliku książki — foldery ról i mapowanie pól. */
		private readonly options: PlotGridReaderOptions = {},
	) {}

	/**
	 * Klucze pola systemowego z uwzględnieniem `field_map_<Pole>` z książki.
	 * Mapowanie użytkownika ma pierwszeństwo przed nazwą wbudowaną.
	 */
	private resolveKeys(keys: string[]): string[] {
		const map = this.options.systemFieldMap ?? {};
		const resolved: string[] = [];
		for (const key of keys) {
			const alias = map[key];
			if (alias) resolved.push(alias);
			resolved.push(key);
		}
		return [...new Set(resolved)];
	}

	private fmBeat(fm: Record<string, unknown>, keys: string[]): string | undefined {
		return fmString(fm, this.resolveKeys(keys));
	}

	private fmBeatNumber(fm: Record<string, unknown>, keys: string[]): number | undefined {
		return fmNumber(fm, this.resolveKeys(keys));
	}

	// -------------------------------------------------------------------------
	// Publiczne metody
	// -------------------------------------------------------------------------

	/** Wczytuje wszystkie beaty projektu posortowane po Act, Order (z cache po mtime). */
	async readBeats(): Promise<Beat[]> {
		const beats: Beat[] = [];
		const files = this.candidateFiles(['Beaty', 'Beats'], 'beats');
		for (const file of files) {
			const fm = this.fm(file);
			if (!matchClass(fm, 'beat')) continue;
			const parsedBody = await this.readBeatBodyCached(file);
			const beat = this.parseBeat(file, fm, parsedBody);
			this.applyFieldMappings(fm, beat);
			beats.push(beat);
		}
		beats.sort((a, b) => a.act - b.act || a.order - b.order);
		return beats;
	}

	private async readBeatBodyCached(file: TFile): Promise<ParsedBeatBody> {
		const mtime = (file as { stat?: { mtime?: number } }).stat?.mtime;
		if (typeof mtime === 'number') {
			const cached = beatBodyCache.get(file.path);
			if (cached && cached.mtime === mtime) {
				return cached.parsed;
			}
		}
		const vault = this.app.vault as {
			cachedRead?: (f: TFile) => Promise<string>;
			read: (f: TFile) => Promise<string>;
		};
		const content = vault.cachedRead
			? await vault.cachedRead(file)
			: await vault.read(file);
		const parsed = parseBeatSections(content);
		if (typeof mtime === 'number') {
			beatBodyCache.set(file.path, { mtime, parsed });
		}
		return parsed;
	}

	/**
	 * Klucze frontmattera obecne w plikach beatu, które nie są jeszcze
	 * obsługiwane wbudowanie — podpowiedzi dla edytora mapowań.
	 */
	detectBeatFields(exclude: string[] = []): string[] {
		const frontmatters = this.candidateFiles(['Beaty', 'Beats'], 'beats')
			.map(file => this.fm(file))
			.filter(fm => matchClass(fm, 'beat'));
		return detectBeatFields(frontmatters, exclude);
	}

	/** Stosuje mapowania z pliku książki do jednego beatu. */
	private applyFieldMappings(fm: Record<string, unknown>, beat: Beat): void {
		const mappings: PlotGridFieldMapping[] = this.options.fieldMappings ?? [];
		for (const mapping of mappings) {
			if (mapping.typ === 'ignore') continue;
			const raw = fm[mapping.pole];
			if (raw === null || raw === undefined) continue;

			if (mapping.typ === 'attribute') {
				const text = toAttributeText(raw);
				if (!text) continue;
				if (!beat.mappedAttributes) beat.mappedAttributes = {};
				beat.mappedAttributes[mapping.pole] = {
					label: mapping.etykieta || mapping.pole,
					value: text,
					sourceKey: mapping.pole,
					showInTable: mapping.pokazWTabeli !== false,
				};
				continue;
			}

			const values = toEntryValues(raw, mapping.trybTekstu ?? 'lines');
			if (values.length === 0) continue;

			if (mapping.typ === 'cell') {
				const key = mappingCellKey(mapping);
				beat.cells[key] = [...(beat.cells[key] ?? []), ...values];
				continue;
			}

			if (mapping.typ === 'secret') {
				const ids = values.map(extractAlias).filter(Boolean);
				if (ids.length === 0) continue;
				const kind = mapping.zdarzenie ?? 'zasiew';
				const target = kind === 'zasiew' ? beat.sekretZasiew
					: kind === 'czesciowo' ? beat.sekretCzesciowo
					: kind === 'pelne' ? beat.sekretPelne
					: beat.sekretPodwazenie;
				for (const id of ids) {
					if (!target.includes(id)) target.push(id);
				}
			}
		}
	}

	/** Wczytuje wszystkie subploty posortowane po columnOrder. */
	readSubplots(): Subplot[] {
		const result: Subplot[] = [];
		const files = this.candidateFiles(['Subploty', 'Subplots', 'Wątki', 'Watki', 'Threads'], 'subplots');
		for (const file of files) {
			const fm = this.fm(file);
			if (!matchClass(fm, 'subplot')) continue;
			result.push(this.parseSubplot(file, fm));
		}
		return result.sort((a, b) => a.columnOrder - b.columnOrder);
	}

	/** Wczytuje wszystkie mechaniki posortowane po columnOrder. */
	readMechanics(): Mechanic[] {
		const result: Mechanic[] = [];
		const files = this.candidateFiles(['Mechaniki', 'Mechanics', 'Wątki', 'Watki', 'Threads'], 'mechanics');
		for (const file of files) {
			const fm = this.fm(file);
			if (!matchClass(fm, 'mechanic')) continue;
			result.push(this.parseMechanic(file, fm));
		}
		return result.sort((a, b) => a.columnOrder - b.columnOrder);
	}

	/** Wczytuje wszystkie sekrety. */
	readSecrets(): Secret[] {
		const result: Secret[] = [];
		const files = this.candidateFiles(['Sekrety', 'Secrets'], 'secrets');
		for (const file of files) {
			const fm = this.fm(file);
			if (!matchClass(fm, 'secret')) continue;
			result.push(this.parseSecret(file, fm));
		}
		return result.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
	}

	/** Wczytuje wszystkie postacie / obsadę (Class: Character). */
	readCharacters(): Character[] {
		const result: Character[] = [];
		const files = this.candidateFiles(['Postacie', 'Postaci', 'Characters', 'Obsada'], 'characters');
		for (const file of files) {
			const fm = this.fm(file);
			if (!matchClass(fm, 'character')) continue;
			result.push(this.parseCharacter(file, fm));
		}
		return result.sort((a, b) => a.name.localeCompare(b.name, 'pl'));
	}

	/** Wczytuje dziennik decyzji (Class: Decision). */
	readDecisions(): Decision[] {
		const result: Decision[] = [];
		const files = this.candidateFiles(['Decyzje', 'Decisions'], 'decisions');
		for (const file of files) {
			const fm = this.fm(file);
			if (!matchClass(fm, 'decision')) continue;
			result.push(this.parseDecision(file, fm));
		}
		return result.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
	}

	/** Wykrywa klucze frontmattera wymagające ujednolicenia w plikach projektu. */
	readFrontmatterKeyChanges(): FrontmatterKeyFilePlan[] {
		const plans: FrontmatterKeyFilePlan[] = [];
		for (const file of this.candidateFiles([], undefined)) {
			const fm = this.fm(file);
			const className = fmString(fm, ['Class']);
			if (!className) continue;
			const effectiveClass = ['thread', 'wątek', 'watek'].includes(className.toLowerCase())
				? fmString(fm, ['podtyp', 'subtype', 'typ', 'type']) ?? className
				: className;
			const changes = findFrontmatterKeyChanges(fm, effectiveClass);
			if (changes.length > 0) plans.push({ filePath: file.path, changes });
		}
		return plans;
	}

	private parseDecision(file: TFile, fm: Record<string, unknown>): Decision {
		const rawStatus = (fmString(fm, ['status', 'Status']) ?? 'otwarte').toLowerCase().replace(/\s+/g, '');
		const status: DecisionStatus = rawStatus.startsWith('roz')
			? 'rozstrzygniete'
			: rawStatus.startsWith('cz') || rawStatus === 'partial'
			? 'czesciowo'
			: 'otwarte';
		return {
			filePath: file.path,
			id: fmString(fm, ['id', 'Id']) ?? file.basename,
			pytanie: fmString(fm, ['pytanie', 'Pytanie', 'question']) ?? file.basename,
			opcje: fmString(fm, ['opcje', 'Opcje', 'options']),
			zalezyOd: parseDecisionIdList(fmStringList(fm, ['zalezy_od', 'ZalezyOd'])),
			odblokowuje: fmStringList(fm, ['odblokowuje', 'Odblokowuje']),
			odblokowujeOpis: fmString(fm, ['odblokowuje_opis', 'OdblokowujeOpis']),
			dotyczyBeatow: fmStringList(fm, ['dotyczy_beatow', 'DotyczyBeatow']),
			status,
			rozstrzygniecie: fmString(fm, ['rozstrzygniecie', 'Rozstrzygniecie', 'decyzja']),
			data: fmString(fm, ['data', 'Data', 'date']),
			zastepuje: [
				...fmStringList(fm, ['zastepuje', 'Zastępuje', 'zastępuje']),
			].filter((v, i, a) => a.indexOf(v) === i),
		};
	}

	// -------------------------------------------------------------------------
	// Asynchroniczne (wymagają odczytu treści pliku dla definicji)
	// -------------------------------------------------------------------------

	/**
	 * Wczytuje wszystkie arce z definicjami podkolumn.
	 * Async bo wymaga app.vault.read() dla sekcji ## Definicje.
	 */
	async readArcs(): Promise<Arc[]> {
		const result: Arc[] = [];
		const files = this.candidateFiles(['Arcy', 'Arci', 'Arcs', 'Wątki', 'Watki', 'Threads'], 'arcs');
		for (const file of files) {
			const fm = this.fm(file);
			if (!matchClass(fm, 'arc')) continue;
			const content = await this.app.vault.read(file);
			result.push(this.parseArc(file, fm, content));
		}
		return result.sort((a, b) => a.columnOrder - b.columnOrder);
	}

	// -------------------------------------------------------------------------
	// Wzbogacanie kolumn z treści beatów
	// -------------------------------------------------------------------------

	/**
	 * Uzupełnia podkolumny w arcach i subplotach na podstawie kluczy
	 * arc_* / subplot_* (oraz legacy kom_*) znalezionych w beatach.
	 */
	enrichSubcolumnsFromBeats(cols: (Arc | Subplot)[], beats: Beat[]): void {
		for (const col of cols) {
			const subSet = new Set(col.podkolumny);
			const hidden = new Set(col.hiddenPodkolumny ?? []);
			const colType = 'owner' in col ? 'arc' : 'subplot';
			const newPrefix = `${colType}_${col.id.toLowerCase()}_`;
			const legacyPrefix = `${LEGACY_PREFIX}${col.id.toLowerCase()}_`;

			for (const beat of beats) {
				for (const key of Object.keys(beat.cells)) {
					const lower = key.toLowerCase();
					let subName: string | undefined;

					if (lower.startsWith(newPrefix)) {
						subName = key.slice(newPrefix.length).trim();
					} else if (lower.startsWith(legacyPrefix)) {
						subName = key.slice(legacyPrefix.length).trim();
					}

					if (subName && !subSet.has(subName) && !hidden.has(subName)) {
						col.podkolumny.push(subName);
						subSet.add(subName);
					}
				}
			}
		}
	}

	/**
	 * Tworzy syntetyczne kolumny (np. Mechaniki jak 'dawkowanie') dla kluczy
	 * mechanic_* / kom_* które nie mają odpowiadającego pliku Arc/Subplot/Mechanic.
	 */
	synthesizeMissingColumns(
		beats: Beat[],
		existingColIds: Set<string>,
	): Mechanic[] {
		const newMechs: Mechanic[] = [];
		const seen = new Set<string>();

		for (const beat of beats) {
			for (const key of Object.keys(beat.cells)) {
				let colId: string | undefined;

				// Tylko klucze mechanik (mechanic_*) lub legacy 'dawkowanie'/'stawka' mogą być syntetycznymi mechanikami.
				// Nigdy nie zamieniaj arc_* ani subplot_* na mechaniki!
				const parsed = parseCellKeyType(key);
				if (parsed) {
					if (parsed.type !== 'mechanic') continue;
					const underscoreIdx = parsed.rest.indexOf('_');
					colId = (underscoreIdx >= 0 ? parsed.rest.slice(0, underscoreIdx) : parsed.rest).toLowerCase();
				} else {
					// Legacy: kom_<id>[_<sub>] — syntetyzuj tylko znane mechaniki legacy
					const match = key.match(/^kom_([^_]+)(?:_(.+))?$/i);
					if (match) {
						const candidate = (match[1] ?? '').toLowerCase();
						if (candidate === 'dawkowanie' || candidate === 'stawka' || candidate === 'dosing') {
							colId = candidate;
						}
					}
				}

				if (!colId) continue;
				if (!existingColIds.has(colId) && !seen.has(colId)) {
					seen.add(colId);
					let nazwa = colId.charAt(0).toUpperCase() + colId.slice(1).replace(/-/g, ' ');
					let kolor = '#8a8a8a';
					if (colId === 'dawkowanie' || colId === 'dosing') {
						nazwa = 'POV, dawkowanie, telling';
						kolor = '#8a8a8a';
					} else if (colId === 'stawka') {
						nazwa = 'Stawka';
						kolor = '#7a7a7a';
					}
					newMechs.push({
						filePath: '',
						id: colId,
						nazwa,
						kolor,
						columnOrder: 980 + newMechs.length,
					});
				}
			}
		}
		return newMechs;
	}

	// -------------------------------------------------------------------------
	// Parsery prywatne
	// -------------------------------------------------------------------------

	private parseBeat(
		file: TFile,
		fm: Record<string, unknown>,
		parsedBody: ParsedBeatBody = { sections: {}, sectionOrder: [], sectionRanges: {}, issues: [] },
	): Beat {
		const cells: Record<string, string[]> = {};
		const entryStatuses: Record<string, EntryConfidence[]> = {};
		const extraFields: Record<string, string> = {};
		const legacyCellKeys: string[] = [];
		const mappedKeys = new Set((this.options.fieldMappings ?? []).map(m => m.pole.toLowerCase()));

		// 1. Sekcje z treści notatki (źródło prawdy w nowym modelu)
		for (const sectionId of parsedBody.sectionOrder) {
			const entries = parsedBody.sections[sectionId] ?? [];
			cells[sectionId] = entries.map(e => e.text);
			entryStatuses[sectionId] = entries.map(e => e.status);
		}

		// 2. Wykryj pozostałości starego formatu we frontmatterze (dual-read do czasu migracji)
		const legacyCells: Record<string, string[]> = {};
		const legacyStatuses: Record<string, EntryConfidence[]> = {};
		for (const [key, val] of Object.entries(fm)) {
			const lower = key.toLowerCase();
			const isLegacyCellKey = CELL_PREFIXES.some(p => lower.startsWith(p))
				|| lower.startsWith(LEGACY_PREFIX);

			if (!isLegacyCellKey) {
				if (
					!BEAT_STRUCTURAL_KEYS.has(lower)
					&& !mappedKeys.has(lower)
					&& !lower.startsWith('secret_')
					&& !lower.startsWith('sekret_')
					&& !lower.endsWith('_stan')
				) {
					const text = toAttributeText(val);
					if (text) extraFields[key] = text;
				}
				continue;
			}
			legacyCellKeys.push(key);
			if (val === null || val === undefined) continue;

			if (lower.endsWith('_stan')) {
				const cellKeyName = key.slice(0, -'_stan'.length);
				const rawList = Array.isArray(val) ? val : [val];
				legacyStatuses[cellKeyName] = rawList.map(item => parseEntryConfidence(item) ?? DEFAULT_ENTRY_CONFIDENCE);
				continue;
			}

			if (Array.isArray(val)) {
				const list = val.map(String).map(s => s.trim()).filter(Boolean);
				if (list.length > 0) legacyCells[key] = list;
			} else if (typeof val === 'string' && val.trim()) {
				legacyCells[key] = [val.trim()];
			} else if (typeof val === 'number' || typeof val === 'boolean') {
				legacyCells[key] = [String(val)];
			}
		}

		for (const [key, list] of Object.entries(legacyCells)) {
			cells[key] = [...(cells[key] ?? []), ...list];
		}
		for (const [key, stList] of Object.entries(legacyStatuses)) {
			entryStatuses[key] = [...(entryStatuses[key] ?? []), ...stList];
		}

		// Parsuj pov — wyciągnij alias z linku
		const povRaw = this.fmBeat(fm, ['pov', 'POV']);
		const pov = povRaw ? extractAlias(povRaw) : undefined;

		// Stan jest tylko aliasem zgodności; nowy status wynika z wpisów.
		const stanRaw = this.fmBeat(fm, ['stan'])?.toLowerCase();
		const legacyStan: BeatStan | undefined =
			stanRaw === 'zatw' ? 'zatw'
			: stanRaw === 'prop' ? 'prop'
			: stanRaw === 'otwarte' ? 'otwarte'
			: undefined;
		const statusRaw = this.fmBeat(fm, ['Status', 'status']);
		const legacyStatus: EntryConfidence | undefined = legacyStan === 'zatw'
			? 'pewne'
			: legacyStan === 'prop'
				? 'robocze'
				: legacyStan === 'otwarte'
					? 'puste'
					: undefined;
		const manualStatus = (statusRaw ? parseEntryConfidence(statusRaw) : undefined)
			?? (hasFrontmatterKey(fm, 'stan') ? legacyStatus : undefined);
		const status = manualStatus
			?? weakestConfidence(Object.values(entryStatuses).flat())
			?? 'puste';
		const stan: BeatStan = legacyStan
			?? (status === 'pewne' ? 'zatw' : status === 'puste' ? 'otwarte' : 'prop');

		return {
			filePath: file.path,
			name: this.fmBeat(fm, ['title', 'Title', 'Nazwa', 'name', 'Name']) ?? file.basename,
			act: this.fmBeatNumber(fm, ['Act', 'act', 'Akt', 'akt']) ?? 1,
			order: this.fmBeatNumber(fm, ['Order', 'order', 'Sequence', 'sequence']) ?? 999,
			range: this.fmBeat(fm, ['Range', 'range']),
			purpose: this.fmBeat(fm, ['Purpose', 'purpose', 'Opis', 'opis']),
			tension: this.fmBeatNumber(fm, ['StoryTension', 'storyTension', 'tension']),
			pacing: this.fmBeatNumber(fm, ['StoryPacing', 'storyPacing', 'pacing']),
			pov,
			stawka: this.fmBeatNumber(fm, ['stawka']),
			stan,
			status,
			// Zdarzenia sekretów: dual-read (nowe angielskie + stare polskie)
			sekretZasiew:     [
				...extractSecretIds(fm, 'secret_seed'),
				...extractSecretIds(fm, 'sekret_zasiew'),
			].filter((v, i, a) => a.indexOf(v) === i),
			sekretCzesciowo:  [
				...extractSecretIds(fm, 'secret_partial'),
				...extractSecretIds(fm, 'sekret_czesciowo'),
			].filter((v, i, a) => a.indexOf(v) === i),
			sekretPelne:      [
				...extractSecretIds(fm, 'secret_reveal'),
				...extractSecretIds(fm, 'sekret_pelne'),
			].filter((v, i, a) => a.indexOf(v) === i),
			sekretPodwazenie: [
				...extractSecretIds(fm, 'secret_undermine'),
				...extractSecretIds(fm, 'sekret_podwazenie'),
			].filter((v, i, a) => a.indexOf(v) === i),
			cells,
			entryStatuses,
			...(parsedBody.sectionOrder.length > 0 ? { bodySectionIds: parsedBody.sectionOrder } : {}),
			...(parsedBody.issues.length > 0 ? { sectionIssues: parsedBody.issues } : {}),
			...(legacyCellKeys.length > 0 ? { legacyCellKeys } : {}),
			...(Object.keys(legacyCells).length > 0 ? { legacyCells } : {}),
			...(Object.keys(legacyStatuses).length > 0 ? { legacyEntryStatuses: legacyStatuses } : {}),
			...(Object.keys(extraFields).length > 0 ? { extraFields } : {}),
		};
	}

	private parseArc(file: TFile, fm: Record<string, unknown>, content: string): Arc {
		const ownerRaw = fmString(fm, ['owner', 'Owner']);
		// Definicje mogą leżeć w treści (## Definicje / ###) albo w mapie YAML
		// `definicje:` — użytkownik wybiera formę, wtyczka czyta obie.
		const defs: Record<string, string> = { ...parseDefinitions(content) };
		const yamlDefs = parseDefinitionMap(frontmatterValue(fm, ['definicje']));
		for (const [name, def] of Object.entries(yamlDefs)) defs[name] = def.tekst;

		const aspektyStan = fmStringMap(fm, 'aspekty_stan');
		const lustro = fmStringMap(fm, 'lustro');
		const uwagi = fmStringMap(fm, 'uwagi');

		const hasExplicitSubcolumns = hasFrontmatterKey(fm, 'podkolumny')
			|| hasFrontmatterKey(fm, 'subcolumns');
		let rawPodkolumny = fmStringList(fm, 'podkolumny');
		if (rawPodkolumny.length === 0) rawPodkolumny = fmStringList(fm, 'subcolumns');
		if (rawPodkolumny.length === 0 && !hasExplicitSubcolumns) {
			// Jeśli brak listy w YAML, użyj nazw definicji (treść + mapa YAML)
			rawPodkolumny = Object.keys(defs);
		}
		const { subcolumns, hiddenSlugs } = parsePodkolumnyList(
			rawPodkolumny,
			frontmatterValue(fm, ['hidden_subcolumns']),
		);
		const defaultSubcolumnSlug = resolveDefaultSubcolumnSlug(
			fmString(fm, ['podkolumna_domyslna']),
			subcolumns,
		);
		const podkolumny = subcolumns.map(s => s.label);
		const hiddenPodkolumny = subcolumns.filter(s => hiddenSlugs.includes(s.slug)).map(s => s.label);

		const definitionMeta = buildArcDefinitionMeta({
			podkolumny,
			defs,
			yamlDefs,
			aspektyStan,
			uwagi,
			lustro,
		});

		const rawTitle = fmString(fm, ['nazwa', 'name', 'title', 'Title']) ?? file.basename;
		const nazwa = rawTitle.replace(/^w[aą]tek\s*-\s*/i, '');

		return {
			filePath: file.path,
			id: normalizeOwnerId(fmString(fm, ['id']) ?? this.toId(file.basename)),
			nazwa,
			owner: ownerRaw ? extractAlias(ownerRaw) : undefined,
			kolor: fmString(fm, ['kolor', 'color']) ?? '#c9a24a',
			columnOrder: fmNumber(fm, COLUMN_ORDER_KEYS) ?? 999,
			podkolumny,
			subcolumns,
			hiddenPodkolumny,
			hiddenSubcolumnSlugs: hiddenSlugs,
			defaultSubcolumnSlug,
			stan: this.parseStan(fm),
			definitions: defs,
			definitionMeta,
			aspektyStan,
			lustro,
			uwagi,
			// Atrybuty fundamentu postaci (z frontmattera)
			ghost: fmString(fm, ['ghost', 'Ghost', 'duch']),
			lie: fmString(fm, ['lie', 'Lie', 'kłamstwo', 'klamstwo']),
			truth: fmString(fm, ['truth', 'Truth', 'prawda']),
			want: fmString(fm, ['want', 'Want', 'pragnienie']),
			need: fmString(fm, ['need', 'Need', 'potrzeba']),
			flaws: fmString(fm, ['flaws', 'Flaws', 'wady']),
			handicaps: fmString(fm, ['handicaps', 'Handicaps', 'ograniczenia_fizyczne']),
			limitations: fmString(fm, ['limitations', 'Limitations', 'ograniczenia']),
		};
	}

	private parseSubplot(file: TFile, fm: Record<string, unknown>): Subplot {
		const rawTitle = fmString(fm, ['nazwa', 'name', 'title', 'Title']) ?? file.basename;
		const nazwa = rawTitle.replace(/^w[aą]tek\s*-\s*/i, '');

		let rawPodkolumny = fmStringList(fm, 'podkolumny');
		if (rawPodkolumny.length === 0) rawPodkolumny = fmStringList(fm, 'subcolumns');
		const { subcolumns, hiddenSlugs } = parsePodkolumnyList(
			rawPodkolumny,
			frontmatterValue(fm, ['hidden_subcolumns']),
		);
		const defaultSubcolumnSlug = resolveDefaultSubcolumnSlug(
			fmString(fm, ['podkolumna_domyslna']),
			subcolumns,
		);

		return {
			filePath: file.path,
			id: normalizeOwnerId(fmString(fm, ['id']) ?? this.toId(file.basename)),
			nazwa,
			kolor: fmString(fm, ['kolor', 'color']) ?? '#3f6e8c',
			columnOrder: fmNumber(fm, COLUMN_ORDER_KEYS) ?? 999,
			podkolumny: subcolumns.map(s => s.label),
			subcolumns,
			hiddenPodkolumny: subcolumns.filter(s => hiddenSlugs.includes(s.slug)).map(s => s.label),
			hiddenSubcolumnSlugs: hiddenSlugs,
			defaultSubcolumnSlug,
			stan: this.parseStan(fm),
			status: fmString(fm, ['Status', 'status', 'stan']),
			description: fmString(fm, ['opis', 'description']) ?? '',
		};
	}

	private parseMechanic(file: TFile, fm: Record<string, unknown>): Mechanic {
		const rawTitle = fmString(fm, ['nazwa', 'name', 'title', 'Title']) ?? file.basename;
		const nazwa = rawTitle.replace(/^w[aą]tek\s*-\s*/i, '');

		let rawPodkolumny = fmStringList(fm, 'podkolumny');
		if (rawPodkolumny.length === 0) rawPodkolumny = fmStringList(fm, 'subcolumns');
		const { subcolumns, hiddenSlugs } = parsePodkolumnyList(
			rawPodkolumny,
			frontmatterValue(fm, ['hidden_subcolumns']),
		);
		const defaultSubcolumnSlug = resolveDefaultSubcolumnSlug(
			fmString(fm, ['podkolumna_domyslna']),
			subcolumns,
		);

		return {
			filePath: file.path,
			id: normalizeOwnerId(fmString(fm, ['id']) ?? this.toId(file.basename)),
			nazwa,
			kolor: fmString(fm, ['kolor', 'color']) ?? '#8a8a8a',
			columnOrder: fmNumber(fm, COLUMN_ORDER_KEYS) ?? 999,
			podkolumny: subcolumns.length > 0 ? subcolumns.map(s => s.label) : undefined,
			subcolumns: subcolumns.length > 0 ? subcolumns : undefined,
			hiddenPodkolumny: subcolumns.filter(s => hiddenSlugs.includes(s.slug)).map(s => s.label),
			hiddenSubcolumnSlugs: hiddenSlugs,
			defaultSubcolumnSlug,
		};
	}

	private parseSecret(file: TFile, fm: Record<string, unknown>): Secret {
		const ktoWieRaw = fmStringList(fm, ['kto_wie', 'KtoWie', 'known_by', 'knownBy']);
		const revealRaw = fmString(fm, ['reveal_target', 'revealTarget', 'TargetBeat']);
		const etap = fmString(fm, ['Etap', 'etap']);
		const pytanieCzytelnika = fmString(fm, ['PytanieCzytelnika', 'pytanie_czytelnika', 'pytanieCzytelnika']);
		const jak = fmString(fm, ['Jak', 'jak']);
		const beatRef = fmString(fm, ['Beat', 'beat']);
		const wymiarIUwagi = fmString(fm, ['WymiarIUwagi', 'wymiar_i_uwagi', 'wymiarIUwagi']);
		const rawStatusZrodla = fmString(fm, ['StatusZrodla', 'status_zrodla', 'statusZrodla']);
		const statusZrodla = rawStatusZrodla ? parseEntryConfidence(rawStatusZrodla) : undefined;
		const fallbackEtapTitle = etap ? (/^\d+$/.test(etap) ? `Odsłona ${etap}` : etap) : undefined;

		return {
			filePath: file.path,
			id: file.basename,
			tytul: fmString(fm, ['tytul', 'title']) ?? pytanieCzytelnika ?? fallbackEtapTitle ?? file.basename,
			prawda: fmString(fm, ['prawda', 'truth', 'fact']) ?? '',
			ktoWie: ktoWieRaw.map(extractAlias).filter(Boolean),
			revealTarget: revealRaw ? extractAlias(revealRaw) : undefined,
			twist: fmString(fm, ['twist'])?.toLowerCase() === 'tak'
				|| fmString(fm, ['twist'])?.toLowerCase() === 'true',
			zasiewWymagany: fmString(fm, ['zasiew_wymagany', 'seed_required'])?.toLowerCase() !== 'nie'
				&& fmString(fm, ['zasiew_wymagany', 'seed_required'])?.toLowerCase() !== 'false',
			status: fmString(fm, ['Status', 'status', 'stan']),
			etap,
			pytanieCzytelnika,
			jak,
			beatRef,
			wymiarIUwagi,
			statusZrodla,
		};
	}

	private parseCharacter(file: TFile, fm: Record<string, unknown>): Character {
		const roleWLukach: Record<string, string> = {};
		for (const [key, val] of Object.entries(fm)) {
			const lower = key.toLowerCase();
			if (lower.startsWith('rolawluku') || lower.startsWith('rola_w_luku')) {
				const text = toAttributeText(val);
				if (text) roleWLukach[key] = text;
			}
		}
		const rawStatus = fmString(fm, ['StatusZrodla', 'status_zrodla', 'statusZrodla', 'Status', 'status']);
		return {
			filePath: file.path,
			id: fmString(fm, ['id']) ?? this.toId(file.basename),
			name: fmString(fm, ['name', 'Name', 'nazwa', 'title', 'Title']) ?? file.basename,
			pewneFakty: fmString(fm, ['PewneFakty', 'pewne_fakty', 'pewneFakty']),
			doWymyslenia: fmString(fm, ['DoWymyslenia', 'do_wymyslenia', 'doWymyslenia']),
			statusZrodla: rawStatus ? parseEntryConfidence(rawStatus) : undefined,
			roleWLukach,
		};
	}

	// -------------------------------------------------------------------------
	// Narzędzia prywatne
	// -------------------------------------------------------------------------

	/**
	 * Zwraca kandydatów plików markdown. Foldery skonfigurowane w pliku książki
	 * (`folder_<rola>`) mają pierwszeństwo przed domyślnymi nazwami.
	 */
	private candidateFiles(folderNames: string[], role?: string): TFile[] {
		const normalizedRoot = this.rootFolder.toLowerCase().replace(/\/$/, '');
		const allProjectFiles = this.app.vault
			.getMarkdownFiles()
			.filter(f => f.path.toLowerCase().startsWith(normalizedRoot));

		const configured = (role ? (this.options.folders?.[role] ?? []) : [])
			.map(folder => folder.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+|\/+$/g, ''))
			.filter(Boolean)
			.map(folder => folder.toLowerCase().startsWith(`${normalizedRoot}/`)
				? folder.toLowerCase()
				: `${normalizedRoot}/${folder.toLowerCase()}`);

		const inConfigured = allProjectFiles.filter(f =>
			configured.some(prefix => f.path.toLowerCase().startsWith(`${prefix}/`)));
		if (inConfigured.length > 0) return inConfigured;

		const folderPrefixes = folderNames.map(f => `${normalizedRoot}/${f.toLowerCase()}/`);
		const inFolders = allProjectFiles.filter(f => {
			const p = f.path.toLowerCase();
			return folderPrefixes.some(prefix => p.startsWith(prefix));
		});

		if (inFolders.length > 0) return inFolders;
		return allProjectFiles;
	}

	/** Wczytuje frontmatter pliku z metadataCache. */
	private fm(file: TFile): Record<string, unknown> {
		return (
			(this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) as Record<string, unknown>
		);
	}

	private parseStan(fm: Record<string, unknown>): 'zatw' | 'prop' | 'otwarte' {
		const v = fmString(fm, ['stan', 'Status', 'status'])?.toLowerCase();
		if (v === 'zatw' || v === 'approved') return 'zatw';
		if (v === 'prop' || v === 'proposed') return 'prop';
		return 'otwarte';
	}

	/**
	 * Konwertuje basename na id: małe litery, bez _, wielowyrazowe → myślnik.
	 * Usuwa prefiksy typu "Wątek - ".
	 */
	private toId(basename: string): string {
		const clean = basename.replace(/^w[aą]tek\s*-\s*/i, '');
		return clean
			.toLowerCase()
			.replace(/\s+/g, '-')
			.replace(/_/g, '-')
			.replace(/[^a-z0-9-]/g, '');
	}
}

// ---------------------------------------------------------------------------
// Eksporty pomocnicze: klucz, slugi podkolumn i wartość komórki
// ---------------------------------------------------------------------------

/** Zwraca znormalizowaną listę definicji podkolumn (slug + etykieta) dla kolumny. */
export function columnSubcolumns(col: Arc | Subplot | Mechanic): SubcolumnDef[] {
	if (col.subcolumns && col.subcolumns.length > 0) return col.subcolumns;
	if (!col.podkolumny || col.podkolumny.length === 0) return [];
	return parsePodkolumnyList(col.podkolumny, col.hiddenPodkolumny).subcolumns;
}

/** Rozwiązuje jawny default po slugu/nazwie; pojedyncza podkolumna jest domyślna automatycznie. */
export function defaultSubcolumnSlugFor(col: Arc | Subplot | Mechanic): string | null {
	const defs = columnSubcolumns(col);
	const configured = col.defaultSubcolumnSlug?.trim().toLowerCase();
	const match = configured
		? defs.find(def => def.slug.toLowerCase() === configured || def.label.toLowerCase() === configured)
		: undefined;
	return match?.slug ?? (defs.length === 1 ? defs[0]?.slug ?? null : null);
}

/** Zwraca widoczne definicje podkolumn w kolejności z pliku właściciela. */
export function visibleColumnSubcolumns(col: Arc | Subplot | Mechanic): SubcolumnDef[] {
	const defs = columnSubcolumns(col);
	const hiddenSlugs = new Set(col.hiddenSubcolumnSlugs ?? []);
	const hiddenLabels = new Set(col.hiddenPodkolumny ?? []);
	return defs.filter(s => !hiddenSlugs.has(s.slug) && !hiddenLabels.has(s.label));
}

/** Zwraca etykietę podkolumny na podstawie sluga lub nazwy. */
export function subcolumnLabelFor(
	col: Arc | Subplot | Mechanic,
	slugOrLabel: string | null | undefined,
): string | null {
	if (!slugOrLabel) return null;
	const defs = columnSubcolumns(col);
	const bySlug = defs.find(s => s.slug === slugOrLabel);
	if (bySlug) return bySlug.label;
	const byLabel = defs.find(s => s.label === slugOrLabel);
	return byLabel ? byLabel.label : slugOrLabel;
}

/** Zwraca slug podkolumny na podstawie sluga lub nazwy. */
export function subcolumnSlugFor(
	col: Arc | Subplot | Mechanic,
	slugOrLabel: string | null | undefined,
): string | null {
	if (!slugOrLabel) return null;
	const defs = columnSubcolumns(col);
	const bySlug = defs.find(s => s.slug === slugOrLabel);
	if (bySlug) return bySlug.slug;
	const byLabel = defs.find(s => s.label === slugOrLabel);
	return byLabel ? byLabel.slug : slugOrLabel;
}

/** Sprawdza, czy kolumna ma w beatach wpisy w sekcji bez podkolumny (`<kind>_<id>`). */
export function hasUnassignedSectionEntries(
	beats: Beat[],
	columnId: string,
	columnType: PlotGridSectionKind,
): boolean {
	return beats.some(beat => cellValue(beat, columnId, null, columnType).length > 0);
}

/** Poziomy pewności wpisów komórki (ściśle po slugu, z fallbackiem legacy tylko przed migracją). */
export function getEntryStatuses(
	beat: Beat,
	key: string,
	legacyLabelKey?: string,
): EntryConfidence[] | undefined {
	if (beat.entryStatuses?.[key]) return beat.entryStatuses[key];
	if (legacyLabelKey && beat.entryStatuses?.[legacyLabelKey]) return beat.entryStatuses[legacyLabelKey];
	if (beat.legacyCellKeys && beat.legacyCellKeys.length > 0) {
		const komKey = key.replace(/^(arc|subplot|mechanic)_/, 'kom_');
		return beat.entryStatuses?.[komKey];
	}
	return undefined;
}

/**
 * Buduje identyfikator sekcji / klucz komórki: `<type>_<id>[_<subSlug>]`.
 */
export function cellKey(columnId: string, sub: string | null, columnType?: string): string {
	if (columnType === 'arc' || columnType === 'subplot' || columnType === 'mechanic') {
		const owner = normalizeOwnerId(columnId);
		return sub ? `${columnType}_${owner}_${sub}` : `${columnType}_${owner}`;
	}
	const prefix = columnType ? `${columnType}_` : '';
	return sub ? `${prefix}${columnId}_${sub}` : `${prefix}${columnId}`;
}

/**
 * Zwraca wartość komórki z beatu lub pustą listę.
 * W nowym modelu dopasowanie jest ścisłe po identyfikatorze ze slugiem (bez rozmytego porównywania B5).
 * Fallback na stare klucze (`kom_*` lub nazwy przed slugifikacją) działa wyłącznie
 * dla beatów posiadających pozostałości starego formatu we frontmatterze.
 */
export function cellValue(
	beat: Beat,
	columnId: string,
	sub: string | null,
	columnType?: string,
): string[] {
	if (!beat?.cells) return [];

	// 1. Ścisłe dopasowanie kanoniczne (sekcje w treści ze slugiem)
	if (columnType === 'arc' || columnType === 'subplot' || columnType === 'mechanic') {
		const canonical = cellKey(columnId, sub, columnType);
		if (beat.cells[canonical] && beat.cells[canonical].length > 0) {
			return beat.cells[canonical];
		}
		if (beat.bodySectionIds?.includes(canonical)) {
			return [];
		}
	}

	// 2. Ścisłe dopasowanie dla jawnie przekazanego klucza
	if (columnType) {
		const exact = cellKey(columnId, sub, columnType);
		if (beat.cells[exact] && beat.cells[exact].length > 0) {
			return beat.cells[exact];
		}
	}

	// 3. Fallback wyłącznie dla niezmigrowanych beatów z polami frontmattera
	const hasLegacy = Boolean(beat.legacyCellKeys && beat.legacyCellKeys.length > 0)
		|| (!beat.bodySectionIds && Object.keys(beat.cells).length > 0);
	if (!hasLegacy) return [];

	for (const prefix of CELL_PREFIXES) {
		const key = sub ? `${prefix}${columnId}_${sub}` : `${prefix}${columnId}`;
		if (beat.cells[key] && beat.cells[key].length > 0) {
			return beat.cells[key];
		}
	}

	const legacyKey = sub ? `${LEGACY_PREFIX}${columnId}_${sub}` : `${LEGACY_PREFIX}${columnId}`;
	if (beat.cells[legacyKey] && beat.cells[legacyKey].length > 0) {
		return beat.cells[legacyKey];
	}

	const bareKey = sub ? `${columnId}_${sub}` : columnId;
	if (beat.cells[bareKey] && beat.cells[bareKey].length > 0) {
		return beat.cells[bareKey];
	}

	const norm = (s: string) => foldPolishAscii(s).toLowerCase().replace(/[\s_\-–—]+/g, '');
	for (const prefix of [...CELL_PREFIXES, LEGACY_PREFIX]) {
		const key = sub ? `${prefix}${columnId}_${sub}` : `${prefix}${columnId}`;
		const targetNorm = norm(key);
		for (const [k, v] of Object.entries(beat.cells)) {
			if (norm(k) === targetNorm && Array.isArray(v) && v.length > 0) {
				return v;
			}
		}
	}

	return [];
}
