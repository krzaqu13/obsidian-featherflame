import { plural } from '../i18n';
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
		open: number;
		partial: number;
		resolved: number;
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
	return { approved: 0, partial: 0, proposed: 0, open: 0 };
}

function normDecisionId(raw: string): string {
	return raw.trim().replace(/^#/, '').toLowerCase().replace(/\.0+$/, '');
}

/** Finds a decision by ID, tolerating `16` vs `16.0` and `#16`. */
export function findDecisionById(decisions: readonly Decision[], id: string): Decision | undefined {
	const trimmed = id.trim();
	if (!trimmed) return undefined;
	const exact = decisions.find(d => d.id.toLowerCase() === trimmed.toLowerCase());
	if (exact) return exact;
	const norm = normDecisionId(trimmed);
	if (!norm) return undefined;
	return decisions.find(d => normDecisionId(d.id) === norm);
}

/** Returns a map of `supersededDecisionId -> supersedingDecisionIds`. */
export function computeSupersededMap(decisions: readonly Decision[]): Map<string, string[]> {
	const map = new Map<string, string[]>();
	for (const d of decisions) {
		for (const oldId of d.supersedes) {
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

/** Returns IDs of unresolved dependencies listed in `depends_on`. */
export function unresolvedDependencies(decision: Decision, decisions: readonly Decision[]): string[] {
	return decision.dependsOn.filter(depId => {
		const target = findDecisionById(decisions, depId);
		return !target || target.status !== 'resolved';
	});
}

/** Splits imported dependency IDs on common separators. */
export function parseDecisionIdList(values: string[]): string[] {
	return Array.from(new Set(values
		.flatMap(value => value.split(/[,;\n]+/))
		.map(value => value.trim())
		.filter(Boolean)));
}

export interface DecisionGraphLayer {
	depth?: number;
	label: string;
	decisions: Decision[];
}

/** Groups decisions by dependency depth; cycles and missing IDs are placed in the unresolved layer. */
export function buildDecisionGraphLayers(decisions: readonly Decision[]): DecisionGraphLayer[] {
	const dependents = new Map<string, Decision[]>();
	const remainingDependencies = new Map<string, number>();
	const depths = new Map<string, number>();
	const byId = new Map(decisions.map(decision => [normDecisionId(decision.id), decision]));
	const unresolved = new Set<string>();

	for (const decision of decisions) {
		const key = normDecisionId(decision.id);
		const dependencies = Array.from(new Set(decision.dependsOn.map(id => {
			const target = findDecisionById(decisions, id);
			return target ? normDecisionId(target.id) : '';
		})));
		if (decision.dependsOn.some(id => !findDecisionById(decisions, id))) unresolved.add(key);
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
			label: depth === 0 ? 'No dependencies' : `After ${plural(depth, 'level')} of dependencies`,
			decisions: items.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true })),
		}));
	const unresolvedItems = decisions.filter(decision => unresolved.has(normDecisionId(decision.id)));
	if (unresolvedItems.length > 0) {
		layers.push({ depth: -1, label: 'Cycle or missing dependencies', decisions: unresolvedItems });
	}
	return layers;
}

