import type { Decision } from '../models/Decision';
import {
	computeSupersededMap,
	findDecisionById,
	findDecisionDependencyCycles,
} from './openQuestionsLogic';
import { normalizeDecisionKey } from './decisionImpact';

export type LocalGraphDepth = 1 | 2 | 'all';

export interface LocalGraphNode {
	decision: Decision;
	/** Negative = upstream (depends on), 0 = center, positive = downstream (dependent). */
	distance: number;
	side: 'upstream' | 'center' | 'downstream';
	/** Number of distinct simple paths connecting this node to center within the visible graph. */
	pathCount: number;
	/** Neighbor IDs in this graph along the direction from center (for "via #..." labels). */
	viaIds: string[];
	isSuperseded: boolean;
	supersededBy: string[];
	inCycle: boolean;
	missingDepIds: string[];
}

export interface LocalGraphEdge {
	/** Edge direction follows dependency flow: prerequisite -> dependent. */
	fromId: string;
	toId: string;
	side: 'upstream' | 'downstream';
}

export interface LocalGraphModel {
	center: Decision;
	depth: LocalGraphDepth;
	nodes: Map<string, LocalGraphNode>;
	upstreamLayers: Array<{ distance: number; nodes: LocalGraphNode[] }>;
	downstreamLayers: Array<{ distance: number; nodes: LocalGraphNode[] }>;
	edges: LocalGraphEdge[];
	hiddenUpstreamCount: number;
	hiddenDownstreamCount: number;
}

function sortDecisions(list: readonly Decision[]): Decision[] {
	return list.slice().sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
}

function compareNodeIds(a: string, b: string): number {
	return a.localeCompare(b, undefined, { numeric: true });
}

/** Picks a default center decision: selectedId if valid, otherwise one with both upstream and downstream links. */
export function pickDefaultCenterDecision(decisions: readonly Decision[], selectedId?: string | null): Decision | undefined {
	if (selectedId) {
		const selected = findDecisionById(decisions, selectedId);
		if (selected) return selected;
	}
	if (decisions.length === 0) return undefined;

	const reverseCount = new Map<string, number>();
	for (const d of decisions) {
		for (const dep of d.dependsOn) {
			const target = findDecisionById(decisions, dep);
			if (!target) continue;
			const key = normalizeDecisionKey(target.id);
			reverseCount.set(key, (reverseCount.get(key) ?? 0) + 1);
		}
	}

	let best = decisions[0];
	let bestScore = -1;
	for (const d of decisions) {
		const up = d.dependsOn.filter(dep => Boolean(findDecisionById(decisions, dep))).length;
		const down = reverseCount.get(normalizeDecisionKey(d.id)) ?? 0;
		const score = (up > 0 && down > 0 ? 100 : 0) + up + down;
		if (score > bestScore) {
			bestScore = score;
			best = d;
		}
	}
	return best;
}

