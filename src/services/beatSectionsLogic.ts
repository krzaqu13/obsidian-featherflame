/**
 * Czysta logika sekcji komórek w treści notatki beatu oraz slugów podkolumn.
 * Bez zależności od API Obsidiana — w pełni testowalna przez `node --test`.
 */
import type { BeatSectionIssue } from '../models/Beat';
import type { SubcolumnDef } from '../models/Arc';
import {
	DEFAULT_ENTRY_CONFIDENCE,
	ENTRY_STATUS_PREFIX,
	parseEntryStatusCode,
	type EntryConfidence,
} from '../models/EntryConfidence';

export type PlotGridSectionKind = 'arc' | 'subplot' | 'mechanic';

export interface SectionEntry {
	text: string;
	status: EntryConfidence;
}

export interface ParsedBeatSection {
	id: string;
	entries: SectionEntry[];
	startLine: number;
	endLine: number;
}

export interface ParsedBeatBody {
	sections: Record<string, SectionEntry[]>;
	sectionOrder: string[];
	sectionRanges: Record<string, { startLine: number; endLine: number }>;
	issues: BeatSectionIssue[];
}

export interface ExpectedBeatSection {
	sectionId: string;
	ownerLabel: string;
	subLabel?: string;
}

export interface ParsedSectionId {
	kind: PlotGridSectionKind;
	ownerId: string;
	subSlug: string | null;
}

const MARKER_LINE_RE = /^<!--\s*firefly:section:([^\s:]+):(start|end)\s*-->$/;
const BULLET_LINE_RE = /^[-*]\s+(.*)$/;
const BARE_BULLET_RE = /^[-*]\s*$/;
const KNOWN_PREFIX_RE = /^\((P|CZ|R|\?)\)(?:\s+(.*)|$)/;
const ATTEMPTED_PREFIX_RE = /^(?:\(([A-Z?!]{1,3})\)|\[([A-Za-z?! ]{1,3})\])(?:\s+|$)/;

/**
 * Zamienia polskie znaki (w tym `ł` -> `l`) na ASCII bez znaków diakrytycznych.
 */
export function foldPolishAscii(value: string): string {
	return value
		.replace(/ł/g, 'l')
		.replace(/Ł/g, 'L')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '');
}

/**
 * Normalizuje segment identyfikatora właściciela (bez `_`, małe litery ASCII).
 */
export function normalizeOwnerId(id: string): string {
	return foldPolishAscii(id)
		.toLowerCase()
		.replace(/[_\s]+/g, '-')
		.replace(/[^a-z0-9-]+/g, '-')
		.replace(/-+/g, '-')
		.replace(/^-|-$/g, '') || 'kolumna';
}

/**
 * Generuje slug podkolumny z nazwy wyświetlanej: bez diakrytyków,
 * małe litery, myślniki zamiast spacji i znaków specjalnych (nigdy `_`).
 */
export function toSubcolumnSlug(label: string): string {
	return foldPolishAscii(label)
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '') || 'podkolumna';
}

/**
 * Zwraca unikalny slug podkolumny względem istniejących slugów (kolizja → `-2`, `-3`, …).
 */
export function uniqueSubcolumnSlug(label: string, existingSlugs: Iterable<string>): string {
	const used = new Set(Array.from(existingSlugs, s => s.toLowerCase()));
	const base = toSubcolumnSlug(label);
	if (!used.has(base)) return base;
	let suffix = 2;
	while (used.has(`${base}-${suffix}`)) suffix++;
	return `${base}-${suffix}`;
}

/**
 * Normalizacja nazwy podkolumny do sprawdzania kolizji przy tworzeniu/zmianie nazwy.
 */
export function normalizeSubcolumnName(label: string): string {
	return foldPolishAscii(label)
		.toLowerCase()
		.replace(/\s+/g, ' ')
		.trim();
}

/**
 * Parsuje listę `podkolumny` (`"slug | Nazwa"` lub legacy `"Nazwa"`)
 * oraz `hidden_subcolumns` (slugi lub legacy nazwy).
 */
