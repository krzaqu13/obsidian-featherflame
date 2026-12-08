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
	duch: 'ghost',
	rana: 'ghost',
	lie: 'lie',
	klamstwo: 'lie',
	'kłamstwo': 'lie',
	truth: 'truth',
	prawda: 'truth',
	want: 'want',
	pragnienie: 'want',
	'want (postawa)': 'want',
	need: 'need',
	potrzeba: 'need',
	flaws: 'flaws',
	wady: 'flaws',
	handicaps: 'handicaps',
	ograniczenia_fizyczne: 'handicaps',
	limitations: 'limitations',
	ograniczenia: 'limitations',
};

/**
 * Zwraca klucz fundamentu postaci (`ghost`, `lie`, `truth`, `want`, `need`, …),
 * jeśli nazwa podkolumny odpowiada jednemu z pól fundamentu arcu.
 */
export function matchArcFoundationKey(subName: string): ArcFoundationKey | null {
	const norm = subName.trim().toLowerCase().replace(/\s+/g, ' ');
	return FOUNDATION_ALIASES[norm] ?? null;
}

/**
 * Odczytuje wartość pola fundamentu odpowiadającego podanej podkolumnie.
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
 * Buduje scaloną mapę metadanych definicji dla wszystkich aspektów obecnych w arcu
 * (z `definicje`, `aspekty_stan`, `uwagi`, `lustro` oraz `podkolumny`), dzięki czemu
 * uwagi/statusy dla aspektów bez własnego wpisu w `definicje:` nie są gubione.
 */
export function buildArcDefinitionMeta(params: {
	podkolumny: string[];
	defs: Record<string, string>;
	yamlDefs: Record<string, { tekst: string; stan?: string; uwagi?: string }>;
	aspektyStan: Record<string, string>;
	uwagi: Record<string, string>;
	lustro: Record<string, string>;
}): Record<string, ArcDefinitionMeta> {
	const keys = new Set<string>([
		...params.podkolumny,
		...Object.keys(params.defs),
		...Object.keys(params.yamlDefs),
		...Object.keys(params.aspektyStan),
		...Object.keys(params.uwagi),
		...Object.keys(params.lustro),
	]);
	const result: Record<string, ArcDefinitionMeta> = {};
	for (const name of keys) {
		if (!name) continue;
		const stan = params.aspektyStan[name] ?? params.yamlDefs[name]?.stan;
		const note = params.uwagi[name] ?? params.yamlDefs[name]?.uwagi;
		if (stan || note) {
			result[name] = {
				...(stan ? { stan } : {}),
				...(note ? { uwagi: note } : {}),
			};
		}
	}
	return result;
}

/** Zwraca pełną, unikalną listę nazw aspektów/definicji arcu w kolejności wyświetlania. */
export function collectArcAspectNames(arc: Arc): string[] {
	const seen = new Set<string>();
	const ordered: string[] = [];
	const push = (name: string): void => {
		if (!name || seen.has(name)) return;
		seen.add(name);
		ordered.push(name);
	};

	for (const name of arc.podkolumny) push(name);
	for (const name of arc.hiddenPodkolumny ?? []) push(name);
	for (const name of Object.keys(arc.definitions ?? {})) push(name);
	for (const name of Object.keys(arc.aspektyStan ?? {})) push(name);
	for (const name of Object.keys(arc.uwagi ?? {})) push(name);
	for (const name of Object.keys(arc.lustro ?? {})) push(name);
	return ordered;
}

/** Zmienia nazwę klucza w mapie YAML z zachowaniem wartości. */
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

/** Usuwa klucz z mapy YAML. Zwraca `undefined`, jeśli mapa staje się pusta. */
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
	lustro: string;
	stanA?: string;
	stanB?: string;
	uwagiA?: string;
	uwagiB?: string;
	hasOpenQuestion: boolean;
}

/** Zwraca tekst aspektu w arcu: własną definicję albo wartość pola fundamentu. */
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

/** Buduje wiersze tabeli porównawczej „Lustro” dla dwóch łuków. */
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
		const stanA = arcA.definitionMeta?.[aspect]?.stan ?? arcA.aspektyStan?.[aspect];
		const stanB = arcB.definitionMeta?.[aspect]?.stan ?? arcB.aspektyStan?.[aspect];
		const uwagiA = arcA.definitionMeta?.[aspect]?.uwagi ?? arcA.uwagi?.[aspect];
		const uwagiB = arcB.definitionMeta?.[aspect]?.uwagi ?? arcB.uwagi?.[aspect];
		const lustro = arcA.lustro?.[aspect] || arcB.lustro?.[aspect] || '';
		const hasOpenQuestion = [aVal.text, bVal.text, lustro, uwagiA, uwagiB]
			.some(v => typeof v === 'string' && v.includes('[?]'))
			|| Boolean(uwagiA || uwagiB);

		return {
			aspect,
			arcAText: aVal.text,
			arcASource: aVal.foundationKey,
			arcBText: bVal.text,
			arcBSource: bVal.foundationKey,
			lustro,
			stanA,
			stanB,
			uwagiA,
			uwagiB,
			hasOpenQuestion,
		};
	});
}
