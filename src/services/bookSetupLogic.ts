/**
 * Czysta logika kreatora książki. Bez importów `obsidian` — dzięki temu moduł
 * można testować w Node (`npm test`) i używać z dowolnej warstwy UI.
 */
import {
	BOOK_ROLES,
	ROLE_DEFS,
	createEmptyBookConfig,
	type BookFileConfig,
	type BookRole,
	type FieldAnalysis,
	type FieldFix,
	type FileEntry,
	type FileRepair,
	type FileStatus,
	type FolderInfo,
	type RepairPlan,
	type RoleAssignment,
	type RoleSuggestion,
	type ScanEntry,
	type ScanResult,
} from '../models/BookConfig';
import type { BeatDefinition, StoryBeatsSettings } from '../models/StoryBeats';
import type { StructureProfile } from '../models/StructureProfile';
import { fieldMappingsToFrontmatter, parseFieldMappings } from './plotGridMappingLogic';

const BOOK_CLASS_ALIASES = ['book', 'project', 'książka', 'ksiazka'];

/** Aliasy kluczy frontmattera — pozwalają rozpoznać pola anche w wariantach EN/PL. */
const KEY_ALIASES: Record<string, string[]> = {
	Order: ['order', 'lp', 'kolejnosc', 'kolejność', 'porzadek'],
	'Beat Model': ['beat model', 'beatmodel', 'beat_model', 'model beatow'],
	Title: ['title', 'tytul', 'tytuł', 'nazwa', 'name'],
	Tytul: ['tytul', 'tytuł', 'title', 'nazwa', 'name'],
	Chapter: ['chapter', 'rozdzial', 'rozdział'],
	Act: ['act', 'akt'],
	Beat: ['beat', 'watek', 'wątek'],
	Status: ['status', 'stan'],
	Nazwa: ['nazwa', 'name', 'id', 'tytul', 'title'],
	Owner: ['owner', 'wlasciciel', 'właściciel'],
	Kolor: ['kolor', 'color', 'colour'],
	ColumnOrder: ['columnorder', 'column_order', 'column order', 'kolumna'],
	Stan: ['stan', 'status', 'state'],
	Prawda: ['prawda', 'truth'],
	KtoWie: ['kto wie', 'ktobie', 'knowers', 'wiedzacy'],
	TargetBeat: ['targetbeat', 'target beat', 'cel'],
	StoryTension: ['storytension', 'story tension', 'napięcie', 'napiecie', 'tension'],
	StoryPacing: ['storypacing', 'story pacing', 'tempo', 'pacing'],
	Range: ['range', 'zakres'],
	id: ['id', 'nazwa', 'name'],
	name: ['name', 'nazwa', 'tytul'],
	column_order: ['column_order', 'columnorder', 'column order', 'kolumna'],
};

const DEFAULT_VALUES: Record<string, unknown> = {
	Order: 1,
	Act: 1,
	Chapter: 1,
	ColumnOrder: 1,
	column_order: 1,
	Kolor: '#6366f1',
	Owner: '',
	Stan: 'zatw',
	Status: 'Planowane',
	KtoWie: [],
	Nazwa: '',
	Tytul: '',
	Title: '',
	'Beat Model': '',
	Prawda: '',
	TargetBeat: '',
	Id: '',
	Pytanie: '',
};

const BOOK_CONFIG_KEYS = new Set([
	'Class',
	'class',
	'schema_version',
	'beats_system',
	'title',
	'icon',
	'color',
	'beat_model_name',
	'custom_beats',
	'field_aliases',
	'custom_areas',
	'custom_area_folders',
	'custom_area_names',
	'custom_area_colors',
	'active',
	'plotgrid_hidden_columns',
	'plotgrid_hidden_secrets',
	'plotgrid_field_map',
	'structure_profile',
	'story_beats',
	...BOOK_ROLES.map(role => `folder_${role}`),
]);

// ── Ścieżki i tekst ────────────────────────────────────────────────────────