export function parsePodkolumnyList(
	rawPodkolumny: unknown,
	rawHidden?: unknown,
): { subcolumns: SubcolumnDef[]; hiddenSlugs: string[] } {
	const rawItems = Array.isArray(rawPodkolumny)
		? rawPodkolumny.map(v => String(v).trim()).filter(Boolean)
		: (typeof rawPodkolumny === 'string' && rawPodkolumny.trim() ? [rawPodkolumny.trim()] : []);

	const subcolumns: SubcolumnDef[] = [];
	const usedSlugs = new Set<string>();

	for (const item of rawItems) {
		const pipeIdx = item.indexOf('|');
		let slug: string;
		let label: string;
		if (pipeIdx >= 0) {
			const rawSlug = item.slice(0, pipeIdx).trim();
			label = item.slice(pipeIdx + 1).trim() || rawSlug;
			const cleanSlug = toSubcolumnSlug(rawSlug || label);
			slug = usedSlugs.has(cleanSlug) ? uniqueSubcolumnSlug(cleanSlug, usedSlugs) : cleanSlug;
		} else {
			label = item;
			slug = uniqueSubcolumnSlug(label, usedSlugs);
		}
		if (!label) continue;
		usedSlugs.add(slug);
		subcolumns.push({ slug, label });
	}

	const rawHiddenList = Array.isArray(rawHidden)
		? rawHidden.map(v => String(v).trim()).filter(Boolean)
		: (typeof rawHidden === 'string' && rawHidden.trim() ? [rawHidden.trim()] : []);

	const hiddenSlugs: string[] = [];
	for (const item of rawHiddenList) {
		const bySlug = subcolumns.find(s => s.slug === item);
		if (bySlug) {
			if (!hiddenSlugs.includes(bySlug.slug)) hiddenSlugs.push(bySlug.slug);
			continue;
		}
		const byLabel = subcolumns.find(s => s.label === item);
		if (byLabel) {
			if (!hiddenSlugs.includes(byLabel.slug)) hiddenSlugs.push(byLabel.slug);
			continue;
		}
		const norm = toSubcolumnSlug(item);
		if (norm && !hiddenSlugs.includes(norm)) hiddenSlugs.push(norm);
	}

	return { subcolumns, hiddenSlugs };
}

/** Formatuje definicję podkolumny do zapisu w YAML: `"slug | Nazwa"`. */
export function formatPodkolumnaEntry(sub: SubcolumnDef): string {
	return `${sub.slug} | ${sub.label}`;
}

/** Buduje kanoniczny identyfikator sekcji: `<rodzaj>_<idWłaściciela>[_<slugPodkolumny>]`. */
export function buildSectionId(
	kind: PlotGridSectionKind,
	ownerId: string,
	subSlug: string | null,
): string {
	const cleanOwner = normalizeOwnerId(ownerId);
	if (!subSlug) return `${kind}_${cleanOwner}`;
	const cleanSub = toSubcolumnSlug(subSlug);
	return `${kind}_${cleanOwner}_${cleanSub}`;
}

/** Parsuje identyfikator sekcji na rodzaj, id właściciela i opcjonalny slug podkolumny. */
export function parseSectionId(sectionId: string): ParsedSectionId | null {
	const parts = sectionId.split('_');
	if (parts.length < 2 || parts.length > 3) return null;
	const kind = parts[0];
	if (kind !== 'arc' && kind !== 'subplot' && kind !== 'mechanic') return null;
	const ownerId = parts[1] ?? '';
	if (!ownerId) return null;
	const subSlug = parts[2] ? parts[2] : null;
	return { kind, ownerId, subSlug };
}

/** Formatuje pojedynczy marker startu/końca sekcji. */
export function formatSectionMarker(sectionId: string, bound: 'start' | 'end'): string {
	return `<!-- firefly:section:${sectionId}:${bound} -->`;
}

/** Formatuje pojedynczy wpis listy z prefiksem statusu i wcięciem kolejnych linii. */
export function formatSectionEntry(text: string, status: EntryConfidence): string {
	const prefix = ENTRY_STATUS_PREFIX[status] ?? ENTRY_STATUS_PREFIX[DEFAULT_ENTRY_CONFIDENCE];
	const lines = text.replace(/\r\n/g, '\n').split('\n');
	const first = `- ${prefix} ${lines[0] ?? ''}`.trimEnd();
	if (lines.length === 1) return first;
	const rest = lines.slice(1).map(line => (line.length > 0 ? `  ${line}` : ''));
	return [first, ...rest].join('\n');
}

