/**
 * Czysta logika migracji „Napraw strukturę": przenosi wpisy komórek i statusy
 * z frontmattera beatów do sekcji w treści oraz ujednolica `podkolumny` do `slug | Nazwa`.
 * Bez zależności od API Obsidiana — testowalne przez `node --test`.
 */
import type { SubcolumnDef } from '../models/Arc';
import {
	DEFAULT_ENTRY_CONFIDENCE,
	parseEntryConfidence,
	type EntryConfidence,
} from '../models/EntryConfidence';
import type { PlotGridFieldMapping } from '../models/PlotGridMapping';
import { toEntryValues } from './plotGridMappingLogic';
import {
	buildSectionId,
	foldPolishAscii,
	formatPodkolumnaEntry,
	normalizeOwnerId,
	parseBeatSections,
	parsePodkolumnyList,
	toSubcolumnSlug,
	upsertBeatSectionContent,
	type PlotGridSectionKind,
	type SectionEntry,
} from './beatSectionsLogic';

export interface MigrationOwnerInput {
	filePath: string;
	kind: PlotGridSectionKind;
	id: string;
	label: string;
	rawPodkolumny: unknown;
	rawHidden: unknown;
	hasExplicitSubcolumns?: boolean;
	aspectNames?: string[];
}

export interface MigrationBeatInput {
	filePath: string;
	name: string;
	fm: Record<string, unknown>;
	content: string;
}

export interface OwnerMigrationPlan {
	filePath: string;
	label: string;
	podkolumnyStrings: string[];
	hiddenSlugs: string[];
}

export interface BeatMigrationSectionWrite {
	sectionId: string;
	ownerLabel: string;
	subLabel?: string;
	entries: SectionEntry[];
}

export interface BeatMigrationPlan {
	filePath: string;
	name: string;
	sectionsToWrite: BeatMigrationSectionWrite[];
	fmKeysToDelete: string[];
	secretAdditions: Partial<Record<'zasiew' | 'czesciowo' | 'pelne' | 'podwazenie', string[]>>;
	entryCount: number;
	orphanedStatusKeys: string[];
}

export interface UnrecognizedMigrationKey {
	beatFilePath: string;
	beatName: string;
	key: string;
}

export interface LegacyArcAspectMigration {
	filePath: string;
	ownerId: string;
	label: string;
	definitionNames: string[];
	hasEntries: boolean;
	defaultAction: 'keep' | 'aspects';
}

export interface PlotGridMigrationPlan {
	ownerUpdates: OwnerMigrationPlan[];
	beatPlans: BeatMigrationPlan[];
	legacyArcAspects: LegacyArcAspectMigration[];
	unrecognizedKeys: UnrecognizedMigrationKey[];
	orphanedStatusKeysCount: number;
	unassignedEntriesCount: number;
	mappedCellPolesToDrop: string[];
	summary: {
		affectedBeats: number;
		totalEntries: number;
		affectedColumns: number;
		orphanedStatusKeys: number;
		unassignedEntries: number;
		unrecognizedKeysCount: number;
		alreadyClean: boolean;
	};
}

const CELL_PREFIX_RE = /^(arc|subplot|mechanic|kom)_(.+)$/i;

function normLoose(value: string): string {
	return foldPolishAscii(value).toLowerCase().replace(/[\s_\-–—]+/g, '');
}

function asEntryList(val: unknown): string[] {
	if (val === null || val === undefined) return [];
	if (Array.isArray(val)) return val.map(v => String(v).trim()).filter(Boolean);
	if (typeof val === 'string' && val.trim()) return [val.trim()];
	if (typeof val === 'number' || typeof val === 'boolean') return [String(val)];
	return [];
}

function asStatusList(val: unknown): EntryConfidence[] {
	if (val === null || val === undefined) return [];
	const arr = Array.isArray(val) ? val : [val];
	return arr.map(v => parseEntryConfidence(v) ?? DEFAULT_ENTRY_CONFIDENCE);
}

function rawListStrings(raw: unknown): string[] {
	if (Array.isArray(raw)) return raw.map(v => String(v).trim()).filter(Boolean);
	if (typeof raw === 'string' && raw.trim()) return [raw.trim()];
	return [];
}

/**
 * Tworzy plan migracji dla całej książki. Operacja jest idempotentna:
 * jeśli dane są już w nowym formacie, `summary.alreadyClean === true`.
 */
