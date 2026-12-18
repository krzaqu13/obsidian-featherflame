import type { Arc, ArcDefinitionMeta } from '../models/Arc';

export type ArcFoundationKey =
	| 'ghost'
	| 'lie'
	| 'truth'
	| 'want'
	| 'need'
	| 'flaws'
	| 'handicaps'
	| 'limitations';

const FOUNDATION_ALIASES: Record<string, ArcFoundationKey> = {
	ghost: 'ghost',
	lie: 'lie',
	truth: 'truth',
	want: 'want',
	need: 'need',
	flaws: 'flaws',
	handicaps: 'handicaps',
	limitations: 'limitations',
};

/**
 * Returns the character-foundation key (`ghost`, `lie`, `truth`, `want`, `need`, …)
 * when a subcolumn name matches one of the arc foundation fields.
 */
export function matchArcFoundationKey(subName: string): ArcFoundationKey | null {
	const norm = subName.trim().toLowerCase().replace(/\s+/g, ' ');
	return FOUNDATION_ALIASES[norm] ?? null;
}

/**
 * Reads the foundation field value that matches the given subcolumn.
 */
export function resolveArcFoundationValue(
	arc: Pick<Arc, ArcFoundationKey>,
	subName: string,
): { key: ArcFoundationKey; value: string } | null {
	const key = matchArcFoundationKey(subName);
	if (!key) return null;
	const raw = arc[key];
	if (typeof raw !== 'string' || !raw.trim()) return null;
	return { key, value: raw.trim() };
}

/**
 * Builds a merged definition metadata map for all aspects present in an arc
 * (from `definitions`, `definition_status`, `notes`, `mirror` and `subcolumns`).
 */
export function buildArcDefinitionMeta(params: {
	subcolumnNames: string[];
	defs: Record<string, string>;
	yamlDefs: Record<string, { text: string; status?: string; notes?: string }>;
	definitionStatus: Record<string, string>;
	notes: Record<string, string>;
	mirror: Record<string, string>;
}): Record<string, ArcDefinitionMeta> {
	const keys = new Set<string>([
		...params.subcolumnNames,
		...Object.keys(params.defs),
		...Object.keys(params.yamlDefs),
		...Object.keys(params.definitionStatus),
		...Object.keys(params.notes),
		...Object.keys(params.mirror),
	]);
	const result: Record<string, ArcDefinitionMeta> = {};
	for (const name of keys) {
		if (!name) continue;
		const status = params.definitionStatus[name] ?? params.yamlDefs[name]?.status;
		const note = params.notes[name] ?? params.yamlDefs[name]?.notes;
		if (status || note) {
			result[name] = {
				...(status ? { status } : {}),
				...(note ? { notes: note } : {}),
			};
		}
	}
	return result;
}

/** Returns the full, deduplicated list of aspect/definition names in display order. */
export function collectArcAspectNames(arc: Arc): string[] {
	const seen = new Set<string>();
	const ordered: string[] = [];
	const push = (name: string): void => {
		if (!name || seen.has(name)) return;
		seen.add(name);
		ordered.push(name);
	};

	for (const name of arc.subcolumnNames) push(name);
	for (const name of arc.hiddenSubcolumns ?? []) push(name);
	for (const name of Object.keys(arc.definitions ?? {})) push(name);
	for (const name of Object.keys(arc.definitionStatus ?? {})) push(name);
	for (const name of Object.keys(arc.notes ?? {})) push(name);
	for (const name of Object.keys(arc.mirror ?? {})) push(name);
	return ordered;
}

/** Renames a key in a YAML map while preserving its value. */
export function renameRecordKey(
	map: unknown,
	from: string,
	to: string,
): Record<string, unknown> | undefined {
	if (!map || typeof map !== 'object' || Array.isArray(map)) return undefined;
	const rec = { ...(map as Record<string, unknown>) };
	if (Object.prototype.hasOwnProperty.call(rec, from)) {
		if (!Object.prototype.hasOwnProperty.call(rec, to)) {
			rec[to] = rec[from];
		}
		delete rec[from];
	}
	return rec;
}

/** Removes a key from a YAML map. Returns `undefined` when the map becomes empty. */
export function removeRecordKey(
	map: unknown,
	name: string,
): Record<string, unknown> | undefined {
	if (!map || typeof map !== 'object' || Array.isArray(map)) return undefined;
	const rec = { ...(map as Record<string, unknown>) };
	delete rec[name];
	return Object.keys(rec).length > 0 ? rec : undefined;
}

export interface ArcMirrorRow {
	aspect: string;
	arcAText: string;
	arcASource?: ArcFoundationKey;
	arcBText: string;
	arcBSource?: ArcFoundationKey;
	mirror: string;
	statusA?: string;
	statusB?: string;
	notesA?: string;
	notesB?: string;
	hasOpenQuestion: boolean;
}

/** Returns an arc aspect's text: its own definition or a foundation field value. */
export function getArcAspectDisplayText(
	arc: Arc,
	aspect: string,
): { text: string; foundationKey?: ArcFoundationKey } {
	const direct = arc.definitions?.[aspect]?.trim();
	if (direct) return { text: direct };
	const foundation = resolveArcFoundationValue(arc, aspect);
	if (foundation) return { text: foundation.value, foundationKey: foundation.key };
	return { text: '' };
}

/** Builds the rows of the "Mirror" comparison table for two arcs. */
export function buildArcMirrorRows(arcA: Arc, arcB: Arc): ArcMirrorRow[] {
	const seen = new Set<string>();
	const aspects: string[] = [];
	for (const name of [...collectArcAspectNames(arcA), ...collectArcAspectNames(arcB)]) {
		if (!name || seen.has(name)) continue;
		seen.add(name);
		aspects.push(name);
	}

	return aspects.map(aspect => {
		const aVal = getArcAspectDisplayText(arcA, aspect);
		const bVal = getArcAspectDisplayText(arcB, aspect);
		const stanA = arcA.definitionMeta?.[aspect]?.status ?? arcA.definitionStatus?.[aspect];
		const stanB = arcB.definitionMeta?.[aspect]?.status ?? arcB.definitionStatus?.[aspect];
		const uwagiA = arcA.definitionMeta?.[aspect]?.notes ?? arcA.notes?.[aspect];
		const uwagiB = arcB.definitionMeta?.[aspect]?.notes ?? arcB.notes?.[aspect];
		const lustro = arcA.mirror?.[aspect] || arcB.mirror?.[aspect] || '';
		const hasOpenQuestion = [aVal.text, bVal.text, lustro, uwagiA, uwagiB]
			.some(v => typeof v === 'string' && v.includes('[?]'))
			|| Boolean(uwagiA || uwagiB);

		return {
			aspect,
			arcAText: aVal.text,
			arcASource: aVal.foundationKey,
			arcBText: bVal.text,
			arcBSource: bVal.foundationKey,
			mirror: lustro,
			statusA: stanA,
			statusB: stanB,
			notesA: uwagiA,
			notesB: uwagiB,
			hasOpenQuestion,
		};
	});
}