/** Dzieli plik Markdown na blok frontmattera (z separatorami) i treść notatki. */
export function splitFrontmatter(content: string): {
	frontmatterBlock: string;
	body: string;
	eol: string;
} {
	const eol = content.includes('\r\n') ? '\r\n' : '\n';
	const match = content.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/);
	if (!match) {
		return { frontmatterBlock: '', body: content, eol };
	}
	const frontmatterBlock = match[0];
	const body = content.slice(frontmatterBlock.length);
	return { frontmatterBlock, body, eol };
}

/**
 * Parsuje treść notatki beatu pod kątem sekcji `<!-- firefly:section:<id>:start/end -->`.
 * Parser opiera się wyłącznie na markerach, ignoruje nagłówki oraz tekst poza sekcjami.
 */
export function parseBeatSections(content: string): ParsedBeatBody {
	const { frontmatterBlock, body } = splitFrontmatter(content);
	const fmLineOffset = frontmatterBlock ? frontmatterBlock.split(/\r?\n/).length - 1 : 0;
	const lines = body.split(/\r?\n/);

	const sections: Record<string, SectionEntry[]> = {};
	const sectionOrder: string[] = [];
	const sectionRanges: Record<string, { startLine: number; endLine: number }> = {};
	const issues: BeatSectionIssue[] = [];

	let openSection: { id: string; startIdx: number } | null = null;

	for (let i = 0; i < lines.length; i++) {
		const trimmed = (lines[i] ?? '').trim();
		const marker = trimmed.match(MARKER_LINE_RE);
		if (!marker) continue;

		const id = marker[1]!;
		const bound = marker[2] as 'start' | 'end';
		const lineNumber = fmLineOffset + i + 1;

		if (bound === 'start') {
			if (openSection) {
				issues.push({
					kind: 'unclosed-start',
					sectionId: openSection.id,
					line: fmLineOffset + openSection.startIdx + 1,
					detail: `Sekcja „${openSection.id}" ma marker start bez dopasowanego end.`,
				});
			}
			openSection = { id, startIdx: i };
			continue;
		}

		// bound === 'end'
		if (!openSection) {
			issues.push({
				kind: 'orphan-end',
				sectionId: id,
				line: lineNumber,
				detail: `Znaleziono marker end dla „${id}" bez wcześniejszego start.`,
			});
			continue;
		}

		if (openSection.id !== id) {
			issues.push({
				kind: 'unclosed-start',
				sectionId: openSection.id,
				line: fmLineOffset + openSection.startIdx + 1,
				detail: `Sekcja „${openSection.id}" nie została zamknięta przed end dla „${id}".`,
			});
			issues.push({
				kind: 'orphan-end',
				sectionId: id,
				line: lineNumber,
				detail: `Marker end dla „${id}" nie pasuje do otwartego start „${openSection.id}".`,
			});
			openSection = null;
			continue;
		}

		const innerLines = lines.slice(openSection.startIdx + 1, i);
		const parsed = parseSectionLines(innerLines, id, fmLineOffset + openSection.startIdx + 2);
		issues.push(...parsed.issues);

		if (Object.prototype.hasOwnProperty.call(sections, id)) {
			issues.push({
				kind: 'duplicate-section',
				sectionId: id,
				line: fmLineOffset + openSection.startIdx + 1,
				detail: `Sekcja „${id}" występuje w tym beacie więcej niż raz.`,
			});
			sections[id] = [...(sections[id] ?? []), ...parsed.entries];
		} else {
			sections[id] = parsed.entries;
			sectionOrder.push(id);
			sectionRanges[id] = {
				startLine: fmLineOffset + openSection.startIdx,
				endLine: fmLineOffset + i,
			};
		}

		openSection = null;
	}

	if (openSection) {
		issues.push({
			kind: 'unclosed-start',
			sectionId: openSection.id,
			line: fmLineOffset + openSection.startIdx + 1,
			detail: `Sekcja „${openSection.id}" ma marker start bez kończącego end.`,
		});
	}

	return { sections, sectionOrder, sectionRanges, issues };
}