/** Ścieżki z wielu źródeł (UI/frontmatter) zawsze sprowadzamy do `/`. */
export function normPath(path: string): string {
	return path
		.replace(/\\/g, '/')
		.replace(/\/+/g, '/')
		.replace(/^\.\//, '')
		.replace(/\/+$/, '')
		.trim();
}

export function normalizeText(value: string): string {
	return value
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.trim();
}

export function pathBasename(path: string): string {
	const parts = normPath(path).split('/');
	return parts[parts.length - 1] ?? '';
}

export function pathDirname(path: string): string {
	const parts = normPath(path).split('/');
	parts.pop();
	return parts.join('/');
}

/** `true`, gdy `path` leży w `folder` (lub jest samym folderem). */
export function pathIsInside(path: string, folder: string): boolean {
	const p = normalizeText(normPath(path));
	const f = normalizeText(normPath(folder));
	if (!f || f === '/') return true;
	return p === f || p.startsWith(`${f}/`);
}

/** Najwęższy wspólny przodek ścieżek — używany do wyznaczenia roota książki. */
export function commonParentFolder(paths: string[], fallback = ''): string {
	const normalized = paths.map(normPath).filter(Boolean);
	if (normalized.length === 0) return normPath(fallback);
	if (normalized.length === 1) return normalized[0]!;

	const segments = normalized.map(p => p.split('/'));
	const first = segments[0]!;
	const common: string[] = [];
	for (let i = 0; i < first.length; i++) {
		const candidate = first[i]!;
		if (segments.every(parts => parts[i] === candidate)) {
			common.push(candidate);
		} else {
			break;
		}
	}
	return common.join('/') || normPath(fallback);
}

/** Normalizacja nazwy książki do nazwy pliku/folderu. */
export function safeFileName(name: string, fallback = 'Book'): string {
	const cleaned = name.replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim();
	return cleaned || fallback;
}

// ── Prosty parser frontmattera ─────────────────────────────────────────────

interface ParsedMarkdown {
	frontmatter: Record<string, unknown>;
	body: string;
}

function parseScalar(raw: string): unknown {
	const value = raw.trim();
	if (!value) return '';
	if (value.startsWith('"') && value.endsWith('"')) {
		return value.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
	}
	if (value.startsWith("'") && value.endsWith("'")) {
		return value.slice(1, -1).replace(/''/g, "'");
	}
	if (value === 'true') return true;
	if (value === 'false') return false;
	if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
	if (value.startsWith('[') && value.endsWith(']')) {
		return value
			.slice(1, -1)
			.split(',')
			.map(item => parseScalar(item))
			.filter(item => item !== '');
	}
	return value;
}

/** Parsuje pierwszy blok `---` i zwraca frontmatter + resztę pliku. */
export function parseFrontmatterBlock(content: string): ParsedMarkdown | null {
	const text = content.replace(/^\uFEFF/, '');
	const lines = text.split(/\r?\n/);
	if ((lines[0] ?? '').trim() !== '---') return null;

	let end = -1;
	for (let i = 1; i < lines.length; i++) {
		if ((lines[i] ?? '').trim() === '---' || (lines[i] ?? '').trim() === '...') {
			end = i;
			break;
		}
	}
	if (end === -1) return null;

	const frontmatter: Record<string, unknown> = {};
	let listKey: string | null = null;

	for (let i = 1; i < end; i++) {
		const line = lines[i] ?? '';
		if (!line.trim() || line.trim().startsWith('#')) continue;

		const listMatch = /^\s*-\s+(.*)$/.exec(line);
		if (listMatch && listKey) {
			const current = frontmatter[listKey];
			const arr = Array.isArray(current) ? current : [];
			arr.push(parseScalar(listMatch[1] ?? ''));
			frontmatter[listKey] = arr;
			continue;
		}

		const match = /^([^:]+):\s*(.*)$/.exec(line);
		if (!match) continue;
		const key = (match[1] ?? '').trim();
		const raw = (match[2] ?? '').trim();
		if (!key) continue;

		if (!raw) {
			frontmatter[key] = [];
			listKey = key;
		} else {
			frontmatter[key] = parseScalar(raw);
			listKey = null;
		}
	}

	return { frontmatter, body: lines.slice(end + 1).join('\n') };
}

function serializeScalar(value: unknown, key: string): string {
	if (Array.isArray(value)) {
		if (value.length === 0) return `${key}: []`;
		return [`${key}:`, ...value.map(item => `  - ${formatScalar(item)}`)].join('\n');
	}
	if (value && typeof value === 'object') {
		return `${key}: ${JSON.stringify(value)}`;
	}
	return `${key}: ${formatScalar(value)}`;
}

function formatScalar(value: unknown): string {
	if (typeof value === 'string') {
		if (!value || /[:#\[\]{}"']/.test(value) || /^\s|\s$/.test(value)) {
			return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
		}
		return value;
	}
	if (value === null || value === undefined) return '""';
	return String(value);
}

export function serializeFrontmatter(fm: Record<string, unknown>): string {
	return Object.entries(fm)
		.map(([key, value]) => serializeFrontmatterEntry(key, value))
		.join('\n');
}

/** Serializuje jedno pole frontmattera — używane też do linii podglądu zmian. */
export function serializeFrontmatterEntry(key: string, value: unknown): string {
	return serializeScalar(value, key);
}

export type FrontmatterDiffLineKind = 'removed' | 'added' | 'used' | 'unused';

export interface FrontmatterDiffLine {
	kind: FrontmatterDiffLineKind;
	text: string;
}

/**
 * Jednolity podgląd frontmattera: usunięcia, dodania, pola poprawnie
 * zmapowane (żółte) oraz pola, które nie będą używane (szare).
 */
export function buildFrontmatterDiff(
	current: Record<string, unknown>,
	next: Record<string, unknown>,
	usedKeys: Set<string>,
): FrontmatterDiffLine[] {
	const lines: FrontmatterDiffLine[] = [];

	for (const key of Object.keys(current)) {
		const before = serializeFrontmatterEntry(key, current[key]);
		const hasAfter = Object.prototype.hasOwnProperty.call(next, key);
		const after = hasAfter ? serializeFrontmatterEntry(key, next[key]) : null;
		if (!hasAfter) {
			for (const line of before.split('\n')) lines.push({ kind: 'removed', text: `- ${line}` });
		} else if (after !== before) {
			for (const line of before.split('\n')) lines.push({ kind: 'removed', text: `- ${line}` });
			for (const line of after!.split('\n')) lines.push({ kind: 'added', text: `+ ${line}` });
		} else {
			const isUsed = usedKeys.has(key) || normalizeText(key) === 'class';
			for (const line of before.split('\n')) lines.push({ kind: isUsed ? 'used' : 'unused', text: `  ${line}` });
		}
	}

	for (const key of Object.keys(next)) {
		if (Object.prototype.hasOwnProperty.call(current, key)) continue;
		for (const line of serializeFrontmatterEntry(key, next[key]).split('\n')) {
			lines.push({ kind: 'added', text: `+ ${line}` });
		}
	}

	return lines;
}

// ── Plik książki ───────────────────────────────────────────────────────────

export function isBookClass(value: unknown): boolean {
	if (typeof value !== 'string') return false;
	return BOOK_CLASS_ALIASES.includes(normalizeText(value));
}

/** Parsuje frontmatter książki — wariant synchroniczny do użycia z cache Obsidian. */
export function parseBookConfigFromFrontmatter(fm: Record<string, unknown>): BookFileConfig | null {
	if (!isBookClass(fm['Class'] ?? fm['class'])) return null;

	const config = createEmptyBookConfig();
	const version = Number(fm['schema_version']);
	config.schema_version = Number.isFinite(version) && version > 0 ? version : 1;
	config.beats_system = String(fm['beats_system'] ?? 'custom');
	for (const [key, field] of [
		['title', 'title'],
		['icon', 'icon'],
		['color', 'color'],
		['beat_model_name', 'beatModelName'],
	] as const) {
		const value = fm[key];
		if (typeof value === 'string' && value.trim()) config[field] = value.trim();
	}
	if (typeof fm['custom_beats'] === 'string') {
		try {
			const parsed = JSON.parse(fm['custom_beats']);
			if (Array.isArray(parsed)) config.customBeats = parsed as BookFileConfig['customBeats'];
		} catch {
			// Uszkodzone dane widoku nie blokują odczytu książki.
		}
	}

	config.active = fm['active'] === true || fm['active'] === 'true';
	config.hiddenColumns = Array.isArray(fm['plotgrid_hidden_columns'])
		? (fm['plotgrid_hidden_columns'] as unknown[]).map(String)
		: [];
	config.hiddenSecrets = fm['plotgrid_hidden_secrets'] === true
		|| fm['plotgrid_hidden_secrets'] === 'true';
	const rawMappings = fm['plotgrid_field_map'];
	if (typeof rawMappings === 'string' && rawMappings.trim()) {
		try {
			config.fieldMappings = parseFieldMappings(JSON.parse(rawMappings));
		} catch {
			config.fieldMappings = [];
		}
	} else {
		// Obsidian (metadataCache) czyta też ręcznie zapisaną listę mapowań.
		config.fieldMappings = parseFieldMappings(rawMappings);
	}

	if (typeof fm['structure_profile'] === 'string') {
		try {
			const parsed = JSON.parse(fm['structure_profile']) as StructureProfile;
			if (parsed && typeof parsed.id === 'string' && Array.isArray(parsed.beats)) {
				config.structureProfile = parsed;
			}
		} catch {
			// Uszkodzony profil nie blokuje odczytu książki.
		}
	}
	if (typeof fm['story_beats'] === 'string') {
		try {
			const parsed = JSON.parse(fm['story_beats']) as StoryBeatsSettings;
			if (parsed && Array.isArray(parsed.loadedTabs)) {
				config.storyBeats = parsed;
			}
		} catch {
			// Uszkodzone systemy beatów nie blokują odczytu książki.
		}
	}

	for (const role of BOOK_ROLES) {
		const value = fm[`folder_${role}`];
		config.folders[role] = typeof value === 'string' && value.trim() ? normPath(value) : null;
	}

	config.fieldAliases = Array.isArray(fm['field_aliases'])
		? (fm['field_aliases'] as unknown[]).map(item => String(item))
		: [];
	config.customAreas = Array.isArray(fm['custom_areas'])
		? (fm['custom_areas'] as unknown[]).map(item => String(item))
		: [];

	for (const [key, value] of Object.entries(fm)) {
		if (key.startsWith('field_map_')) {
			const field = key.slice('field_map_'.length);
			if (field && typeof value === 'string' && value.trim()) {
				config.systemFieldMap[field] = value.trim();
			}
		} else if (key.startsWith('custom_area_folders_')) {
			config.customAreaFolders[key.slice('custom_area_folders_'.length)] = String(value);
		} else if (key.startsWith('custom_area_names_')) {
			config.customAreaNames[key.slice('custom_area_names_'.length)] = String(value);
		} else if (key.startsWith('custom_area_colors_')) {
			config.customAreaColors[key.slice('custom_area_colors_'.length)] = String(value);
		}
	}

	return config;
}

/** Parsuje plik książki. Zwraca `null`, gdy plik nie jest książką. */
export function parseBookFile(content: string): BookFileConfig | null {
	const parsed = parseFrontmatterBlock(content);
	if (!parsed) return null;
	return parseBookConfigFromFrontmatter(parsed.frontmatter);
}

/** Konfiguracja książki jako płaski frontmatter (zgodny ze specyfikacją). */
export function bookConfigToFrontmatter(config: BookFileConfig): Record<string, unknown> {
	const fm: Record<string, unknown> = {
		Class: 'Book',
		schema_version: config.schema_version || 1,
		beats_system: config.beats_system || 'custom',
	};

	for (const role of BOOK_ROLES) {
		const folder = config.folders[role];
		if (folder) fm[`folder_${role}`] = normPath(folder);
	}
	for (const [key, value] of [
		['title', config.title],
		['icon', config.icon],
		['color', config.color],
		['beat_model_name', config.beatModelName],
	] as const) {
		if (value) fm[key] = value;
	}
	if (config.customBeats && config.customBeats.length > 0) {
		fm['custom_beats'] = JSON.stringify(config.customBeats);
	}
	if (config.fieldAliases.length > 0) fm['field_aliases'] = config.fieldAliases;
	if (config.customAreas.length > 0) fm['custom_areas'] = config.customAreas;
	if (config.active) fm['active'] = true;
	if (config.hiddenColumns && config.hiddenColumns.length > 0) {
		fm['plotgrid_hidden_columns'] = config.hiddenColumns;
	}
	if (config.hiddenSecrets) fm['plotgrid_hidden_secrets'] = true;
	if (config.fieldMappings && config.fieldMappings.length > 0) {
		// Własny parser frontmattera książki obsługuje tylko płaskie wartości —
		// zapisujemy mapowania jako JSON w jednym polu (jak custom_beats).
		fm['plotgrid_field_map'] = JSON.stringify(fieldMappingsToFrontmatter(config.fieldMappings));
	}
	if (config.structureProfile) fm['structure_profile'] = JSON.stringify(config.structureProfile);
	if (config.storyBeats && config.storyBeats.loadedTabs.length > 0) {
		fm['story_beats'] = JSON.stringify(config.storyBeats);
	}

	for (const [field, key] of Object.entries(config.systemFieldMap)) {
		if (field && key) fm[`field_map_${field}`] = key;
	}
	for (const [area, folder] of Object.entries(config.customAreaFolders)) {
		if (area && folder) fm[`custom_area_folders_${area}`] = folder;
	}
	for (const [area, name] of Object.entries(config.customAreaNames)) {
		if (area && name) fm[`custom_area_names_${area}`] = name;
	}
	for (const [area, color] of Object.entries(config.customAreaColors)) {
		if (area && color) fm[`custom_area_colors_${area}`] = color;
	}

	return fm;
}

export function generateBookFileContent(config: BookFileConfig, name: string, existingBody?: string): string {
	const fm = bookConfigToFrontmatter(config);
	const body = existingBody ?? `# ${name}\n`;
	return `---\n${serializeFrontmatter(fm)}\n---\n\n${body.replace(/^\n+/, '')}`;
}

/**
 * Buduje konfigurację z danych formularza. Gdy podano `base` (edycja istniejącej
 * książki), zachowywane są wszystkie pola, których formularz nie edytuje —
 * `custom_beats`, `customArea*`, `field_aliases`, dane widoku i `schema_version`.
 * Tylko foldery ról, mapowanie pól i system beatów pochodzą z formularza.
 */
export function configFromDraftData(
	base: BookFileConfig | null | undefined,
	assignments: RoleAssignment[],
	templateId: string,
	systemFieldMap: Record<string, string>,
	extras?: { customBeats?: BeatDefinition[]; beatModelName?: string },
): BookFileConfig {
	const config: BookFileConfig = {
		...(base ?? createEmptyBookConfig()),
		folders: { ...(base?.folders ?? {}) },
		systemFieldMap: { ...systemFieldMap },
		beats_system: templateId,
	};
	for (const assignment of assignments) {
		config.folders[assignment.role] = assignment.folderPath ? normPath(assignment.folderPath) : null;
	}
	if (extras) {
		if (extras.beatModelName !== undefined) {
			config.beatModelName = extras.beatModelName.trim() || undefined;
		}
		if (extras.customBeats !== undefined) {
			config.customBeats = extras.customBeats.length > 0 ? extras.customBeats : undefined;
		}
	}
	return config;
}

/** Nadpisuje klucze konfiguracji w istniejącym pliku, zachowując notatkę i obce klucze. */
export function updateBookFileContent(content: string, config: BookFileConfig): string {
	const parsed = parseFrontmatterBlock(content);
	if (!parsed) return generateBookFileContent(config, 'Book', content);

	const kept: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(parsed.frontmatter)) {
		const isConfigKey =
			BOOK_CONFIG_KEYS.has(key) ||
			key.startsWith('field_map_') ||
			key.startsWith('custom_area_folders_') ||
			key.startsWith('custom_area_names_') ||
			key.startsWith('custom_area_colors_');
		if (!isConfigKey) kept[key] = value;
	}

	const merged = { ...kept, ...bookConfigToFrontmatter(config) };
	return `---\n${serializeFrontmatter(merged)}\n---\n${parsed.body}`;
}

// ── Wnioskowanie ról ───────────────────────────────────────────────────────

export function inferRoleFromFolderName(name: string): BookRole | null {
	const normalized = normalizeText(name);
	if (!normalized) return null;

	const hints: { role: BookRole; hint: string }[] = [];
	for (const role of BOOK_ROLES) {
		for (const hint of ROLE_DEFS[role].folderHints) {
			hints.push({ role, hint: normalizeText(hint) });
		}
	}
	hints.sort((a, b) => b.hint.length - a.hint.length);

	const match = hints.find(candidate => normalized === candidate.hint || normalized.includes(candidate.hint));
	return match?.role ?? null;
}

export function inferRoleFromClass(value: unknown, frontmatter?: Record<string, unknown>): BookRole | null {
	if (typeof value !== 'string') return null;
	const cls = normalizeText(value);

	for (const role of BOOK_ROLES) {
		if (cls === normalizeText(ROLE_DEFS[role].className)) return role;
	}

	// FeatherFlame używa też `Class: Thread` z podtypem.
	if (cls === 'thread' || cls === 'watek' || cls === 'wątek') {
		const subtype = frontmatter?.['podtyp'] ?? frontmatter?.['subtype'] ?? frontmatter?.['subType'] ?? frontmatter?.['typ'] ?? frontmatter?.['type'];
		if (typeof subtype === 'string') {
			const sub = normalizeText(subtype);
			for (const role of BOOK_ROLES) {
				if (sub === normalizeText(ROLE_DEFS[role].className)) return role;
			}
		}
	}
	return null;
}

/** Wybiera po jednym najlepszym folderze na rolę — po nazwie i po plikach. */
export function inferRoleAssignments(folders: FolderInfo[]): RoleSuggestion[] {
	return BOOK_ROLES.map(role => {
		const candidates = folders
			.map(folder => {
				const byName = inferRoleFromFolderName(folder.name) === role;
				const byClass = folder.files.reduce(
					(count, file) => count + (inferRoleFromClass(file.frontmatter['Class'] ?? file.frontmatter['class'], file.frontmatter) === role ? 1 : 0),
					0,
				);
				return { folder, byName, byClass };
			})
			.filter(candidate => candidate.byName || candidate.byClass > 0)
			.sort((a, b) => {
				if (a.byName !== b.byName) return a.byName ? -1 : 1;
				if (a.byClass !== b.byClass) return b.byClass - a.byClass;
				const lengthDiff = a.folder.path.length - b.folder.path.length;
				if (lengthDiff !== 0) return lengthDiff;
				return a.folder.path.localeCompare(b.folder.path);
			});

		const best = candidates[0];
		return {
			role,
			folderPath: best ? normPath(best.folder.path) : null,
			fileCount: best?.byClass ?? 0,
			reason: best ? (best.byName ? 'name' : 'class') : null,
		};
	});
}

/**
 * Łączy automatyczne wnioskowanie z ręcznymi wyborami. Puste pola są uzupełniane.
 * `overwriteByName` (używane przez przycisk „Skanuj folder") każe dopasowaniom po
 * nazwie folderu nadpisać istniejące przypisania. Świadomie wyczyszczone role
 * (`manuallyCleared`) pozostają nienaruszone.
 */
export function mergeAssignments(
	current: RoleAssignment[],
	suggestions: RoleSuggestion[],
	manuallyCleared: BookRole[] = [],
	overwriteByName = false,
): RoleAssignment[] {
	return current.map(assignment => {
		if (manuallyCleared.includes(assignment.role)) return assignment;
		const suggestion = suggestions.find(item => item.role === assignment.role);
		if (overwriteByName && suggestion?.reason === 'name' && suggestion.folderPath) {
			return { role: assignment.role, folderPath: suggestion.folderPath, auto: true };
		}
		if (assignment.folderPath) return assignment;
		return {
			role: assignment.role,
			folderPath: suggestion?.folderPath ?? null,
			auto: !!suggestion?.folderPath,
		};
	});
}

// ── Skan i analiza frontmattera ────────────────────────────────────────────

function frontmatterKeys(fm: Record<string, unknown>): string[] {
	return Object.keys(fm).filter(key => normalizeText(key) !== 'position');
}

/** Sprawdza klucz (z aliasami) na liście kluczy frontmattera. */
export function hasFieldKey(keys: string[], canonical: string): boolean {
	const aliases = [canonical, ...(KEY_ALIASES[canonical] ?? [])].map(normalizeText);
	return keys.some(key => aliases.includes(normalizeText(key)));
}

function hasKey(fm: Record<string, unknown>, canonical: string): boolean {
	return hasFieldKey(frontmatterKeys(fm), canonical);
}

function findKeyValue(fm: Record<string, unknown>, canonical: string): string | null {
	const aliases = [canonical, ...(KEY_ALIASES[canonical] ?? [])].map(normalizeText);
	for (const [key, value] of Object.entries(fm)) {
		if (normalizeText(key) === 'position') continue;
		if (aliases.includes(normalizeText(key)) && value !== null && value !== undefined && value !== '') {
			return String(value);
		}
	}
	return null;
}

export function classifyFile(file: FileEntry, role: BookRole): ScanEntry {
	const def = ROLE_DEFS[role];
	const availableKeys = frontmatterKeys(file.frontmatter);
	const rawClass = file.frontmatter['Class'] ?? file.frontmatter['class'];
	const detectedRole = inferRoleFromClass(rawClass, file.frontmatter);
	const className = typeof rawClass === 'string' && rawClass.trim() ? rawClass.trim() : null;
	const issues: string[] = [];
	const missingKeys: string[] = [];

	let status: FileStatus;

	if (!className) {
		issues.push('Brak pola Class');
		status = 'needs-update';
	} else if (detectedRole !== role) {
		issues.push(`Class: ${className} nie pasuje do roli ${def.label}`);
		status = 'decision';
	} else {
		for (const key of def.requiredKeys) {
			if (!hasKey(file.frontmatter, key)) {
				missingKeys.push(key);
			}
		}
		status = missingKeys.length > 0 ? 'needs-update' : 'ready';
	}

	return {
		path: file.path,
		role,
		status,
		className,
		missingKeys,
		availableKeys,
		issues,
	};
}

const EMPTY_ROLE_SCAN: Record<BookRole, ScanEntry[]> = {
	beats: [],
	scenes: [],
	arcs: [],
	subplots: [],
	mechanics: [],
	secrets: [],
	decisions: [],
	characters: [],
};

export function scanBook(filesByRole: Record<BookRole, FileEntry[]>): ScanResult {
	const byRole = { ...EMPTY_ROLE_SCAN };
	const entries: ScanEntry[] = [];

	for (const role of BOOK_ROLES) {
		const scanned = (filesByRole[role] ?? []).map(file => classifyFile(file, role));
		byRole[role] = scanned;
		entries.push(...scanned);
	}

	const priority: Record<FileStatus, number> = { decision: 0, 'needs-update': 1, ready: 2 };
	entries.sort((a, b) => priority[a.status] - priority[b.status] || a.path.localeCompare(b.path));
	return { byRole, entries };
}

/** Mapuje pola systemowe roli na klucze obecne w plikach (dokładna nazwa → mapa → alias). */
export function analyzeSystemFields(
	frontmatterList: Record<string, unknown>[],
	existingMap: Record<string, string>,
	role: BookRole,
): FieldAnalysis[] {
	const available = new Set<string>();
	for (const fm of frontmatterList) {
		for (const key of frontmatterKeys(fm)) available.add(key);
	}
	const availableKeys = Array.from(available).sort((a, b) => a.localeCompare(b));

	return ROLE_DEFS[role].systemFields.map(field => {
		const exact = availableKeys.find(key => normalizeText(key) === normalizeText(field));
		if (exact) return { field, detectedKey: exact, availableKeys };

		const saved = existingMap[field];
		if (saved && availableKeys.some(key => normalizeText(key) === normalizeText(saved))) {
			return { field, detectedKey: saved, availableKeys };
		}

		const aliases = [field, ...(KEY_ALIASES[field] ?? [])].map(normalizeText);
		const byAlias = availableKeys.find(key => aliases.includes(normalizeText(key)));
		return { field, detectedKey: byAlias ?? null, availableKeys };
	});
}

export function buildSystemFieldMap(analysis: FieldAnalysis[], previous: Record<string, string>): Record<string, string> {
	const map: Record<string, string> = {};
	for (const item of analysis) {
		if (item.detectedKey) {
			map[item.field] = item.detectedKey;
		} else if (previous[item.field]) {
			map[item.field] = previous[item.field]!;
		}
	}
	return map;
}

/** Klucz decyzji draftu dla pola systemowego w danej roli. */
export function fieldDecisionKey(role: BookRole, field: string): string {
	return `${role}:${field}`;
}

/**
 * Plan dodania pól systemowych oznaczonych jako „utwórz" do plików danych ról.
 * Klucz atrybutu pochodzi z mapowania książki (domyślnie nazwa pola systemowego).
 * Pomijamy pliki wymagające decyzji (inna klasa) oraz pliki, które już mają
 * klucz — także pod aliasem.
 */
export function buildFieldCreationPlan(
	scan: ScanResult,
	decisions: Record<string, 'create' | 'ignore'>,
	systemFieldMap: Record<string, string>,
	options: { modelName?: string } = {},
): RepairPlan[] {
	const plans: RepairPlan[] = [];

	for (const role of BOOK_ROLES) {
		const fields = ROLE_DEFS[role].systemFields.filter(
			field => decisions[fieldDecisionKey(role, field)] === 'create',
		);
		if (fields.length === 0) continue;

		const files: FileRepair[] = [];
		for (const entry of scan.byRole[role] ?? []) {
			if (entry.status === 'decision') continue;
			const added = new Set<string>();
			const fixes: FieldFix[] = [];
			const diff: string[] = [];
			for (const field of fields) {
				const key = systemFieldMap[field] || field;
				const normalized = normalizeText(key);
				if (added.has(normalized) || hasFieldKey(entry.availableKeys, key)) continue;
				added.add(normalized);
				const value = defaultValueFor(key, options);
				fixes.push({ kind: 'add-field', key, value });
				diff.push(`+ ${key}: ${Array.isArray(value) ? '[]' : String(value ?? '')}`);
			}
			if (fixes.length > 0) files.push({ path: entry.path, role, fixes, diff });
		}
		if (files.length > 0) plans.push({ role, files });
	}

	return plans;
}

/** Oblicza wygląd frontmattera po zastosowaniu poprawek — bez zapisu do pliku. */
export function previewFrontmatterAfterFixes(
	frontmatter: Record<string, unknown>,
	fixes: FieldFix[],
): Record<string, unknown> {
	const next: Record<string, unknown> = { ...frontmatter };
	for (const fix of fixes) {
		if (fix.kind === 'add-class' || fix.kind === 'add-field') {
			next[fix.key] = fix.value;
		} else if (fix.kind === 'rename-field' && fix.from && fix.to) {
			const original = Object.keys(next).find(key => key.toLowerCase() === fix.from!.toLowerCase());
			if (original) {
				next[fix.to] = next[original];
				delete next[original];
			}
		}
	}
	return next;
}

// ── Plan poprawek ──────────────────────────────────────────────────────────

function defaultValueFor(key: string, context?: { modelName?: string }): unknown {
	if (key === 'Beat Model' && context?.modelName) return context.modelName;
	if (Object.prototype.hasOwnProperty.call(DEFAULT_VALUES, key)) return DEFAULT_VALUES[key];
	return '';
}

/** Plan poprawek dla plików `needs-update` danej roli. `decision` pozostawiamy człowiekowi. */
export function buildRepairPlan(
	scan: ScanResult,
	role: BookRole,
	options: { modelName?: string } = {},
): RepairPlan {
	const files: FileRepair[] = [];

	for (const entry of scan.byRole[role] ?? []) {
		if (entry.status !== 'needs-update') continue;

		const fixes: FileRepair['fixes'] = [];
		const diff: string[] = [];

		if (!entry.className) {
			const className = ROLE_DEFS[role].className;
			fixes.push({ kind: 'add-class', key: 'Class', value: className });
			diff.push(`+ Class: ${className}`);
		}

		for (const key of entry.missingKeys) {
			const value = defaultValueFor(key, options);
			fixes.push({ kind: 'add-field', key, value });
			diff.push(`+ ${key}: ${Array.isArray(value) ? '[]' : String(value ?? '')}`);
		}

		if (fixes.length > 0) {
			files.push({ path: entry.path, role, fixes, diff });
		}
	}

	return { role, files };
}

/** Czy plik ma pole `Class` rozpoznawane jako książka — helper dla warstwy vaultu. */
export function frontmatterHasBookClass(fm: Record<string, unknown> | undefined): boolean {
	if (!fm) return false;
	return isBookClass(fm['Class'] ?? fm['class']);
}

/** Normalizuje identyfikator systemu beatów (stary `blank` mapuje na `custom`). */
export function normalizeBeatPresetId(id: string | null | undefined): string {
	const trimmed = (id ?? '').trim();
	if (!trimmed || trimmed === 'blank') return 'custom';
	return trimmed;
}

export function isCustomBeatPresetId(id: string | null | undefined): boolean {
	return normalizeBeatPresetId(id) === 'custom';
}

/**
 * Zwraca `true`, gdy wśród plików roli `beats` istnieją już pliki beatów
 * (oznaczonych `Class: Beat` lub zwykłych notatek w folderze beatów — bez plików innych klas).
 */
export function hasExistingBeatFiles(scan: ScanResult | null | undefined, previewBeatsCount = 0): boolean {
	if (previewBeatsCount > 0) return true;
	return (scan?.byRole.beats ?? []).some(entry => entry.status !== 'decision');
}

/** Wyciąga pierwszą niepustą wartość pola `Beat Model` z istniejących plików beatów. */
export function detectBeatModelNameFromFiles(files: FileEntry[]): string | undefined {
	for (const file of files) {
		const value = findKeyValue(file.frontmatter, 'Beat Model');
		if (value && value.trim()) return value.trim();
	}
	return undefined;
}

/** Wyciąga najstarszy/wartość pola z mapowania systemowego (używane przez podgląd beatów). */
export function readMappedValue(
	fm: Record<string, unknown>,
	field: string,
	systemFieldMap: Record<string, string>,
): unknown {
	const mappedKey = systemFieldMap[field];
	if (mappedKey && Object.prototype.hasOwnProperty.call(fm, mappedKey)) {
		return fm[mappedKey];
	}
	const direct = findKeyValue(fm, field);
	return direct ?? undefined;
}