/** Pure read-only local upstream/downstream impact graph centered on one decision. */
export function buildLocalDecisionGraph(
	center: Decision,
	decisions: readonly Decision[],
	depth: LocalGraphDepth,
): LocalGraphModel {
	const supersededMap = computeSupersededMap(decisions);
	const cycleNodeKeys = new Set<string>();
	for (const cycle of findDecisionDependencyCycles(decisions)) {
		for (const id of cycle) cycleNodeKeys.add(normalizeDecisionKey(id));
	}

	const byKey = new Map<string, Decision>();
	for (const d of decisions) byKey.set(normalizeDecisionKey(d.id), d);

	const upstreamAdj = new Map<string, Decision[]>();
	const downstreamAdj = new Map<string, Decision[]>();
	const missingDeps = new Map<string, string[]>();

	for (const d of decisions) {
		const key = normalizeDecisionKey(d.id);
		const ups: Decision[] = [];
		const misses: string[] = [];
		for (const rawDep of d.dependsOn) {
			const target = findDecisionById(decisions, rawDep);
			if (!target) {
				if (rawDep.trim()) misses.push(rawDep.trim());
				continue;
			}
			const tKey = normalizeDecisionKey(target.id);
			if (tKey === key) continue;
			if (!ups.some(x => normalizeDecisionKey(x.id) === tKey)) ups.push(target);
			const downs = downstreamAdj.get(tKey) ?? [];
			if (!downs.some(x => normalizeDecisionKey(x.id) === key)) downs.push(d);
			downstreamAdj.set(tKey, downs);
		}
		upstreamAdj.set(key, sortDecisions(ups));
		if (misses.length > 0) missingDeps.set(key, misses);
	}
	for (const [k, list] of downstreamAdj) downstreamAdj.set(k, sortDecisions(list));

	const maxSteps = depth === 'all' ? Number.POSITIVE_INFINITY : depth;
	const centerKey = normalizeDecisionKey(center.id);

	const traverseSide = (adj: Map<string, Decision[]>): { dists: Map<string, number>; hiddenCount: number } => {
		const shortest = new Map<string, number>([[centerKey, 0]]);
		const queue: Array<{ key: string; dist: number }> = [{ key: centerKey, dist: 0 }];
		while (queue.length > 0) {
			const cur = queue.shift()!;
			for (const next of adj.get(cur.key) ?? []) {
				const nk = normalizeDecisionKey(next.id);
				if (shortest.has(nk)) continue;
				shortest.set(nk, cur.dist + 1);
				queue.push({ key: nk, dist: cur.dist + 1 });
			}
		}

		const dists = new Map<string, number>();
		let hiddenCount = 0;
		for (const [k, d] of shortest) {
			if (k === centerKey) continue;
			if (d <= maxSteps) dists.set(k, d);
			else hiddenCount++;
		}

		// Relax diamond nodes downward so a node reachable at both step 1 and step 2 lands cleanly at step 2.
		if (dists.size > 0) {
			const cap = Math.min(maxSteps, dists.size + 1);
			for (let iter = 0; iter < dists.size; iter++) {
				let changed = false;
				for (const key of dists.keys()) {
					const curDist = dists.get(key)!;
					for (const next of adj.get(key) ?? []) {
						const nk = normalizeDecisionKey(next.id);
						if (!dists.has(nk)) continue;
						const candidate = Math.min(curDist + 1, cap);
						if (candidate > dists.get(nk)! && candidate <= maxSteps && !cycleNodeKeys.has(nk)) {
							dists.set(nk, candidate);
							changed = true;
						}
					}
				}
				if (!changed) break;
			}
		}
		return { dists, hiddenCount };
	};

	const upResult = traverseSide(upstreamAdj);
	const downResult = traverseSide(downstreamAdj);

	// Prefer downstream placement if a cycle touches both sides.
	for (const k of downResult.dists.keys()) {
		if (upResult.dists.has(k)) upResult.dists.delete(k);
	}

	const edges: LocalGraphEdge[] = [];
	const edgeKeys = new Set<string>();
	const addEdge = (fromId: string, toId: string, side: 'upstream' | 'downstream') => {
		const ek = `${normalizeDecisionKey(fromId)}->${normalizeDecisionKey(toId)}`;
		if (edgeKeys.has(ek)) return;
		edgeKeys.add(ek);
		edges.push({ fromId, toId, side });
	};

	const upSet = new Set<string>([centerKey, ...upResult.dists.keys()]);
	for (const key of upSet) {
		const dec = byKey.get(key);
		if (!dec) continue;
		for (const prereq of upstreamAdj.get(key) ?? []) {
			if (upResult.dists.has(normalizeDecisionKey(prereq.id))) addEdge(prereq.id, dec.id, 'upstream');
		}
	}

	const downSet = new Set<string>([centerKey, ...downResult.dists.keys()]);
	for (const key of downSet) {
		const dec = byKey.get(key);
		if (!dec) continue;
		for (const next of downstreamAdj.get(key) ?? []) {
			if (downResult.dists.has(normalizeDecisionKey(next.id))) addEdge(dec.id, next.id, 'downstream');
		}
	}

	const viaMap = new Map<string, Set<string>>();
	const pathCounts = new Map<string, number>([[centerKey, 1]]);
	const countPaths = (side: 'upstream' | 'downstream', visibleKeys: Set<string>) => {
		const sideEdges = edges.filter(e => e.side === side);
		const stepAdj = new Map<string, string[]>();
		for (const e of sideEdges) {
			const src = side === 'downstream' ? normalizeDecisionKey(e.fromId) : normalizeDecisionKey(e.toId);
			const dst = side === 'downstream' ? normalizeDecisionKey(e.toId) : normalizeDecisionKey(e.fromId);
			const list = stepAdj.get(src) ?? [];
			list.push(dst);
			stepAdj.set(src, list);
			const via = viaMap.get(dst) ?? new Set<string>();
			via.add(side === 'downstream' ? e.fromId : e.toId);
			viaMap.set(dst, via);
		}
		for (const targetKey of visibleKeys) {
			if (targetKey === centerKey) continue;
			let count = 0;
			const visited = new Set<string>([centerKey]);
			const dfs = (cur: string) => {
				if (count >= 9) return;
				for (const nxt of stepAdj.get(cur) ?? []) {
					if (nxt === targetKey) {
						count++;
						continue;
					}
					if (visited.has(nxt)) continue;
					visited.add(nxt);
					dfs(nxt);
					visited.delete(nxt);
				}
			};
			dfs(centerKey);
			pathCounts.set(targetKey, Math.max(1, count));
		}
	};

	countPaths('upstream', upSet);
	countPaths('downstream', downSet);

	const nodes = new Map<string, LocalGraphNode>();
	const makeNode = (dec: Decision, distance: number, side: 'upstream' | 'center' | 'downstream'): LocalGraphNode => {
		const key = normalizeDecisionKey(dec.id);
		const supersededBy = supersededMap.get(dec.id) ?? [];
		const rawVia = Array.from(viaMap.get(key) ?? []);
		const viaIds = rawVia.filter(id => normalizeDecisionKey(id) !== centerKey).sort(compareNodeIds);
		return {
			decision: dec,
			distance,
			side,
			pathCount: side === 'center' ? 1 : (pathCounts.get(key) ?? 1),
			viaIds,
			isSuperseded: supersededBy.length > 0,
			supersededBy,
			inCycle: cycleNodeKeys.has(key),
			missingDepIds: missingDeps.get(key) ?? [],
		};
	};

	nodes.set(center.id, makeNode(center, 0, 'center'));
	for (const [k, d] of upResult.dists) {
		const dec = byKey.get(k);
		if (dec) nodes.set(dec.id, makeNode(dec, -d, 'upstream'));
	}
	for (const [k, d] of downResult.dists) {
		const dec = byKey.get(k);
		if (dec) nodes.set(dec.id, makeNode(dec, d, 'downstream'));
	}

	const groupLayers = (side: 'upstream' | 'downstream'): Array<{ distance: number; nodes: LocalGraphNode[] }> => {
		const buckets = new Map<number, LocalGraphNode[]>();
		for (const node of nodes.values()) {
			if (node.side !== side) continue;
			const bucket = buckets.get(node.distance) ?? [];
			bucket.push(node);
			buckets.set(node.distance, bucket);
		}
		const keys = Array.from(buckets.keys()).sort((a, b) => a - b);
		return keys.map(distance => ({
			distance,
			nodes: (buckets.get(distance) ?? []).sort((a, b) => compareNodeIds(a.decision.id, b.decision.id)),
		}));
	};

	return {
		center,
		depth,
		nodes,
		upstreamLayers: groupLayers('upstream'),
		downstreamLayers: groupLayers('downstream'),
		edges,
		hiddenUpstreamCount: upResult.hiddenCount,
		hiddenDownstreamCount: downResult.hiddenCount,
	};
}