function parseSectionLines(
	lines: string[],
	sectionId: string,
	firstLineNum: number,
): { entries: SectionEntry[]; issues: BeatSectionIssue[] } {
	const entries: SectionEntry[] = [];
	const issues: BeatSectionIssue[] = [];

	let current: { status: EntryConfidence; textLines: string[] } | null = null;
	let pendingBlankLines: string[] = [];

	const flush = (): void => {
		if (!current) return;
		const text = current.textLines.join('\n').trim();
		if (text || current.status === 'puste') {
			entries.push({ text, status: current.status });
		}
		current = null;
		pendingBlankLines = [];
	};

	for (let idx = 0; idx < lines.length; idx++) {
		const raw = lines[idx] ?? '';
		const bulletMatch = raw.match(BULLET_LINE_RE) ?? raw.match(BARE_BULLET_RE);
		if (bulletMatch) {
			flush();
			const rawContent = (bulletMatch[1] ?? '').trim();
			const known = rawContent.match(KNOWN_PREFIX_RE);
			if (known) {
				const code = known[1]!;
				const status = parseEntryStatusCode(code) ?? DEFAULT_ENTRY_CONFIDENCE;
				const bodyText = (known[2] ?? '').trim();
				current = { status, textLines: bodyText ? [bodyText] : [] };
			} else {
				const attempted = rawContent.match(ATTEMPTED_PREFIX_RE);
				if (attempted) {
					const badge = attempted[1] ?? attempted[2] ?? '';
					issues.push({
						kind: 'unknown-status-prefix',
						sectionId,
						line: firstLineNum + idx,
						detail: `Nierozpoznany prefiks statusu „${badge}" w sekcji „${sectionId}" — potraktowano jako ROBOCZE.`,
					});
				}
				current = { status: DEFAULT_ENTRY_CONFIDENCE, textLines: rawContent ? [rawContent] : [] };
			}
			continue;
		}

		if (!current) continue;

		if (!raw.trim()) {
			pendingBlankLines.push('');
			continue;
		}

		// Kolejna linia wcięta pod punktem listy (lub dalszy ciąg wpisu)
		if (/^\s+/.test(raw)) {
			if (pendingBlankLines.length > 0) {
				current.textLines.push(...pendingBlankLines);
				pendingBlankLines = [];
			}
			current.textLines.push(raw.replace(/^ {1,2}|\t/, ''));
		}
	}

	flush();
	return { entries, issues };
}

/** Znajduje indeksy linii pary markerów danej sekcji w tablicy linii `body`. */
function findSectionMarkerRange(
	bodyLines: string[],
	sectionId: string,
): { startIdx: number; endIdx: number } | null {
	let openIdx = -1;
	for (let i = 0; i < bodyLines.length; i++) {
		const m = (bodyLines[i] ?? '').trim().match(MARKER_LINE_RE);
		if (!m || m[1] !== sectionId) continue;
		if (m[2] === 'start') {
			openIdx = i;
		} else if (m[2] === 'end' && openIdx >= 0) {
			return { startIdx: openIdx, endIdx: i };
		}
	}
	return null;
}

/**
 * Zapisuje lub aktualizuje listę wpisów dla pojedynczej sekcji w notatce beatu.
 * Nie modyfikuje tekstu poza markerami. Jeśli sekcji brak, dopisuje ją z nagłówkami.
 */
