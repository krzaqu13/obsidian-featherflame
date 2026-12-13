import type { Arc } from '../models/Arc';
import type { Beat } from '../models/Beat';
import type { Character } from '../models/Character';
import type { Decision } from '../models/Decision';
import {
	parseEntryConfidence,
	type EntryConfidence,
} from '../models/EntryConfidence';
import type { Secret } from '../models/Secret';
import { collectArcAspectNames } from './arcDefinitionLogic';

export type ConfidenceSummaryCounts = Record<EntryConfidence, number>;

export interface LegendSummary {
	arcs: ConfidenceSummaryCounts;
	beats: ConfidenceSummaryCounts;
	characters: ConfidenceSummaryCounts;
	secrets: ConfidenceSummaryCounts;
	decisions: {
		otwarte: number;
		czesciowo: number;
		rozstrzygniete: number;
		readyToDecide: number;
		blocked: number;
		superseded: number;
		total: number;
	};
}

export type OpenQuestionKind = 'beat' | 'arc' | 'character' | 'secret' | 'decision';

export interface OpenQuestionItem {
	kind: OpenQuestionKind;
	title: string;
	detail: string;
	filePath: string;
	targetId?: string;
	blocked?: boolean;
}

function emptyConfidence(): ConfidenceSummaryCounts {
	return { pewne: 0, czesciowo: 0, robocze: 0, puste: 0 };
}

function normDecisionId(raw: string): string {
	return raw.trim().replace(/^#/, '').toLowerCase().replace(/\.0+$/, '');
}

/** Wyszukuje decyzję po ID, tolerując zapis `16` vs `16.0` oraz `#16`. */
export function findDecisionById(decisions: Decision[], id: string): Decision | undefined {
	const trimmed = id.trim();
	if (!trimmed) return undefined;
	const exact = decisions.find(d => d.id.toLowerCase() === trimmed.toLowerCase());
	if (exact) return exact;
	const norm = normDecisionId(trimmed);
	if (!norm) return undefined;
	return decisions.find(d => normDecisionId(d.id) === norm);
}

/** Zwraca mapę `idZastapionejDecyzji -> listaIdDecyzjiZastepujacych`. */
export function computeSupersededMap(decisions: Decision[]): Map<string, string[]> {
	const map = new Map<string, string[]>();
	for (const d of decisions) {
		for (const oldId of d.zastepuje) {
			const target = findDecisionById(decisions, oldId);
			const key = target ? target.id : oldId.trim();
			if (!key) continue;
			const list = map.get(key) ?? [];
			if (!list.includes(d.id)) list.push(d.id);
			map.set(key, list);
		}
	}
	return map;
}

/** Zwraca ID nierozstrzygniętych zależności wskazanych w `ZalezyOd`. */
export function unresolvedDependencies(decision: Decision, decisions: Decision[]): string[] {
	return decision.zalezyOd.filter(depId => {
		const target = findDecisionById(decisions, depId);
		return !target || target.status !== 'rozstrzygniete';
	});
}

/** Rozdziela importowane wartości listy zależności po separatorach używanych w arkuszach. */
export function parseDecisionIdList(values: string[]): string[] {
	return Array.from(new Set(values
		.flatMap(value => value.split(/[,;\n]+/))
		.map(value => value.trim())
		.filter(Boolean)));
}

export interface UnlockMigration {
	ids: string[];
	description: string;
}

/** Rozpoznaje wyłącznie jawne wzorce #12 / D12; pozostały tekst zachowuje jako opis. */
export function migrateUnlockValues(values: string[]): UnlockMigration {
	const ids: string[] = [];
	const descriptions: string[] = [];
	const referencePattern = /#\s*\d+(?:\.\d+)?|\bD\d+\b/gi;
	for (const value of values) {
		const matches = value.match(referencePattern) ?? [];
		for (const match of matches) {
			const id = match.replace(/^#\s*/, '');
			if (!ids.includes(id)) ids.push(id);
		}
		const remainder = value
			.replace(referencePattern, ' ')
			.replace(/[\s,;()[\]{}:|–—-]+/g, ' ')
			.trim();
		if (remainder && !descriptions.includes(remainder)) descriptions.push(remainder);
	}
	return { ids, description: descriptions.join('; ') };
}

export interface DecisionGraphLayer {
	depth?: number;
	label: string;
	decisions: Decision[];
}

/** Grupuje decyzje po liczbie zależności do korzenia; cykle i brakujące ID trafiają do warstwy nierozwiązanej. */
export function buildDecisionGraphLayers(decisions: Decision[]): DecisionGraphLayer[] {
	const dependents = new Map<string, Decision[]>();
	const remainingDependencies = new Map<string, number>();
	const depths = new Map<string, number>();
	const byId = new Map(decisions.map(decision => [normDecisionId(decision.id), decision]));
	const unresolved = new Set<string>();

	for (const decision of decisions) {
		const key = normDecisionId(decision.id);
		const dependencies = Array.from(new Set(decision.zalezyOd.map(id => {
			const target = findDecisionById(decisions, id);
			return target ? normDecisionId(target.id) : '';
		})));
		if (decision.zalezyOd.some(id => !findDecisionById(decisions, id))) unresolved.add(key);
		remainingDependencies.set(key, dependencies.filter(Boolean).length);
		for (const dependency of dependencies.filter(Boolean)) {
			const items = dependents.get(dependency) ?? [];
			items.push(decision);
			dependents.set(dependency, items);
		}
	}

	const queue = decisions
		.filter(decision => remainingDependencies.get(normDecisionId(decision.id)) === 0)
		.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
	while (queue.length > 0) {
		const decision = queue.shift()!;
		const key = normDecisionId(decision.id);
		const depth = depths.get(key) ?? 0;
		for (const dependent of dependents.get(key) ?? []) {
			const dependentKey = normDecisionId(dependent.id);
			depths.set(dependentKey, Math.max(depths.get(dependentKey) ?? 0, depth + 1));
			const remaining = (remainingDependencies.get(dependentKey) ?? 0) - 1;
			remainingDependencies.set(dependentKey, remaining);
			if (remaining === 0) queue.push(dependent);
		}
	}

	const byDepth = new Map<number, Decision[]>();
	for (const decision of decisions) {
		const key = normDecisionId(decision.id);
		if (unresolved.has(key) || !depths.has(key) && remainingDependencies.get(key) !== 0) {
			unresolved.add(key);
			continue;
		}
		const depth = depths.get(key) ?? 0;
		const layer = byDepth.get(depth) ?? [];
		layer.push(decision);
		byDepth.set(depth, layer);
	}
	const layers = Array.from(byDepth.entries())
		.sort(([a], [b]) => a - b)
		.map(([depth, items]) => ({
			depth,
			label: depth === 0 ? 'Bez zależności' : `Po ${depth} poziom${depth === 1 ? 'ie' : 'ach'} zależności`,
			decisions: items.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true })),
		}));
	const unresolvedItems = decisions.filter(decision => unresolved.has(normDecisionId(decision.id)));
	if (unresolvedItems.length > 0) {
		layers.push({ depth: -1, label: 'Cykl lub brak zależności', decisions: unresolvedItems });
	}
	return layers;
}

