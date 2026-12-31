import type { Arc } from '../models/Arc';
import type { Beat } from '../models/Beat';
import type { Decision } from '../models/Decision';
import type { Secret, SecretEventKind } from '../models/Secret';
import { cellValue } from './PlotGridReader';
import {
	computeSupersededMap,
	findDecisionById,
	findDecisionDependencyCycles,
	resolveUnlockTarget,
} from './openQuestionsLogic';

export interface DecisionRefItem {
	rawId: string;
	decision?: Decision;
	supersededBy: string[];
	missing: boolean;
}

export interface DownstreamChainItem {
	decision: Decision;
	distance: number;
	supersededBy: string[];
}

export interface PinnedBeatItem {
	rawRef: string;
	beat?: Beat;
	missing: boolean;
}

export interface SecretImpactGroup {
	secretId: string;
	secret?: Secret;
	missing: boolean;
	events: Array<{ beat: Beat; kinds: SecretEventKind[] }>;
}

export interface ArcImpactItem {
	arc: Arc;
	beats: Beat[];
	entryCount: number;
}

export interface AsymmetryWarning {
	direction: 'unlocks-missing-depends' | 'depends-missing-unlocks';
	otherDecision: Decision;
}

export interface DecisionWarning {
	severity: 'warn' | 'info';
	kind: 'status' | 'superseded' | 'cycle' | 'missing-ref' | 'asymmetry';
	message: string;
	asymmetry?: AsymmetryWarning;
}

export interface DecisionImpactData {
	decisions: readonly Decision[];
	beats: readonly Beat[];
	secrets: readonly Secret[];
	arcs: readonly Arc[];
}

export interface DecisionImpactView {
	decision: Decision;
	supersededBy: string[];
	isSuperseded: boolean;
	dependsOn: DecisionRefItem[];
	directDependents: DecisionRefItem[];
	furtherDownstream: DownstreamChainItem[];
	supersedes: DecisionRefItem[];
	supersededByItems: DecisionRefItem[];
	pinnedBeats: PinnedBeatItem[];
	secrets: SecretImpactGroup[];
	arcs: ArcImpactItem[];
	warnings: DecisionWarning[];
	availableBeats: Beat[];
}