export function upsertBeatSectionContent(
	content: string,
	sectionId: string,
	entries: SectionEntry[],
	meta: { ownerLabel: string; subLabel?: string; createIfEmpty?: boolean },
): string {
	const { frontmatterBlock, body, eol } = splitFrontmatter(content);
	const bodyLines = body.length > 0 ? body.replace(/\r\n/g, '\n').split('\n') : [];
	const existing = findSectionMarkerRange(bodyLines, sectionId);
	const serializedEntries = entries.map(e => formatSectionEntry(e.text, e.status));

	if (existing) {
		const nextLines = [
			...bodyLines.slice(0, existing.startIdx + 1),
			...serializedEntries,
			...bodyLines.slice(existing.endIdx),
		];
		return `${frontmatterBlock}${nextLines.join(eol)}`;
	}

	if (entries.length === 0 && !meta.createIfEmpty) {
		return content;
	}

	const startMarker = formatSectionMarker(sectionId, 'start');
	const endMarker = formatSectionMarker(sectionId, 'end');
	const sectionBlock: string[] = [];
	if (meta.subLabel) sectionBlock.push(`### ${meta.subLabel}`);
	sectionBlock.push(startMarker, ...serializedEntries, endMarker);

	// Jeśli istnieje nagłówek `## <ownerLabel>` i dodajemy podkolumnę, wstaw przed kolejnym `## `
	if (meta.subLabel) {
		const ownerHeaderRe = new RegExp(`^##\\s+${escapeRegExp(meta.ownerLabel)}\\s*$`, 'i');
		const ownerIdx = bodyLines.findIndex(line => ownerHeaderRe.test(line.trim()));
		if (ownerIdx >= 0) {
			let insertIdx = bodyLines.length;
			for (let i = ownerIdx + 1; i < bodyLines.length; i++) {
				if (/^##\s+/.test((bodyLines[i] ?? '').trim())) {
					insertIdx = i;
					break;
				}
			}
			while (insertIdx > ownerIdx + 1 && !(bodyLines[insertIdx - 1] ?? '').trim()) {
				insertIdx--;
			}
			const prefix = bodyLines.slice(0, insertIdx);
			const suffix = bodyLines.slice(insertIdx);
			const gapBefore = prefix.length > 0 && (prefix[prefix.length - 1] ?? '').trim() ? [''] : [];
			const gapAfter = suffix.length > 0 && (suffix[0] ?? '').trim() ? [''] : [];
			const merged = [...prefix, ...gapBefore, ...sectionBlock, ...gapAfter, ...suffix];
			return `${frontmatterBlock}${merged.join(eol)}`;
		}
	}

	const trimmedEnd = [...bodyLines];
	while (trimmedEnd.length > 0 && !(trimmedEnd[trimmedEnd.length - 1] ?? '').trim()) {
		trimmedEnd.pop();
	}
	const prefix = trimmedEnd.length > 0 ? [...trimmedEnd, ''] : [];
	const header = [`## ${meta.ownerLabel}`];
	if (meta.subLabel) header.push('');
	const resultLines = [...prefix, ...header, ...sectionBlock, ''];
	return `${frontmatterBlock}${resultLines.join(eol)}`;
}

/**
 * Usuwa sekcję wraz z jej bezpośrednio poprzedzającym nagłówkiem `###`
 * (oraz opuszczonym `##`, jeśli nie ma pod nim innych sekcji ani treści).
 */