/** Zwraca każdy cykl zależności raz, z kolejnością ID odpowiadającą jego ścieżce. */
export function findDecisionDependencyCycles(decisions: Decision[]): string[][] {
	const byId = new Map(decisions.map(decision => [normDecisionId(decision.id), decision]));
	const state = new Map<string, 'visiting' | 'done'>();
	const stack: string[] = [];
	const cycles: string[][] = [];
	const seen = new Set<string>();
	const visit = (key: string): void => {
		if (state.get(key) === 'done') return;
		if (state.get(key) === 'visiting') {
			const start = stack.indexOf(key);
			const cycle = stack.slice(start);
			const fingerprint = [...cycle].sort().join('|');
			if (!seen.has(fingerprint)) {
				seen.add(fingerprint);
				cycles.push([...cycle, key].map(id => byId.get(id)?.id ?? id));
			}
			return;
		}
		state.set(key, 'visiting');
		stack.push(key);
		const decision = byId.get(key);
		for (const id of decision?.zalezyOd ?? []) {
			const target = findDecisionById(decisions, id);
			if (target) visit(normDecisionId(target.id));
		}
		stack.pop();
		state.set(key, 'done');
	};
	for (const decision of decisions) visit(normDecisionId(decision.id));
	return cycles;
}

export type UnlockTarget =
	| { kind: 'decision'; id: string; decision: Decision }
	| { kind: 'beat'; beat: Beat }
	| { kind: 'tab'; tabId: 'beats' | 'arcs' | 'characters' | 'secrets' | 'plotgrid'; label: string }
	| { kind: 'text'; label: string };