export function normalizeDecisionKey(raw: string): string {
	return raw.trim().replace(/^#/, '').toLowerCase().replace(/\.0+$/, '');
}

/** Pure read-only calculation of everything connected to a decision and its warnings. */
export function computeDecisionImpact(
	decision: Decision,
	data: DecisionImpactData,
): DecisionImpactView {
	const supersededMap = computeSupersededMap(data.decisions);
	const supersededBy = supersededMap.get(decision.id) ?? [];
	const isSuperseded = supersededBy.length > 0;
	const selfKey = normalizeDecisionKey(decision.id);

	const toRef = (rawId: string): DecisionRefItem => {
		const target = findDecisionById(data.decisions, rawId);
		return {
			rawId,
			decision: target,
			supersededBy: target ? (supersededMap.get(target.id) ?? []) : [],
			missing: !target,
		};
	};

	const dependsOn = Array.from(new Set(decision.dependsOn.map(s => s.trim()).filter(Boolean))).map(toRef);
	const supersedes = Array.from(new Set(decision.supersedes.map(s => s.trim()).filter(Boolean))).map(toRef);
	const supersededByItems = supersededBy.map(toRef);

	// Reverse adjacency derived strictly from dependsOn (source of truth per #22).
	const reverse = new Map<string, Decision[]>();
	for (const d of data.decisions) {
		for (const depId of d.dependsOn) {
			const target = findDecisionById(data.decisions, depId);
			if (!target) continue;
			const key = normalizeDecisionKey(target.id);
			const list = reverse.get(key) ?? [];
			if (!list.some(x => normalizeDecisionKey(x.id) === normalizeDecisionKey(d.id))) list.push(d);
			reverse.set(key, list);
		}
	}

	const directDependents = (reverse.get(selfKey) ?? [])
		.slice()
		.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
		.map(d => ({
			rawId: d.id,
			decision: d,
			supersededBy: supersededMap.get(d.id) ?? [],
			missing: false,
		}));

	// Shortest-path BFS for downstream decisions (distance >= 2), deduplicated, traversing superseded nodes.
	const visited = new Set<string>([selfKey]);
	const queue: Array<{ key: string; dist: number }> = [];
	for (const dep of directDependents) {
		const k = normalizeDecisionKey(dep.rawId);
		if (!visited.has(k)) {
			visited.add(k);
			queue.push({ key: k, dist: 1 });
		}
	}
	const furtherDownstream: DownstreamChainItem[] = [];
	while (queue.length > 0) {
		const cur = queue.shift()!;
		for (const next of reverse.get(cur.key) ?? []) {
			const nk = normalizeDecisionKey(next.id);
			if (visited.has(nk)) continue;
			visited.add(nk);
			const dist = cur.dist + 1;
			furtherDownstream.push({
				decision: next,
				distance: dist,
				supersededBy: supersededMap.get(next.id) ?? [],
			});
			queue.push({ key: nk, dist });
		}
	}
	furtherDownstream.sort((a, b) =>
		a.distance - b.distance || a.decision.id.localeCompare(b.decision.id, undefined, { numeric: true }),
	);

	// Pinned beats from relatedBeats (match by id first, fallback to name), deduplicated.
	const seenBeatKeys = new Set<string>();
	const pinnedBeats: PinnedBeatItem[] = [];
	const resolvedBeatPaths = new Set<string>();
	for (const raw of decision.relatedBeats ?? []) {
		const trimmed = raw.trim();
		if (!trimmed) continue;
		const beat = data.beats.find(b => b.id && b.id.toLowerCase() === trimmed.toLowerCase())
			?? data.beats.find(b => b.name.toLowerCase() === trimmed.toLowerCase());
		const dedupKey = beat ? `path:${beat.filePath}` : `miss:${trimmed.toLowerCase()}`;
		if (seenBeatKeys.has(dedupKey)) continue;
		seenBeatKeys.add(dedupKey);
		if (beat) resolvedBeatPaths.add(beat.filePath);
		pinnedBeats.push({ rawRef: trimmed, beat, missing: !beat });
	}
	const activeBeats = pinnedBeats.map(p => p.beat).filter((b): b is Beat => Boolean(b));
	const availableBeats = data.beats.filter(b => !resolvedBeatPaths.has(b.filePath));

	// Secrets across all four event kinds from pinned beats, grouped by secret id.
	const secretMap = new Map<string, SecretImpactGroup>();
	const ensureSecret = (secretId: string): SecretImpactGroup => {
		let group = secretMap.get(secretId);
		if (!group) {
			const found = data.secrets.find(s => s.id.toLowerCase() === secretId.toLowerCase());
			group = { secretId, secret: found, missing: !found, events: [] };
			secretMap.set(secretId, group);
		}
		return group;
	};
	for (const beat of activeBeats) {
		const bySecret = new Map<string, SecretEventKind[]>();
		const pushKind = (ids: string[], kind: SecretEventKind) => {
			for (const id of ids) {
				const arr = bySecret.get(id) ?? [];
				if (!arr.includes(kind)) arr.push(kind);
				bySecret.set(id, arr);
			}
		};
		pushKind(beat.secretSeed, 'seed');
		pushKind(beat.secretPartial, 'partial');
		pushKind(beat.secretReveal, 'reveal');
		pushKind(beat.secretUndermine, 'undermine');
		for (const [sid, kinds] of bySecret) {
			ensureSecret(sid).events.push({ beat, kinds });
		}
	}
	const secrets = Array.from(secretMap.values()).sort((a, b) => a.secretId.localeCompare(b.secretId));

	// Arcs: strictly arc_* cells with non-empty text entries in pinned beats.
	const arcs: ArcImpactItem[] = [];
	for (const arc of data.arcs) {
		const subs: Array<string | null> = arc.subcolumns?.length ? arc.subcolumns.map(s => s.slug) : [null];
		const matchedBeats: Beat[] = [];
		let entryCount = 0;
		for (const beat of activeBeats) {
			let beatEntries = 0;
			for (const sub of subs) beatEntries += cellValue(beat, arc.id, sub, 'arc').length;
			if (beatEntries > 0) {
				matchedBeats.push(beat);
				entryCount += beatEntries;
			}
		}
		if (entryCount > 0) arcs.push({ arc, beats: matchedBeats, entryCount });
	}

	// Consistency warnings per #22 rules.
	const warnings: DecisionWarning[] = [];
	for (const ref of dependsOn) {
		if (ref.missing) {
			warnings.push({
				severity: 'warn',
				kind: 'missing-ref',
				message: `Missing decision "#${ref.rawId}" in depends_on.`,
			});
			continue;
		}
		if (!isSuperseded && ref.supersededBy.length > 0) {
			warnings.push({
				severity: 'warn',
				kind: 'superseded',
				message: `Depends on superseded decision #${ref.decision!.id} (superseded by #${ref.supersededBy.join(', #')}).`,
			});
		}
		if (!isSuperseded && decision.status === 'resolved' && ref.decision?.status === 'open') {
			warnings.push({
				severity: 'warn',
				kind: 'status',
				message: `Resolved, but depends on open decision #${ref.decision.id}.`,
			});
		} else if (!isSuperseded && decision.status === 'resolved' && ref.decision?.status === 'partial') {
			warnings.push({
				severity: 'info',
				kind: 'status',
				message: `Resolved, but depends on partially resolved decision #${ref.decision.id}.`,
			});
		}
	}
	for (const ref of supersedes) {
		if (ref.missing) {
			warnings.push({
				severity: 'warn',
				kind: 'missing-ref',
				message: `Missing decision "#${ref.rawId}" in supersedes.`,
			});
		}
	}
	for (const pb of pinnedBeats) {
		if (pb.missing) {
			warnings.push({
				severity: 'warn',
				kind: 'missing-ref',
				message: `Missing beat file "${pb.rawRef}" from related_beats.`,
			});
		}
	}
	for (const sec of secrets) {
		if (sec.missing) {
			warnings.push({
				severity: 'warn',
				kind: 'missing-ref',
				message: `Missing secret file "${sec.secretId}".`,
			});
		}
	}
	for (const cycle of findDecisionDependencyCycles(data.decisions)) {
		if (cycle.some(id => normalizeDecisionKey(id) === selfKey)) {
			warnings.push({
				severity: 'warn',
				kind: 'cycle',
				message: `Dependency cycle: ${cycle.map(id => `#${id}`).join(' → ')}.`,
			});
		}
	}

	// Symmetry checks between unlocks and depends_on (read-only warning).
	for (const token of decision.unlocks) {
		const target = resolveUnlockTarget(token, { decisions: data.decisions, beats: data.beats });
		if (target.kind === 'decision' && !target.decision.dependsOn.some(id => normalizeDecisionKey(id) === selfKey)) {
			warnings.push({
				severity: 'info',
				kind: 'asymmetry',
				message: `Lists #${target.decision.id} in unlocks, but #${target.decision.id} does not list #${decision.id} in depends_on.`,
				asymmetry: { direction: 'unlocks-missing-depends', otherDecision: target.decision },
			});
		}
	}
	for (const ref of dependsOn) {
		if (!ref.decision) continue;
		const hasBack = ref.decision.unlocks.some(tok => {
			const t = resolveUnlockTarget(tok, { decisions: data.decisions, beats: data.beats });
			return t.kind === 'decision' && normalizeDecisionKey(t.id) === selfKey;
		});
		if (!hasBack) {
			warnings.push({
				severity: 'info',
				kind: 'asymmetry',
				message: `Depends on #${ref.decision.id}, but #${ref.decision.id} does not list #${decision.id} in unlocks.`,
				asymmetry: { direction: 'depends-missing-unlocks', otherDecision: ref.decision },
			});
		}
	}

	return {
		decision,
		supersededBy,
		isSuperseded,
		dependsOn,
		directDependents,
		furtherDownstream,
		supersedes,
		supersededByItems,
		pinnedBeats,
		secrets,
		arcs,
		warnings,
		availableBeats,
	};
}