export function removeBeatSection(content: string, sectionId: string): string {
	const { frontmatterBlock, body, eol } = splitFrontmatter(content);
	if (!body) return content;
	const lines = body.replace(/\r\n/g, '\n').split('\n');
	const range = findSectionMarkerRange(lines, sectionId);
	if (!range) return content;

	let removeFrom = range.startIdx;
	// Sprawdź, czy bezpośrednio przed `start` stoi nagłówek `### ...`
	let probe = removeFrom - 1;
	while (probe >= 0 && !(lines[probe] ?? '').trim()) probe--;
	if (probe >= 0 && /^###\s+/.test((lines[probe] ?? '').trim())) {
		removeFrom = probe;
	}

	let removeTo = range.endIdx + 1;
	while (removeTo < lines.length && !(lines[removeTo] ?? '').trim()) {
		removeTo++;
		break;
	}

	const nextLines = [...lines.slice(0, removeFrom), ...lines.slice(removeTo)];

	// Usuń osierocony nagłówek `## ...`, jeśli pod nim nie ma już sekcji ani treści aż do kolejnego `##`
	let ownerSearch = Math.min(removeFrom - 1, nextLines.length - 1);
	while (ownerSearch >= 0 && !(nextLines[ownerSearch] ?? '').trim()) ownerSearch--;
	if (ownerSearch >= 0 && /^##\s+/.test((nextLines[ownerSearch] ?? '').trim())) {
		let nextOwnerOrContent = ownerSearch + 1;
		let hasContentUnderOwner = false;
		while (nextOwnerOrContent < nextLines.length) {
			const line = (nextLines[nextOwnerOrContent] ?? '').trim();
			if (/^##\s+/.test(line)) break;
			if (line) {
				hasContentUnderOwner = true;
				break;
			}
			nextOwnerOrContent++;
		}
		if (!hasContentUnderOwner) {
			nextLines.splice(ownerSearch, nextOwnerOrContent - ownerSearch);
		}
	}

	// Zredukuj nadmiarowe puste linie na początku i końcu
	while (nextLines.length > 0 && !(nextLines[0] ?? '').trim()) nextLines.shift();
	while (nextLines.length > 1 && !(nextLines[nextLines.length - 1] ?? '').trim() && !(nextLines[nextLines.length - 2] ?? '').trim()) {
		nextLines.pop();
	}

	return `${frontmatterBlock}${nextLines.join(eol)}`;
}

/**
 * Aktualizuje etykietę nagłówka `###` bezpośrednio przed markerem start sekcji.
 */
export function renameBeatSectionHeading(
	content: string,
	sectionId: string,
	newSubLabel: string,
): string {
	const { frontmatterBlock, body, eol } = splitFrontmatter(content);
	if (!body) return content;
	const lines = body.replace(/\r\n/g, '\n').split('\n');
	const range = findSectionMarkerRange(lines, sectionId);
	if (!range) return content;

	let probe = range.startIdx - 1;
	while (probe >= 0 && !(lines[probe] ?? '').trim()) probe--;
	if (probe >= 0 && /^###\s+/.test((lines[probe] ?? '').trim())) {
		lines[probe] = `### ${newSubLabel}`;
		return `${frontmatterBlock}${lines.join(eol)}`;
	}
	return content;
}

/**
 * Zmienia identyfikator sekcji w markerach start/end (np. przy przeniesieniu sekcji
 * bez podkolumny do pierwszej podkolumny lub zmianie Id właściciela).
 */
export function rewriteBeatSectionId(
	content: string,
	fromId: string,
	toId: string,
	meta?: { ownerLabel: string; subLabel?: string },
): string {
	const parsed = parseBeatSections(content);
	const sourceEntries = parsed.sections[fromId];
	if (!sourceEntries) return content;

	const targetEntries = parsed.sections[toId] ?? [];
	let updated = removeBeatSection(content, fromId);
	if (sourceEntries.length > 0 || targetEntries.length > 0) {
		updated = upsertBeatSectionContent(
			updated,
			toId,
			[...targetEntries, ...sourceEntries],
			{
				ownerLabel: meta?.ownerLabel ?? '',
				subLabel: meta?.subLabel,
				createIfEmpty: false,
			},
		);
	}
	return updated;
}

/**
 * Scala wpisy z `sourceSectionId` na koniec `targetSectionId`, usuwając sekcję źródłową.
 */
export function mergeBeatSections(
	content: string,
	sourceSectionId: string,
	targetSectionId: string,
	targetMeta: { ownerLabel: string; subLabel?: string },
): string {
	if (sourceSectionId === targetSectionId) return content;
	const parsed = parseBeatSections(content);
	const sourceEntries = parsed.sections[sourceSectionId];
	if (!sourceEntries) return content;
	const targetEntries = parsed.sections[targetSectionId] ?? [];
	const combined = [...targetEntries, ...sourceEntries];
	let updated = removeBeatSection(content, sourceSectionId);
	updated = upsertBeatSectionContent(updated, targetSectionId, combined, {
		...targetMeta,
		createIfEmpty: combined.length > 0,
	});
	return updated;
}

/**
 * Dopisuje brakujące sekcje (z pustymi markerami) na końcu notatki beatu
 * w kolejności zdefiniowanej w plikach właścicieli, bez nadpisywania istniejącej treści.
 */
export function fillMissingBeatSections(
	content: string,
	expectedSections: ExpectedBeatSection[],
): string {
	const parsed = parseBeatSections(content);
	const existingIds = new Set(parsed.sectionOrder);
	let updated = content;
	for (const expected of expectedSections) {
		if (existingIds.has(expected.sectionId)) continue;
		updated = upsertBeatSectionContent(updated, expected.sectionId, [], {
			ownerLabel: expected.ownerLabel,
			subLabel: expected.subLabel,
			createIfEmpty: true,
		});
		existingIds.add(expected.sectionId);
	}
	return updated;
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