/** Rozpoznaje cel wpisu w `Odblokowuje` (decyzja, beat, zakładka albo etykieta tekstowa). */
export function resolveUnlockTarget(
	token: string,
	data: { decisions: Decision[]; beats: Beat[] },
): UnlockTarget {
	const trimmed = token.trim();
	const norm = trimmed.toLowerCase();

	if (/^#?\d+(?:\.\d+)?$/.test(trimmed) || /^D\d+$/i.test(trimmed)) {
		const dec = findDecisionById(data.decisions, trimmed);
		if (dec) return { kind: 'decision', id: dec.id, decision: dec };
	}

	const matchedBeat = data.beats.find(b => {
		const bNorm = b.name.toLowerCase();
		return bNorm === norm || (norm.length >= 4 && bNorm.includes(norm));
	});
	if (matchedBeat) return { kind: 'beat', beat: matchedBeat };

	if (norm.includes('obsad') || norm.includes('postac')) {
		return { kind: 'tab', tabId: 'characters', label: trimmed };
	}
	if (norm.includes('oś beat') || norm.includes('os beat') || norm.includes('beaty')) {
		return { kind: 'tab', tabId: 'beats', label: trimmed };
	}
	if (norm.includes('łuk') || norm.includes('luk') || norm.includes('lustro')) {
		return { kind: 'tab', tabId: 'arcs', label: trimmed };
	}
	if (norm.includes('odsłon') || norm.includes('odslon') || norm.includes('sekret')) {
		return { kind: 'tab', tabId: 'secrets', label: trimmed };
	}

	return { kind: 'text', label: trimmed };
}

/** Oblicza zbiorcze podsumowanie pewności dla wszystkich klas (odpowiednik tabeli `Przegląd` z `Legenda.md`). */
export function computeLegendSummary(data: {
	arcs: Arc[];
	beats: Beat[];
	characters: Character[];
	secrets: Secret[];
	decisions: Decision[];
}): LegendSummary {
	const arcs = emptyConfidence();
	for (const arc of data.arcs) {
		for (const aspect of collectArcAspectNames(arc)) {
			const rawStan = arc.definitionMeta?.[aspect]?.stan ?? arc.aspektyStan?.[aspect];
			const conf = (rawStan ? parseEntryConfidence(rawStan) : undefined) ?? 'puste';
			arcs[conf]++;
		}
	}

	const beats = emptyConfidence();
	for (const beat of data.beats) {
		const conf = parseEntryConfidence(beat.status ?? beat.stan) ?? 'puste';
		beats[conf]++;
	}

	const characters = emptyConfidence();
	for (const ch of data.characters) {
		const conf = ch.statusZrodla ?? 'puste';
		characters[conf]++;
	}

	const secrets = emptyConfidence();
	for (const s of data.secrets) {
		const conf = s.statusZrodla ?? (s.status ? parseEntryConfidence(s.status) : undefined) ?? 'puste';
		secrets[conf]++;
	}

	const supersededMap = computeSupersededMap(data.decisions);
	let otwarte = 0;
	let czesciowo = 0;
	let rozstrzygniete = 0;
	let readyToDecide = 0;
	let blocked = 0;
	let superseded = 0;

	for (const d of data.decisions) {
		if (supersededMap.has(d.id)) superseded++;
		if (d.status === 'otwarte') {
			otwarte++;
			if (!supersededMap.has(d.id)) {
				if (unresolvedDependencies(d, data.decisions).length > 0) blocked++;
				else readyToDecide++;
			}
		} else if (d.status === 'czesciowo') {
			czesciowo++;
		} else {
			rozstrzygniete++;
		}
	}

	return {
		arcs,
		beats,
		characters,
		secrets,
		decisions: {
			otwarte,
			czesciowo,
			rozstrzygniete,
			readyToDecide,
			blocked,
			superseded,
			total: data.decisions.length,
		},
	};
}