export function buildPlotGridMigrationPlan(input: {
	owners: MigrationOwnerInput[];
	beats: MigrationBeatInput[];
	fieldMappings: PlotGridFieldMapping[];
}): PlotGridMigrationPlan {
	const ownerUpdates: OwnerMigrationPlan[] = [];
	const legacyArcAspects: LegacyArcAspectMigration[] = [];
	const ownerMap = new Map<string, {
		owner: MigrationOwnerInput;
		subcolumns: SubcolumnDef[];
		hiddenSlugs: string[];
	}>();

	for (const owner of input.owners) {
		const normId = normalizeOwnerId(owner.id);
		const parsed = parsePodkolumnyList(owner.rawPodkolumny, owner.rawHidden);
		const planningSubcolumns = owner.kind === 'arc'
			&& owner.hasExplicitSubcolumns === false
			&& (owner.aspectNames?.length ?? 0) > 0
			? parsePodkolumnyList(owner.aspectNames).subcolumns
			: parsed.subcolumns;
		ownerMap.set(`${owner.kind}:${normId}`, {
			owner,
			subcolumns: planningSubcolumns,
			hiddenSlugs: parsed.hiddenSlugs,
		});

		const expectedPod = parsed.subcolumns.map(formatPodkolumnaEntry);
		const currentPod = rawListStrings(owner.rawPodkolumny);
		const currentHidden = rawListStrings(owner.rawHidden);

		const podChanged = expectedPod.length !== currentPod.length
			|| expectedPod.some((val, idx) => currentPod[idx] !== val);
		const hiddenChanged = parsed.hiddenSlugs.length !== currentHidden.length
			|| parsed.hiddenSlugs.some((val, idx) => currentHidden[idx] !== val);

		if (podChanged || hiddenChanged) {
			ownerUpdates.push({
				filePath: owner.filePath,
				label: owner.label,
				podkolumnyStrings: expectedPod,
				hiddenSlugs: parsed.hiddenSlugs,
			});
		}

		if (
			owner.kind === 'arc'
			&& owner.hasExplicitSubcolumns === false
			&& (owner.aspectNames?.length ?? 0) > 0
		) {
			const definitionNames = [...new Set(owner.aspectNames ?? [])];
			const definitionSubcolumns = parsePodkolumnyList(definitionNames).subcolumns;
			const hasEntries = input.beats.some(beat => {
				const parsedBody = parseBeatSections(beat.content);
				const hasBodyEntries = definitionSubcolumns.some(sub => {
					const sectionId = buildSectionId('arc', owner.id, sub.slug);
					return parsedBody.sectionOrder.some(existing =>
						foldPolishAscii(existing).toLowerCase() === foldPolishAscii(sectionId).toLowerCase()
						&& (parsedBody.sections[existing]?.length ?? 0) > 0,
					);
				});
				if (hasBodyEntries) return true;
				return Object.entries(beat.fm).some(([key, value]) => {
					if (key.toLowerCase().endsWith('_stan')) return false;
					const normalizedKey = foldPolishAscii(key).toLowerCase();
					const prefix = `arc_${normalizeOwnerId(owner.id)}_`;
					if (!normalizedKey.startsWith(prefix) || asEntryList(value).length === 0) return false;
					const subSlug = toSubcolumnSlug(normalizedKey.slice(prefix.length));
					return definitionSubcolumns.some(sub => sub.slug === subSlug);
				});
			});
			legacyArcAspects.push({
				filePath: owner.filePath,
				ownerId: owner.id,
				label: owner.label,
				definitionNames,
				hasEntries,
				defaultAction: hasEntries ? 'keep' : 'aspects',
			});
		}
	}

	const resolveOwnerTarget = (
		rawKey: string,
	): { kind: PlotGridSectionKind; owner: MigrationOwnerInput; sub?: SubcolumnDef } | null => {
		const m = rawKey.match(CELL_PREFIX_RE);
		if (!m) return null;
		const rawKind = m[1]!.toLowerCase();
		const rest = m[2]!;
		const kindCandidates: PlotGridSectionKind[] = rawKind === 'kom'
			? ['arc', 'subplot', 'mechanic']
			: [rawKind as PlotGridSectionKind];

		for (const kind of kindCandidates) {
			for (const [, entry] of ownerMap) {
				if (entry.owner.kind !== kind) continue;
				const ownerIdNorm = normalizeOwnerId(entry.owner.id);
				const rawIdNorm = normalizeOwnerId(entry.owner.id);
				const restNorm = foldPolishAscii(rest).toLowerCase();
				const prefixes = [ownerIdNorm, normLoose(entry.owner.id), rawIdNorm];

				// Dokładne dopasowanie samej kolumny bez podkolumny
				if (prefixes.some(p => normLoose(rest) === normLoose(p))) {
					return { kind, owner: entry.owner };
				}

				// Dopasowanie `<ownerId>_<podkolumna>`
				const underscoreIdx = rest.indexOf('_');
				if (underscoreIdx > 0) {
					const head = rest.slice(0, underscoreIdx);
					const tail = rest.slice(underscoreIdx + 1);
					if (normLoose(head) === normLoose(ownerIdNorm) || normLoose(head) === normLoose(entry.owner.id)) {
						const matchedSub = entry.subcolumns.find(s =>
							s.slug === tail
							|| s.label === tail
							|| toSubcolumnSlug(tail) === s.slug
							|| normLoose(s.label) === normLoose(tail),
						);
						if (matchedSub) {
							return { kind, owner: entry.owner, sub: matchedSub };
						}
					}
				} else if (restNorm.startsWith(`${ownerIdNorm}-`)) {
					const tail = rest.slice(ownerIdNorm.length + 1);
					const matchedSub = entry.subcolumns.find(s =>
						s.slug === tail || normLoose(s.label) === normLoose(tail),
					);
					if (matchedSub) {
						return { kind, owner: entry.owner, sub: matchedSub };
					}
				}
			}
		}
		return null;
	};

	const beatPlans: BeatMigrationPlan[] = [];
	const unrecognizedKeys: UnrecognizedMigrationKey[] = [];
	let totalEntries = 0;
	let orphanedStatusKeysCount = 0;
	let unassignedEntriesCount = 0;
	const mappedCellPolesToDropSet = new Set<string>();

	const cellAndSecretMappings = input.fieldMappings.filter(
		m => m.typ === 'cell' || m.typ === 'secret',
	);

	for (const beat of input.beats) {
		const fm = beat.fm;
		const parsedBody = parseBeatSections(beat.content);
		const sectionEntriesMap = new Map<string, BeatMigrationSectionWrite>();
		const fmKeysToDelete = new Set<string>();
		const orphanedStatusKeys: string[] = [];
		const secretAdditions: BeatMigrationPlan['secretAdditions'] = {};

		const appendToSection = (
			sectionId: string,
			ownerLabel: string,
			subLabel: string | undefined,
			entries: SectionEntry[],
		): void => {
			if (entries.length === 0) return;
			const existing = sectionEntriesMap.get(sectionId);
			if (existing) {
				existing.entries.push(...entries);
			} else {
				const baseEntries = [...(parsedBody.sections[sectionId] ?? [])];
				sectionEntriesMap.set(sectionId, {
					sectionId,
					ownerLabel,
					subLabel,
					entries: [...baseEntries, ...entries],
				});
			}
		};

		// 1. Rozpoznaj klucze arc_*, subplot_*, mechanic_*, kom_* (oraz *_stan)
		const allFmKeys = Object.keys(fm);
		const contentKeys = allFmKeys.filter(k => CELL_PREFIX_RE.test(k) && !k.toLowerCase().endsWith('_stan'));
		const statusKeys = allFmKeys.filter(k => k.toLowerCase().endsWith('_stan'));
		const consumedStatusKeys = new Set<string>();

		for (const key of contentKeys) {
			const target = resolveOwnerTarget(key);
			if (!target) {
				unrecognizedKeys.push({
					beatFilePath: beat.filePath,
					beatName: beat.name,
					key,
				});
				continue;
			}

			const values = asEntryList(fm[key]);
			const statusKey = allFmKeys.find(k => k.toLowerCase() === `${key.toLowerCase()}_stan`);
			const statuses = statusKey ? asStatusList(fm[statusKey]) : [];
			if (statusKey) consumedStatusKeys.add(statusKey);

			const entries: SectionEntry[] = values.map((text, idx) => ({
				text,
				status: statuses[idx] ?? DEFAULT_ENTRY_CONFIDENCE,
			}));

			const secId = buildSectionId(target.kind, target.owner.id, target.sub?.slug ?? null);
			const ownerInfo = ownerMap.get(`${target.kind}:${normalizeOwnerId(target.owner.id)}`);
			if (!target.sub && ownerInfo && ownerInfo.subcolumns.length > 0 && entries.length > 0) {
				unassignedEntriesCount += entries.length;
			}

			appendToSection(secId, target.owner.label, target.sub?.label, entries);
			fmKeysToDelete.add(key);
			if (statusKey) fmKeysToDelete.add(statusKey);
		}

		// 2. Osierocone *_stan bez pasującego klucza z wpisami
		for (const statusKey of statusKeys) {
			if (consumedStatusKeys.has(statusKey)) continue;
			const baseKey = statusKey.slice(0, -'_stan'.length);
			const hasContentKey = allFmKeys.some(k => k.toLowerCase() === baseKey.toLowerCase());
			if (!hasContentKey) {
				orphanedStatusKeys.push(statusKey);
				orphanedStatusKeysCount++;
				fmKeysToDelete.add(statusKey);
			}
		}

		// 3. Zmapowane pola frontmattera (typ: 'cell' i 'secret') → jednorazowy import
		for (const mapping of cellAndSecretMappings) {
			const rawVal = fm[mapping.pole];
			if (rawVal === null || rawVal === undefined) continue;
			const values = toEntryValues(rawVal, mapping.trybTekstu ?? 'lines');
			if (values.length === 0) continue;

			if (mapping.typ === 'cell') {
				const kind = mapping.kolumna ?? 'mechanic';
				const rawCel = mapping.cel.trim().replace(/^(arc|subplot|mechanic|kom)_/i, '');
				const ownerEntry = ownerMap.get(`${kind}:${normalizeOwnerId(rawCel)}`);
				if (!ownerEntry) {
					unrecognizedKeys.push({
						beatFilePath: beat.filePath,
						beatName: beat.name,
						key: mapping.pole,
					});
					continue;
				}
				let subDef: SubcolumnDef | undefined;
				if (mapping.podkolumna) {
					subDef = ownerEntry.subcolumns.find(s =>
						s.slug === mapping.podkolumna
						|| s.label === mapping.podkolumna
						|| normLoose(s.label) === normLoose(mapping.podkolumna!),
					);
					if (!subDef) {
						unrecognizedKeys.push({
							beatFilePath: beat.filePath,
							beatName: beat.name,
							key: mapping.pole,
						});
						continue;
					}
				}
				const secId = buildSectionId(kind, ownerEntry.owner.id, subDef?.slug ?? null);
				const entries: SectionEntry[] = values.map(text => ({
					text,
					status: DEFAULT_ENTRY_CONFIDENCE,
				}));
				appendToSection(secId, ownerEntry.owner.label, subDef?.label, entries);
				fmKeysToDelete.add(mapping.pole);
				mappedCellPolesToDropSet.add(mapping.pole);
			} else if (mapping.typ === 'secret') {
				const kind = mapping.zdarzenie ?? 'zasiew';
				secretAdditions[kind] = [...(secretAdditions[kind] ?? []), ...values];
				fmKeysToDelete.add(mapping.pole);
				mappedCellPolesToDropSet.add(mapping.pole);
			}
		}

		const sectionsToWrite = Array.from(sectionEntriesMap.values());
		const entryCount = sectionsToWrite.reduce((sum, s) => sum + s.entries.length, 0);
		totalEntries += entryCount;

		if (
			sectionsToWrite.length > 0
			|| fmKeysToDelete.size > 0
			|| Object.keys(secretAdditions).length > 0
		) {
			beatPlans.push({
				filePath: beat.filePath,
				name: beat.name,
				sectionsToWrite,
				fmKeysToDelete: Array.from(fmKeysToDelete),
				secretAdditions,
				entryCount,
				orphanedStatusKeys,
			});
		}
	}

	const alreadyClean = ownerUpdates.length === 0
		&& beatPlans.length === 0
		&& legacyArcAspects.length === 0;

	return {
		ownerUpdates,
		beatPlans,
		legacyArcAspects,
		unrecognizedKeys,
		orphanedStatusKeysCount,
		unassignedEntriesCount,
		mappedCellPolesToDrop: Array.from(mappedCellPolesToDropSet),
		summary: {
			affectedBeats: beatPlans.length,
			totalEntries,
			affectedColumns: ownerUpdates.length,
			orphanedStatusKeys: orphanedStatusKeysCount,
			unassignedEntries: unassignedEntriesCount,
			unrecognizedKeysCount: unrecognizedKeys.length,
			alreadyClean,
		},
	};
}

/**
 * Aplikuje zaplanowane wpisy sekcji do treści pojedynczego beatu (bez modyfikacji tekstu poza markerami).
 */
export function applyBeatMigrationToContent(
	content: string,
	plan: BeatMigrationPlan,
): string {
	let updated = content;
	for (const sec of plan.sectionsToWrite) {
		updated = upsertBeatSectionContent(updated, sec.sectionId, sec.entries, {
			ownerLabel: sec.ownerLabel,
			subLabel: sec.subLabel,
			createIfEmpty: sec.entries.length > 0,
		});
	}
	return updated;
}
