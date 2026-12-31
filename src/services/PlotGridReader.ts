import type { App, TFile } from 'obsidian';
import type { Beat } from '../models/Beat';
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
	normalizeOwnerId,
	parseBeatSections,
	parseSubcolumnList,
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
	frontmatterValue,
	hasFrontmatterKey,
} from './frontmatterKeys';
import { parseDecisionIdList } from './openQuestionsLogic';

const beatBodyCache = new Map<string, { mtime: number; parsed: ParsedBeatBody }>();

/** Clears beat body parse cache (e.g. after saving). */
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

/** Reads a key -> text map from frontmatter (e.g. `definition_status`, `mirror`, `notes`). */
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

/** Parses `arc_positions` frontmatter map: arcId -> integer clamped to [-5, 5]. */
function parseArcPositions(raw: unknown): Record<string, number> | undefined {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
	const result: Record<string, number> = {};
	for (const [arcId, val] of Object.entries(raw as Record<string, unknown>)) {
		const id = normalizeOwnerId(arcId);
		if (!id) continue;
		const num = typeof val === 'number'
			? val
			: (typeof val === 'string' && val.trim() !== '' ? Number(val.trim()) : NaN);
		if (!Number.isFinite(num)) continue;
		result[id] = Math.max(-5, Math.min(5, Math.round(num)));
	}
	return Object.keys(result).length > 0 ? result : undefined;
}

/** Parses `arc_anchors` frontmatter map: arcId -> deduplicated non-empty string[]. */
function parseArcAnchors(raw: unknown): Record<string, string[]> | undefined {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
	const result: Record<string, string[]> = {};
	for (const [arcId, val] of Object.entries(raw as Record<string, unknown>)) {
		const id = normalizeOwnerId(arcId);
		if (!id) continue;
		const arr = Array.isArray(val)
			? val
			: (typeof val === 'string' && val.trim() !== '' ? [val] : []);
		const cleaned = [...new Set(arr.map(v => String(v).trim()).filter(Boolean))];
		if (cleaned.length > 0) {
			result[id] = cleaned;
		}
	}
	return Object.keys(result).length > 0 ? result : undefined;
}

/** Reads `definitions:` map — entries can be strings or metadata objects. */
function parseDefinitionMap(value: unknown): Record<string, { text: string; status?: string; notes?: string }> {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
	const result: Record<string, { text: string; status?: string; notes?: string }> = {};
	for (const [name, raw] of Object.entries(value as Record<string, unknown>)) {
		if (typeof raw === 'string') {
			if (raw.trim()) result[name] = { text: raw.trim() };
			continue;
		}
		if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
		const rec = raw as Record<string, unknown>;
		const text = fmString(rec, ['text', 'description']);
		if (!text) continue;
		const entry: { text: string; status?: string; notes?: string } = { text };
		const status = fmString(rec, ['status']);
		const notes = fmString(rec, ['notes']);
		if (status) entry.status = status;
		if (notes) entry.notes = notes;
		result[name] = entry;
	}
	return result;
}

/**
 * Parses `## Definitions` from an arc file body.
 * Returns a map of `### heading` -> paragraph text.
 */