/** Zbiera wszystkie otwarte pytania i braki `[?]` z całego projektu w jednej kolejce roboczej. */
export function collectOpenQuestions(data: {
	arcs: Arc[];
	beats: Beat[];
	characters: Character[];
	secrets: Secret[];
	decisions: Decision[];
}): OpenQuestionItem[] {
	const items: OpenQuestionItem[] = [];

	// 1. Beaty (DoWymyslenia, pola z [?] oraz wpisy sekcji ze statusem (?) lub tekstem [?])
	for (const beat of data.beats) {
		const seen = new Set<string>();
		for (const attr of Object.values(beat.mappedAttributes ?? {})) {
			const isQuestionField = attr.sourceKey.toLowerCase().includes('wymysl');
			if ((isQuestionField || attr.value.includes('[?]')) && attr.value.trim()) {
				seen.add(attr.sourceKey.toLowerCase());
				items.push({
					kind: 'beat',
					title: `Beat ${beat.order}: ${beat.name}`,
					detail: attr.value.trim(),
					filePath: beat.filePath,
				});
			}
		}
		for (const [key, value] of Object.entries(beat.extraFields ?? {})) {
			if (seen.has(key.toLowerCase())) continue;
			const isQuestionField = key.toLowerCase().includes('wymysl');
			if ((isQuestionField || value.includes('[?]')) && value.trim()) {
				items.push({
					kind: 'beat',
					title: `Beat ${beat.order}: ${beat.name} (${key})`,
					detail: value.trim(),
					filePath: beat.filePath,
				});
			}
		}
		for (const [sectionId, entries] of Object.entries(beat.cells ?? {})) {
			const statuses = beat.entryStatuses?.[sectionId] ?? [];
			for (let idx = 0; idx < entries.length; idx++) {
				const text = entries[idx] ?? '';
				const status = statuses[idx];
				if (status === 'puste' || text.includes('[?]')) {
					items.push({
						kind: 'beat',
						title: `Beat ${beat.order}: ${beat.name} (${sectionId})`,
						detail: text.trim() || '(?) Wpis do wymyślenia',
						filePath: beat.filePath,
					});
				}
			}
		}
	}

	// 2. Arcy (uwagi i [?] w definicjach)
	for (const arc of data.arcs) {
		for (const aspect of collectArcAspectNames(arc)) {
			const note = arc.definitionMeta?.[aspect]?.uwagi ?? arc.uwagi?.[aspect];
			const defText = arc.definitions?.[aspect] ?? '';
			const detail = note || (defText.includes('[?]') ? defText : '');
			if (detail && (detail.includes('[?]') || Boolean(note))) {
				items.push({
					kind: 'arc',
					title: `${arc.nazwa} → ${aspect}`,
					detail: detail.trim(),
					filePath: arc.filePath,
					targetId: arc.id,
				});
			}
		}
	}

	// 3. Obsada (Postacie: DoWymyslenia i [?] w rolach)
	for (const ch of data.characters) {
		if (ch.doWymyslenia?.trim()) {
			items.push({
				kind: 'character',
				title: `Postać: ${ch.name}`,
				detail: ch.doWymyslenia.trim(),
				filePath: ch.filePath,
			});
		}
		for (const [roleKey, roleText] of Object.entries(ch.roleWLukach)) {
			if (roleText.includes('[?]')) {
				items.push({
					kind: 'character',
					title: `Postać: ${ch.name} (${roleKey})`,
					detail: roleText.trim(),
					filePath: ch.filePath,
				});
			}
		}
	}

	// 4. Sekrety / Odsłony (PUSTE lub zawierające [?])
	for (const s of data.secrets) {
		const isEmpty = s.statusZrodla === 'puste' || !s.prawda.trim();
		const qText = [s.pytanieCzytelnika, s.prawda, s.jak, s.wymiarIUwagi]
			.filter((v): v is string => Boolean(v && v.includes('[?]')))
			.join(' · ');
		if (isEmpty || qText) {
			items.push({
				kind: 'secret',
				title: `Sekret ${s.id}: ${s.tytul}`,
				detail: qText || 'Brak wypełnionej treści odsłony (status: PUSTE)',
				filePath: s.filePath,
				targetId: s.id,
			});
		}
	}

	// 5. Decyzje otwarte (pomijając zastąpione)
	const superseded = computeSupersededMap(data.decisions);
	for (const d of data.decisions) {
		if (d.status !== 'otwarte' || superseded.has(d.id)) continue;
		const blocked = unresolvedDependencies(d, data.decisions).length > 0;
		items.push({
			kind: 'decision',
			title: `Decyzja #${d.id}: ${d.pytanie}`,
			detail: d.opcje ?? (blocked ? 'Zablokowana wcześniejszymi decyzjami' : 'Gotowa do rozstrzygnięcia'),
			filePath: d.filePath,
			targetId: d.id,
			blocked,
		});
	}

	return items;
}