/** Returns each dependency cycle once, with IDs ordered along its path. */
export function findDecisionDependencyCycles(decisions: readonly Decision[]): string[][] {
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
		for (const id of decision?.dependsOn ?? []) {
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

/** Resolves the target of an `unlocks` entry (decision, beat, tab, or plain label). */
export function resolveUnlockTarget(
	token: string,
	data: { decisions: readonly Decision[]; beats: readonly Beat[] },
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

	if (norm.includes('cast') || norm.includes('character')) {
		return { kind: 'tab', tabId: 'characters', label: trimmed };
	}
	if (norm.includes('beat axis') || norm.includes('beats')) {
		return { kind: 'tab', tabId: 'beats', label: trimmed };
	}
	if (norm.includes('arc') || norm.includes('mirror')) {
		return { kind: 'tab', tabId: 'arcs', label: trimmed };
	}
	if (norm.includes('reveal') || norm.includes('secret')) {
		return { kind: 'tab', tabId: 'secrets', label: trimmed };
	}

	return { kind: 'text', label: trimmed };
}

/** Computes aggregate confidence counts across all entity classes. */
export function computeLegendSummary(data: {
	arcs: readonly Arc[];
	beats: readonly Beat[];
	characters: readonly Character[];
	secrets: readonly Secret[];
	decisions: readonly Decision[];
}): LegendSummary {
	const arcs = emptyConfidence();
	for (const arc of data.arcs) {
		for (const aspect of collectArcAspectNames(arc)) {
			const rawStatus = arc.definitionMeta?.[aspect]?.status ?? arc.definitionStatus?.[aspect];
			const conf = (rawStatus ? parseEntryConfidence(rawStatus) : undefined) ?? 'open';
			arcs[conf]++;
		}
	}

	const beats = emptyConfidence();
	for (const beat of data.beats) {
		const conf = parseEntryConfidence(beat.status) ?? 'open';
		beats[conf]++;
	}

	const characters = emptyConfidence();
	for (const ch of data.characters) {
		const conf = ch.sourceConfidence ?? 'open';
		characters[conf]++;
	}

	const secrets = emptyConfidence();
	for (const s of data.secrets) {
		const conf = s.sourceConfidence ?? (s.status ? parseEntryConfidence(s.status) : undefined) ?? 'open';
		secrets[conf]++;
	}

	const supersededMap = computeSupersededMap(data.decisions);
	let open = 0;
	let partial = 0;
	let resolved = 0;
	let readyToDecide = 0;
	let blocked = 0;
	let superseded = 0;

	for (const d of data.decisions) {
		if (supersededMap.has(d.id)) superseded++;
		if (d.status === 'open') {
			open++;
			if (!supersededMap.has(d.id)) {
				if (unresolvedDependencies(d, data.decisions).length > 0) blocked++;
				else readyToDecide++;
			}
		} else if (d.status === 'partial') {
			partial++;
		} else {
			resolved++;
		}
	}

	return {
		arcs,
		beats,
		characters,
		secrets,
		decisions: {
			open,
			partial,
			resolved,
			readyToDecide,
			blocked,
			superseded,
			total: data.decisions.length,
		},
	};
}

/** Collects all open questions and `[?]` markers across the entire book. */
export function collectOpenQuestions(data: {
	arcs: readonly Arc[];
	beats: readonly Beat[];
	characters: readonly Character[];
	secrets: readonly Secret[];
	decisions: readonly Decision[];
}): OpenQuestionItem[] {
	const items: OpenQuestionItem[] = [];

	// 1. Beats (open_questions, fields with [?], and section entries with status (?) or [?])
	for (const beat of data.beats) {
		const seen = new Set<string>();
		for (const attr of Object.values(beat.mappedAttributes ?? {})) {
			const lowerKey = attr.sourceKey.toLowerCase();
			const isQuestionField = lowerKey.includes('question') || lowerKey.includes('open_questions');
			if ((isQuestionField || attr.value.includes('[?]')) && attr.value.trim()) {
				seen.add(lowerKey);
				items.push({
					kind: 'beat',
					title: `Beat ${beat.order}: ${beat.name}`,
					detail: attr.value.trim(),
					filePath: beat.filePath,
				});
			}
		}
		for (const [key, value] of Object.entries(beat.extraFields ?? {})) {
			const lowerKey = key.toLowerCase();
			if (seen.has(lowerKey)) continue;
			const isQuestionField = lowerKey.includes('question') || lowerKey.includes('open_questions');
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
				if (status === 'open' || text.includes('[?]')) {
					items.push({
						kind: 'beat',
						title: `Beat ${beat.order}: ${beat.name} (${sectionId})`,
						detail: text.trim() || '(?) Entry to be invented',
						filePath: beat.filePath,
					});
				}
			}
		}
	}

	// 2. Arcs (notes and [?] in definitions)
	for (const arc of data.arcs) {
		for (const aspect of collectArcAspectNames(arc)) {
			const note = arc.definitionMeta?.[aspect]?.notes ?? arc.notes?.[aspect];
			const defText = arc.definitions?.[aspect] ?? '';
			const detail = note || (defText.includes('[?]') ? defText : '');
			if (detail && (detail.includes('[?]') || Boolean(note))) {
				items.push({
					kind: 'arc',
					title: `${arc.name} → ${aspect}`,
					detail: detail.trim(),
					filePath: arc.filePath,
					targetId: arc.id,
				});
			}
		}
	}

	// 3. Characters (openQuestions and [?] in arc roles)
	for (const ch of data.characters) {
		if (ch.openQuestions?.trim()) {
			items.push({
				kind: 'character',
				title: `Character: ${ch.name}`,
				detail: ch.openQuestions.trim(),
				filePath: ch.filePath,
			});
		}
		for (const [roleKey, roleText] of Object.entries(ch.arcRoles)) {
			if (roleText.includes('[?]')) {
				items.push({
					kind: 'character',
					title: `Character: ${ch.name} (${roleKey})`,
					detail: roleText.trim(),
					filePath: ch.filePath,
				});
			}
		}
	}

	// 4. Secrets / Reveals (Open or containing [?])
	for (const s of data.secrets) {
		const isEmpty = s.sourceConfidence === 'open' || !s.truth.trim();
		const qText = [s.readerQuestion, s.truth, s.how, s.dimensionNotes]
			.filter((v): v is string => Boolean(v && v.includes('[?]')))
			.join(' · ');
		if (isEmpty || qText) {
			items.push({
				kind: 'secret',
				title: `Secret ${s.id}: ${s.title}`,
				detail: qText || 'Reveal content is empty (status: Open)',
				filePath: s.filePath,
				targetId: s.id,
			});
		}
	}

	// 5. Open decisions (excluding superseded)
	const superseded = computeSupersededMap(data.decisions);
	for (const d of data.decisions) {
		if (d.status !== 'open' || superseded.has(d.id)) continue;
		const blocked = unresolvedDependencies(d, data.decisions).length > 0;
		items.push({
			kind: 'decision',
			title: `Decision #${d.id}: ${d.question}`,
			detail: d.options ?? (blocked ? 'Blocked by earlier decisions' : 'Ready to resolve'),
			filePath: d.filePath,
			targetId: d.id,
			blocked,
		});
	}

	return items;
}