function parseDefinitions(content: string): Record<string, string> {
	const defs: Record<string, string> = {};
	const defsMatch = content.match(/^##\s+Definitions?\s*$/im);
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

/** Checks Class value in frontmatter (ignoring `Class: Test`). */
function matchClass(fm: Record<string, unknown>, expected: string): boolean {
	const v = fmString(fm, ['Class', 'class']);
	if (!v) return false;
	const norm = v.toLowerCase();
	if (norm === 'test') return false;
	return norm === expected.toLowerCase();
}

// ---------------------------------------------------------------------------
// Column order key variants
// ---------------------------------------------------------------------------

const COLUMN_ORDER_KEYS: string[] = [
	'column_order',
	'columnOrder',
	'ColumnOrder',
	'column order',
	'order',
	'Order',
];

// ---------------------------------------------------------------------------
// Cell key prefixes
// ---------------------------------------------------------------------------

const CELL_PREFIXES = ['arc_', 'subplot_', 'mechanic_'] as const;

/**
 * Extracts column type and remaining key from a cell key, or returns null.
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
 * Reads PlotGrid data from the Obsidian vault (Beat, Arc, Subplot, Mechanic, Secret,
 * Character, Decision files under `rootFolder`). Uses Obsidian APIs only.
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

	/** Reads all project beats sorted by Act, Order (cached by mtime). */
	async readBeats(): Promise<Beat[]> {
		const beats: Beat[] = [];
		const files = this.candidateFiles(['Beats'], 'beats');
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
		const frontmatters = this.candidateFiles(['Beats'], 'beats')
			.map(file => this.fm(file))
			.filter(fm => matchClass(fm, 'beat'));
		return detectBeatFields(frontmatters, exclude);
	}

	/** Stosuje mapowania z pliku książki do jednego beatu. */
	private applyFieldMappings(fm: Record<string, unknown>, beat: Beat): void {
		const mappings: PlotGridFieldMapping[] = this.options.fieldMappings ?? [];
		for (const mapping of mappings) {
			if (mapping.type === 'ignore') continue;
			const raw = fm[mapping.source];
			if (raw === null || raw === undefined) continue;

			if (mapping.type === 'attribute') {
				const text = toAttributeText(raw);
				if (!text) continue;
				if (!beat.mappedAttributes) beat.mappedAttributes = {};
				beat.mappedAttributes[mapping.source] = {
					label: mapping.label || mapping.source,
					value: text,
					sourceKey: mapping.source,
					showInTable: mapping.showInTable !== false,
				};
				continue;
			}

			const values = toEntryValues(raw, mapping.textMode ?? 'lines');
			if (values.length === 0) continue;

			if (mapping.type === 'cell') {
				const key = mappingCellKey(mapping);
				beat.cells[key] = [...(beat.cells[key] ?? []), ...values];
				continue;
			}

			if (mapping.type === 'secret') {
				const ids = values.map(extractAlias).filter(Boolean);
				if (ids.length === 0) continue;
				const kind = mapping.event ?? 'seed';
				const target = kind === 'seed' ? beat.secretSeed
					: kind === 'partial' ? beat.secretPartial
					: kind === 'reveal' ? beat.secretReveal
					: beat.secretUndermine;
				for (const id of ids) {
					if (!target.includes(id)) target.push(id);
				}
			}
		}
	}

	/** Reads all subplots sorted by columnOrder. */
	readSubplots(): Subplot[] {
		const result: Subplot[] = [];
		const files = this.candidateFiles(['Subplots'], 'subplots');
		for (const file of files) {
			const fm = this.fm(file);
			if (!matchClass(fm, 'subplot')) continue;
			result.push(this.parseSubplot(file, fm));
		}
		return result.sort((a, b) => a.columnOrder - b.columnOrder);
	}

	/** Reads all mechanics sorted by columnOrder. */
	readMechanics(): Mechanic[] {
		const result: Mechanic[] = [];
		const files = this.candidateFiles(['Mechanics'], 'mechanics');
		for (const file of files) {
			const fm = this.fm(file);
			if (!matchClass(fm, 'mechanic')) continue;
			result.push(this.parseMechanic(file, fm));
		}
		return result.sort((a, b) => a.columnOrder - b.columnOrder);
	}

	/** Reads all secrets. */
	readSecrets(): Secret[] {
		const result: Secret[] = [];
		const files = this.candidateFiles(['Secrets'], 'secrets');
		for (const file of files) {
			const fm = this.fm(file);
			if (!matchClass(fm, 'secret')) continue;
			result.push(this.parseSecret(file, fm));
		}
		return result.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
	}

	/** Reads all characters / cast (`Class: Character`). */
	readCharacters(): Character[] {
		const result: Character[] = [];
		const files = this.candidateFiles(['Characters'], 'characters');
		for (const file of files) {
			const fm = this.fm(file);
			if (!matchClass(fm, 'character')) continue;
			result.push(this.parseCharacter(file, fm));
		}
		return result.sort((a, b) => a.name.localeCompare(b.name));
	}

	/** Reads decision log (`Class: Decision`). */
	readDecisions(): Decision[] {
		const result: Decision[] = [];
		const files = this.candidateFiles(['Decisions'], 'decisions');
		for (const file of files) {
			const fm = this.fm(file);
			if (!matchClass(fm, 'decision')) continue;
			result.push(this.parseDecision(file, fm));
		}
		return result.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
	}

	private parseDecision(file: TFile, fm: Record<string, unknown>): Decision {
		const rawStatus = (fmString(fm, ['status', 'Status']) ?? 'open').toLowerCase().replace(/\s+/g, '');
		const status: DecisionStatus =
			rawStatus.startsWith('res') ? 'resolved'
			: rawStatus.startsWith('par') ? 'partial'
			: 'open';
		return {
			filePath: file.path,
			id: fmString(fm, ['id', 'Id']) ?? file.basename,
			question: fmString(fm, ['question']) ?? file.basename,
			options: fmString(fm, ['options']),
			dependsOn: parseDecisionIdList(fmStringList(fm, ['depends_on'])),
			unlocks: fmStringList(fm, ['unlocks']),
			unlocksNote: fmString(fm, ['unlocks_note']),
			relatedBeats: fmStringList(fm, ['related_beats']),
			status,
			resolution: fmString(fm, ['resolution']),
			date: fmString(fm, ['date']),
			supersedes: fmStringList(fm, ['supersedes']).filter((v, i, a) => a.indexOf(v) === i),
		};
	}

	// -------------------------------------------------------------------------
	// Async readers (require reading file body for definitions)
	// -------------------------------------------------------------------------

	/** Reads all arcs with subcolumn definitions. */
	async readArcs(): Promise<Arc[]> {
		const result: Arc[] = [];
		const files = this.candidateFiles(['Arcs'], 'arcs');
		for (const file of files) {
			const fm = this.fm(file);
			if (!matchClass(fm, 'arc')) continue;
			const content = await this.app.vault.read(file);
			result.push(this.parseArc(file, fm, content));
		}
		return result.sort((a, b) => a.columnOrder - b.columnOrder);
	}

	// -------------------------------------------------------------------------
	// Enriching columns from beat body sections
	// -------------------------------------------------------------------------

	/**
	 * Fills subcolumns on arcs and subplots from `arc_*` / `subplot_*` keys
	 * found in beat sections.
	 */
	enrichSubcolumnsFromBeats(cols: (Arc | Subplot)[], beats: Beat[]): void {
		for (const col of cols) {
			const subSet = new Set(col.subcolumnNames);
			const hidden = new Set(col.hiddenSubcolumns ?? []);
			const colType = 'owner' in col ? 'arc' : 'subplot';
			const prefix = `${colType}_${col.id.toLowerCase()}_`;

			for (const beat of beats) {
				for (const key of Object.keys(beat.cells)) {
					const lower = key.toLowerCase();
					if (!lower.startsWith(prefix)) continue;
					const subName = key.slice(prefix.length).trim();
					if (subName && !subSet.has(subName) && !hidden.has(subName)) {
						col.subcolumnNames.push(subName);
						subSet.add(subName);
					}
				}
			}
		}
	}

	/**
	 * Creates synthetic mechanic columns for `mechanic_*` section keys
	 * that do not have a matching Mechanic file.
	 */
	synthesizeMissingColumns(
		beats: Beat[],
		existingColIds: Set<string>,
	): Mechanic[] {
		const newMechs: Mechanic[] = [];
		const seen = new Set<string>();

		for (const beat of beats) {
			for (const key of Object.keys(beat.cells)) {
				const parsed = parseCellKeyType(key);
				if (!parsed || parsed.type !== 'mechanic') continue;
				const underscoreIdx = parsed.rest.indexOf('_');
				const colId = (underscoreIdx >= 0 ? parsed.rest.slice(0, underscoreIdx) : parsed.rest).toLowerCase();
				if (!colId) continue;
				if (!existingColIds.has(colId) && !seen.has(colId)) {
					seen.add(colId);
					const name = colId.charAt(0).toUpperCase() + colId.slice(1).replace(/-/g, ' ');
					newMechs.push({
						filePath: '',
						id: colId,
						name,
						color: '#8a8a8a',
						columnOrder: 980 + newMechs.length,
					});
				}
			}
		}
		return newMechs;
	}

	// -------------------------------------------------------------------------
	// Private parsers
	// -------------------------------------------------------------------------

	private parseBeat(
		file: TFile,
		fm: Record<string, unknown>,
		parsedBody: ParsedBeatBody = { sections: {}, sectionOrder: [], sectionRanges: {}, issues: [] },
	): Beat {
		const cells: Record<string, string[]> = {};
		const entryStatuses: Record<string, EntryConfidence[]> = {};
		const extraFields: Record<string, string> = {};
		const mappedKeys = new Set((this.options.fieldMappings ?? []).map(m => m.source.toLowerCase()));

		// 1. Sections from note body (source of truth)
		for (const sectionId of parsedBody.sectionOrder) {
			const entries = parsedBody.sections[sectionId] ?? [];
			cells[sectionId] = entries.map(e => e.text);
			entryStatuses[sectionId] = entries.map(e => e.status);
		}

		// 2. Unmapped extra frontmatter fields
		for (const [key, val] of Object.entries(fm)) {
			const lower = key.toLowerCase();
			if (
				!BEAT_STRUCTURAL_KEYS.has(lower)
				&& !mappedKeys.has(lower)
				&& !lower.startsWith('secret_')
				&& !lower.startsWith('arc_')
				&& !lower.startsWith('subplot_')
				&& !lower.startsWith('mechanic_')
			) {
				const text = toAttributeText(val);
				if (text) extraFields[key] = text;
			}
		}

		const povRaw = this.fmBeat(fm, ['pov', 'POV']);
		const pov = povRaw ? extractAlias(povRaw) : undefined;

		// Status: derive from entries, fallback to explicit Status field.
		const statusRaw = this.fmBeat(fm, ['Status', 'status']);
		const manualStatus = statusRaw ? parseEntryConfidence(statusRaw) : undefined;
		const derivedStatus = weakestConfidence(Object.values(entryStatuses).flat());
		const status = (manualStatus ?? derivedStatus ?? 'open') as Beat['status'];
		const arcPositions = parseArcPositions(frontmatterValue(fm, ['arc_positions', 'arcPositions']));
		const arcAnchors = parseArcAnchors(frontmatterValue(fm, ['arc_anchors', 'arcAnchors']));
		return {
			filePath: file.path,
			id: fmString(fm, ['id', 'Id']) ?? this.toId(file.basename),
			name: this.fmBeat(fm, ['title', 'Title', 'name', 'Name']) ?? file.basename,
			act: this.fmBeatNumber(fm, ['Act', 'act']) ?? 1,
			order: this.fmBeatNumber(fm, ['Order', 'order', 'Sequence', 'sequence']) ?? 999,
			range: this.fmBeat(fm, ['Range', 'range']),
			purpose: this.fmBeat(fm, ['Purpose', 'purpose']),
			tension: this.fmBeatNumber(fm, ['StoryTension', 'storyTension', 'tension']),
			pacing: this.fmBeatNumber(fm, ['StoryPacing', 'storyPacing', 'pacing']),
			pov,
			stakes: this.fmBeatNumber(fm, ['stakes']),
			status,
			...(arcPositions ? { arcPositions } : {}),
			...(arcAnchors ? { arcAnchors } : {}),
			secretSeed: extractSecretIds(fm, 'secret_seed').filter((v, i, a) => a.indexOf(v) === i),
			secretPartial: extractSecretIds(fm, 'secret_partial').filter((v, i, a) => a.indexOf(v) === i),
			secretReveal: extractSecretIds(fm, 'secret_reveal').filter((v, i, a) => a.indexOf(v) === i),
			secretUndermine: extractSecretIds(fm, 'secret_undermine').filter((v, i, a) => a.indexOf(v) === i),
			cells,
			entryStatuses,
			...(parsedBody.sectionOrder.length > 0 ? { bodySectionIds: parsedBody.sectionOrder } : {}),
			...(parsedBody.issues.length > 0 ? { sectionIssues: parsedBody.issues } : {}),
			...(Object.keys(extraFields).length > 0 ? { extraFields } : {}),
		};
	}

	private parseArc(file: TFile, fm: Record<string, unknown>, content: string): Arc {
		const ownerRaw = fmString(fm, ['owner', 'Owner']);
		// Definitions can live in note body (## Definitions / ###) or in YAML map `definitions:`.
		const defs: Record<string, string> = { ...parseDefinitions(content) };
		const yamlDefs = parseDefinitionMap(frontmatterValue(fm, ['definitions']));
		for (const [name, def] of Object.entries(yamlDefs)) defs[name] = def.text;

		const definitionStatus = fmStringMap(fm, 'definition_status');
		const mirror = fmStringMap(fm, 'mirror');
		const notes = fmStringMap(fm, 'notes');

		const hasExplicitSubcolumns = hasFrontmatterKey(fm, 'subcolumns');
		let rawSubcolumns = fmStringList(fm, 'subcolumns');
		if (rawSubcolumns.length === 0 && !hasExplicitSubcolumns) {
			rawSubcolumns = Object.keys(defs);
		}
		const { subcolumns, hiddenSlugs } = parseSubcolumnList(
			rawSubcolumns,
			frontmatterValue(fm, ['hidden_subcolumns']),
		);
		const defaultSubcolumnSlug = resolveDefaultSubcolumnSlug(
			fmString(fm, ['default_subcolumn']),
			subcolumns,
		);
		const subcolumnNames = subcolumns.map(s => s.label);
		const hiddenSubcolumns = subcolumns.filter(s => hiddenSlugs.includes(s.slug)).map(s => s.label);

		const definitionMeta = buildArcDefinitionMeta({
			subcolumnNames,
			defs,
			yamlDefs,
			definitionStatus,
			notes,
			mirror,
		});

		const name = fmString(fm, ['name', 'title', 'Title']) ?? file.basename;
		const rawStatus = fmString(fm, ['status', 'Status'])?.toLowerCase();
		const status: Arc['status'] = rawStatus === 'approved'
			? 'approved'
			: rawStatus === 'proposed'
			? 'proposed'
			: 'open';

		return {
			filePath: file.path,
			id: normalizeOwnerId(fmString(fm, ['id']) ?? this.toId(file.basename)),
			name,
			owner: ownerRaw ? extractAlias(ownerRaw) : undefined,
			color: fmString(fm, ['color']) ?? '#c9a24a',
			columnOrder: fmNumber(fm, COLUMN_ORDER_KEYS) ?? 999,
			subcolumnNames,
			subcolumns,
			hiddenSubcolumns,
			hiddenSubcolumnSlugs: hiddenSlugs,
			defaultSubcolumnSlug,
			status,
			definitions: defs,
			definitionMeta,
			definitionStatus: Object.keys(definitionStatus).length > 0 ? definitionStatus : undefined,
			mirror: Object.keys(mirror).length > 0 ? mirror : undefined,
			notes: Object.keys(notes).length > 0 ? notes : undefined,
			ghost: fmString(fm, ['ghost', 'Ghost']),
			lie: fmString(fm, ['lie', 'Lie']),
			truth: fmString(fm, ['truth', 'Truth']),
			want: fmString(fm, ['want', 'Want']),
			need: fmString(fm, ['need', 'Need']),
			flaws: fmString(fm, ['flaws', 'Flaws']),
			handicaps: fmString(fm, ['handicaps', 'Handicaps']),
			limitations: fmString(fm, ['limitations', 'Limitations']),
		};
	}

	private parseSubplot(file: TFile, fm: Record<string, unknown>): Subplot {
		const name = fmString(fm, ['name', 'title', 'Title']) ?? file.basename;
		const rawSubcolumns = fmStringList(fm, 'subcolumns');
		const { subcolumns, hiddenSlugs } = parseSubcolumnList(
			rawSubcolumns,
			frontmatterValue(fm, ['hidden_subcolumns']),
		);
		const defaultSubcolumnSlug = resolveDefaultSubcolumnSlug(
			fmString(fm, ['default_subcolumn']),
			subcolumns,
		);

		const rawStatus = fmString(fm, ['status', 'Status'])?.toLowerCase();
		const status: Subplot['status'] = rawStatus === 'approved'
			? 'approved'
			: rawStatus === 'proposed'
			? 'proposed'
			: 'open';

		return {
			filePath: file.path,
			id: normalizeOwnerId(fmString(fm, ['id']) ?? this.toId(file.basename)),
			name,
			color: fmString(fm, ['color']) ?? '#3f6e8c',
			columnOrder: fmNumber(fm, COLUMN_ORDER_KEYS) ?? 999,
			subcolumnNames: subcolumns.map(s => s.label),
			subcolumns,
			hiddenSubcolumns: subcolumns.filter(s => hiddenSlugs.includes(s.slug)).map(s => s.label),
			hiddenSubcolumnSlugs: hiddenSlugs,
			defaultSubcolumnSlug,
			status,
			description: fmString(fm, ['description']) ?? '',
		};
	}

	private parseMechanic(file: TFile, fm: Record<string, unknown>): Mechanic {
		const name = fmString(fm, ['name', 'title', 'Title']) ?? file.basename;
		const rawSubcolumns = fmStringList(fm, 'subcolumns');
		const { subcolumns, hiddenSlugs } = parseSubcolumnList(
			rawSubcolumns,
			frontmatterValue(fm, ['hidden_subcolumns']),
		);
		const defaultSubcolumnSlug = resolveDefaultSubcolumnSlug(
			fmString(fm, ['default_subcolumn']),
			subcolumns,
		);

		return {
			filePath: file.path,
			id: normalizeOwnerId(fmString(fm, ['id']) ?? this.toId(file.basename)),
			name,
			color: fmString(fm, ['color']) ?? '#8a8a8a',
			columnOrder: fmNumber(fm, COLUMN_ORDER_KEYS) ?? 999,
			subcolumnNames: subcolumns.length > 0 ? subcolumns.map(s => s.label) : undefined,
			subcolumns: subcolumns.length > 0 ? subcolumns : undefined,
			hiddenSubcolumns: subcolumns.filter(s => hiddenSlugs.includes(s.slug)).map(s => s.label),
			hiddenSubcolumnSlugs: hiddenSlugs,
			defaultSubcolumnSlug,
		};
	}

	private parseSecret(file: TFile, fm: Record<string, unknown>): Secret {
		const knownByRaw = fmStringList(fm, ['known_by', 'knownBy']);
		const revealRaw = fmString(fm, ['reveal_target', 'revealTarget']);
		const stage = fmString(fm, ['stage']);
		const readerQuestion = fmString(fm, ['reader_question']);
		const how = fmString(fm, ['how']);
		const beatRef = fmString(fm, ['beats']);
		const dimensionNotes = fmString(fm, ['dimension_notes']);
		const rawSourceConfidence = fmString(fm, ['source_confidence']);
		const sourceConfidence = rawSourceConfidence ? parseEntryConfidence(rawSourceConfidence) : undefined;
		const fallbackStageTitle = stage ? (/^\d+$/.test(stage) ? `Reveal ${stage}` : stage) : undefined;
		const twistRaw = fmString(fm, ['twist'])?.toLowerCase();
		const seedReqRaw = fmString(fm, ['seed_required'])?.toLowerCase();

		return {
			filePath: file.path,
			id: file.basename,
			title: fmString(fm, ['title']) ?? readerQuestion ?? fallbackStageTitle ?? file.basename,
			truth: fmString(fm, ['truth']) ?? '',
			knownBy: knownByRaw.map(extractAlias).filter(Boolean),
			revealTarget: revealRaw ? extractAlias(revealRaw) : undefined,
			twist: twistRaw === 'true',
			seedRequired: seedReqRaw !== 'false',
			status: fmString(fm, ['status', 'Status']),
			stage,
			readerQuestion,
			how,
			beatRef,
			dimensionNotes,
			sourceConfidence,
		};
	}

	private parseCharacter(file: TFile, fm: Record<string, unknown>): Character {
		const arcRoles: Record<string, string> = {};
		for (const [key, val] of Object.entries(fm)) {
			const lower = key.toLowerCase();
			if (lower.startsWith('arc_role_')) {
				const text = toAttributeText(val);
				if (text) arcRoles[key] = text;
			}
		}
		const rawStatus = fmString(fm, ['source_confidence', 'Status', 'status']);
		return {
			filePath: file.path,
			id: fmString(fm, ['id']) ?? this.toId(file.basename),
			name: fmString(fm, ['name', 'Name', 'title', 'Title']) ?? file.basename,
			approvedFacts: fmString(fm, ['approved_facts']),
			openQuestions: fmString(fm, ['open_questions']),
			sourceConfidence: rawStatus ? parseEntryConfidence(rawStatus) : undefined,
			arcRoles,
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

	/**
	 * Converts basename to id: lowercase, hyphens instead of spaces/underscores.
	 */
	private toId(basename: string): string {
		return basename
			.toLowerCase()
			.replace(/\s+/g, '-')
			.replace(/_/g, '-')
			.replace(/[^a-z0-9-]/g, '');
	}
}

// ---------------------------------------------------------------------------
// Exported helpers: key, subcolumn slugs and cell values
// ---------------------------------------------------------------------------

/** Returns normalized subcolumn definitions (slug + label) for a column. */
export function columnSubcolumns(col: Arc | Subplot | Mechanic): SubcolumnDef[] {
	if (col.subcolumns && col.subcolumns.length > 0) return col.subcolumns;
	if (!col.subcolumnNames || col.subcolumnNames.length === 0) return [];
	return parseSubcolumnList(col.subcolumnNames, col.hiddenSubcolumns).subcolumns;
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
	const hiddenLabels = new Set(col.hiddenSubcolumns ?? []);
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
	beats: readonly Beat[],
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

/** Returns cell value from a beat or an empty list. */
export function cellValue(
	beat: Beat,
	columnId: string,
	sub: string | null,
	columnType?: string,
): string[] {
	if (!beat?.cells) return [];

	// Strict canonical match (body sections with slug)
	if (columnType === 'arc' || columnType === 'subplot' || columnType === 'mechanic') {
		const canonical = cellKey(columnId, sub, columnType);
		if (beat.cells[canonical] && beat.cells[canonical].length > 0) {
			return beat.cells[canonical];
		}
		if (beat.bodySectionIds?.includes(canonical)) {
			return [];
		}
	}

	if (columnType) {
		const exact = cellKey(columnId, sub, columnType);
		if (beat.cells[exact] && beat.cells[exact].length > 0) {
			return beat.cells[exact];
		}
	}

	return [];
}
