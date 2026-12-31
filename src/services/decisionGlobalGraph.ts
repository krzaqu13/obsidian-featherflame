import type { Decision } from '../models/Decision';
import {
	computeSupersededMap,
	findDecisionById,
	findDecisionDependencyCycles,
} from './openQuestionsLogic';
import { normalizeDecisionKey } from './decisionImpact';

export interface GlobalGraphLayoutConstants {
	nodeWidth: number;
	nodeGapX: number;
	levelGapY: number;
	componentGapX: number;
	componentGapY: number;
	maxRowWidth: number;
	padding: number;
}

export const GLOBAL_GRAPH_LAYOUT: GlobalGraphLayoutConstants = {
	nodeWidth: 248,
	nodeGapX: 52,
	levelGapY: 136,
	componentGapX: 96,
	componentGapY: 96,
	maxRowWidth: 1680,
	padding: 40,
};

export interface GlobalGraphNode {
	decision: Decision;
	/** Topological depth inside its connected component (never rendered as a band). */
	level: number;
	x: number;
	y: number;
	componentIndex: number;
	isRoot: boolean;
	isLeaf: boolean;
	isSuperseded: boolean;
	supersededBy: string[];
	inCycle: boolean;
	missingDepIds: string[];
	parentIds: string[];
	childIds: string[];
}

export interface GlobalGraphEdge {
	/** Edge direction follows dependency flow: prerequisite -> dependent. */
	fromId: string;
	toId: string;
	isBackEdge: boolean;
}

export interface GlobalGraphModel {
	nodes: GlobalGraphNode[];
	nodeMap: Map<string, GlobalGraphNode>;
	standalone: GlobalGraphNode[];
	edges: GlobalGraphEdge[];
	canvasWidth: number;
	canvasHeight: number;
}

export interface ConnectedChain {
	upstreamIds: Set<string>;
	downstreamIds: Set<string>;
	edgeKeys: Set<string>;
}

const compareIds = (a: string, b: string): number => a.localeCompare(b, undefined, { numeric: true });
export const globalEdgeKey = (fromId: string, toId: string): string =>
	`${normalizeDecisionKey(fromId)}->${normalizeDecisionKey(toId)}`;

/**
 * Pure read-only global tree/DAG layout for all visible decisions.
 * Positions decision trees loosely with no distance-band headers or dividers.
 */
export function buildGlobalDecisionGraph(
	visibleDecisions: readonly Decision[],
	allDecisions: readonly Decision[] = visibleDecisions,
	cfg: GlobalGraphLayoutConstants = GLOBAL_GRAPH_LAYOUT,
): GlobalGraphModel {
	const supersededMap = computeSupersededMap(allDecisions);
	const cycleNodeKeys = new Set<string>();
	for (const cycle of findDecisionDependencyCycles(visibleDecisions)) {
		for (const id of cycle) cycleNodeKeys.add(normalizeDecisionKey(id));
	}

	const byKey = new Map<string, Decision>();
	const parentIdsByKey = new Map<string, string[]>();
	const childIdsByKey = new Map<string, string[]>();
	const missingDeps = new Map<string, string[]>();
	const edges: GlobalGraphEdge[] = [];
	const edgeSeen = new Set<string>();

	for (const d of visibleDecisions) {
		const key = normalizeDecisionKey(d.id);
		byKey.set(key, d);
		parentIdsByKey.set(key, []);
		childIdsByKey.set(key, []);
	}

	for (const d of visibleDecisions) {
		const key = normalizeDecisionKey(d.id);
		const misses: string[] = [];
		for (const rawDep of d.dependsOn) {
			const globalTarget = findDecisionById(allDecisions, rawDep);
			if (!globalTarget) {
				if (rawDep.trim()) misses.push(rawDep.trim());
				continue;
			}
			const tKey = normalizeDecisionKey(globalTarget.id);
			if (tKey === key) continue;
			const visibleTarget = byKey.get(tKey);
			if (!visibleTarget) continue;
			const ek = globalEdgeKey(visibleTarget.id, d.id);
			if (edgeSeen.has(ek)) continue;
			edgeSeen.add(ek);
			edges.push({ fromId: visibleTarget.id, toId: d.id, isBackEdge: false });
			parentIdsByKey.get(key)!.push(visibleTarget.id);
			childIdsByKey.get(tKey)!.push(d.id);
		}
		if (misses.length > 0) missingDeps.set(key, misses);
	}
	for (const list of parentIdsByKey.values()) list.sort(compareIds);
	for (const list of childIdsByKey.values()) list.sort(compareIds);

	const makeNode = (dec: Decision, componentIndex: number): GlobalGraphNode => {
		const key = normalizeDecisionKey(dec.id);
		const parents = parentIdsByKey.get(key) ?? [];
		const children = childIdsByKey.get(key) ?? [];
		const supersededBy = supersededMap.get(dec.id) ?? [];
		return {
			decision: dec,
			level: 0,
			x: 0,
			y: 0,
			componentIndex,
			isRoot: parents.length === 0,
			isLeaf: children.length === 0,
			isSuperseded: supersededBy.length > 0,
			supersededBy,
			inCycle: cycleNodeKeys.has(key),
			missingDepIds: missingDeps.get(key) ?? [],
			parentIds: parents,
			childIds: children,
		};
	};

	const standalone: GlobalGraphNode[] = [];
	const connectedKeys = new Set<string>();
	for (const d of visibleDecisions) {
		const key = normalizeDecisionKey(d.id);
		if ((parentIdsByKey.get(key)?.length ?? 0) > 0 || (childIdsByKey.get(key)?.length ?? 0) > 0) {
			connectedKeys.add(key);
		} else {
			standalone.push(makeNode(d, -1));
		}
	}
	standalone.sort((a, b) => compareIds(a.decision.id, b.decision.id));

	// Split connected nodes into weakly connected components (independent trees/DAGs).
	const visited = new Set<string>();
	const components: string[][] = [];
	for (const key of Array.from(connectedKeys).sort(compareIds)) {
		if (visited.has(key)) continue;
		const comp: string[] = [];
		const queue = [key];
		visited.add(key);
		while (queue.length > 0) {
			const cur = queue.shift()!;
			comp.push(cur);
			for (const id of [...(parentIdsByKey.get(cur) ?? []), ...(childIdsByKey.get(cur) ?? [])]) {
				const nk = normalizeDecisionKey(id);
				if (!visited.has(nk) && connectedKeys.has(nk)) {
					visited.add(nk);
					queue.push(nk);
				}
			}
		}
		components.push(comp.sort(compareIds));
	}
	components.sort((a, b) => (b.length - a.length) || compareIds(a[0] ?? '', b[0] ?? ''));

	const allNodes: GlobalGraphNode[] = [];
	const nodeMap = new Map<string, GlobalGraphNode>();
	const placed: Array<{ nodes: GlobalGraphNode[]; width: number; height: number }> = [];
	const pitchX = cfg.nodeWidth + cfg.nodeGapX;

	components.forEach((compKeys, compIdx) => {
		const compSet = new Set(compKeys);
		const levelByKey = new Map<string, number>();
		const inDegree = new Map<string, number>();
		for (const k of compKeys) {
			levelByKey.set(k, 0);
			inDegree.set(k, (parentIdsByKey.get(k) ?? []).filter(id => compSet.has(normalizeDecisionKey(id))).length);
		}

		const roots = compKeys.filter(k => (inDegree.get(k) ?? 0) === 0);
		if (roots.length === 0 && compKeys[0] !== undefined) roots.push(compKeys[0]);

		const queue = [...roots];
		const relaxed = new Map<string, number>();
		while (queue.length > 0) {
			const cur = queue.shift()!;
			const nextLevel = (levelByKey.get(cur) ?? 0) + 1;
			for (const cid of childIdsByKey.get(cur) ?? []) {
				const ck = normalizeDecisionKey(cid);
				if (!compSet.has(ck)) continue;
				if (nextLevel > (levelByKey.get(ck) ?? 0) && (relaxed.get(ck) ?? 0) < compKeys.length) {
					levelByKey.set(ck, nextLevel);
					relaxed.set(ck, (relaxed.get(ck) ?? 0) + 1);
					queue.push(ck);
				}
			}
		}

		const layers = new Map<number, string[]>();
		let maxLevel = 0;
		for (const k of compKeys) {
			const lvl = levelByKey.get(k) ?? 0;
			if (lvl > maxLevel) maxLevel = lvl;
			const bucket = layers.get(lvl) ?? [];
			bucket.push(k);
			layers.set(lvl, bucket);
		}

		const localX = new Map<string, number>();
		for (let lvl = 0; lvl <= maxLevel; lvl++) {
			const bucket = (layers.get(lvl) ?? []).sort(compareIds);
			layers.set(lvl, bucket);
			const start = -(bucket.length * cfg.nodeWidth + Math.max(0, bucket.length - 1) * cfg.nodeGapX) / 2;
			bucket.forEach((k, i) => localX.set(k, start + i * pitchX));
		}

		const packRow = (keys: string[], neighborMap: Map<string, string[]>) => {
			if (keys.length === 0) return;
			const targets = new Map<string, number>();
			for (const k of keys) {
				const xs = (neighborMap.get(k) ?? [])
					.map(id => localX.get(normalizeDecisionKey(id)))
					.filter((v): v is number => v !== undefined);
				targets.set(k, xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : (localX.get(k) ?? 0));
			}
			keys.sort((a, b) => ((targets.get(a) ?? 0) - (targets.get(b) ?? 0)) || compareIds(a, b));
			const xs = keys.map(k => targets.get(k) ?? 0);
			for (let i = 1; i < xs.length; i++) {
				const prev = xs[i - 1] ?? 0;
				if ((xs[i] ?? 0) < prev + pitchX) xs[i] = prev + pitchX;
			}
			const desiredAvg = keys.reduce((s, k) => s + (targets.get(k) ?? 0), 0) / keys.length;
			const actualAvg = xs.reduce((s, x) => s + x, 0) / xs.length;
			const shift = desiredAvg - actualAvg;
			keys.forEach((k, i) => localX.set(k, (xs[i] ?? 0) + shift));
		};

		for (let pass = 0; pass < 2; pass++) {
			for (let lvl = 1; lvl <= maxLevel; lvl++) packRow(layers.get(lvl) ?? [], parentIdsByKey);
			for (let lvl = maxLevel - 1; lvl >= 0; lvl--) packRow(layers.get(lvl) ?? [], childIdsByKey);
		}

		let minX = Number.POSITIVE_INFINITY;
		let maxX = Number.NEGATIVE_INFINITY;
		for (const k of compKeys) {
			const x = localX.get(k) ?? 0;
			if (x < minX) minX = x;
			if (x + cfg.nodeWidth > maxX) maxX = x + cfg.nodeWidth;
		}
		if (!Number.isFinite(minX)) {
			minX = 0;
			maxX = cfg.nodeWidth;
		}

		const compNodes = compKeys.map(k => {
			const node = makeNode(byKey.get(k)!, compIdx);
			node.level = levelByKey.get(k) ?? 0;
			node.x = (localX.get(k) ?? 0) - minX;
			node.y = node.level * cfg.levelGapY;
			return node;
		});
		placed.push({
			nodes: compNodes,
			width: Math.max(cfg.nodeWidth, maxX - minX),
			height: (maxLevel + 1) * cfg.levelGapY,
		});
	});

	let cursorX = cfg.padding;
	let cursorY = cfg.padding;
	let rowHeight = 0;
	let totalWidth = cfg.padding * 2;
	let totalHeight = cfg.padding * 2;

	for (const comp of placed) {
		if (cursorX > cfg.padding && cursorX + comp.width + cfg.padding > cfg.maxRowWidth) {
			cursorX = cfg.padding;
			cursorY += rowHeight + cfg.componentGapY;
			rowHeight = 0;
		}
		for (const node of comp.nodes) {
			node.x = Math.round(node.x + cursorX);
			node.y = Math.round(node.y + cursorY);
			allNodes.push(node);
			nodeMap.set(normalizeDecisionKey(node.decision.id), node);
		}
		cursorX += comp.width + cfg.componentGapX;
		totalWidth = Math.max(totalWidth, cursorX - cfg.componentGapX + cfg.padding);
		rowHeight = Math.max(rowHeight, comp.height);
		totalHeight = Math.max(totalHeight, cursorY + comp.height + cfg.padding);
	}

	for (const edge of edges) {
		const fromNode = nodeMap.get(normalizeDecisionKey(edge.fromId));
		const toNode = nodeMap.get(normalizeDecisionKey(edge.toId));
		if (fromNode && toNode && toNode.level <= fromNode.level) edge.isBackEdge = true;
	}

	return {
		nodes: allNodes,
		nodeMap,
		standalone,
		edges,
		canvasWidth: Math.ceil(totalWidth),
		canvasHeight: Math.ceil(totalHeight),
	};
}

/** Collects full upstream ancestor chain and downstream descendant chain for highlighting. */
export function collectConnectedChain(activeId: string, edges: GlobalGraphEdge[]): ConnectedChain {
	const startKey = normalizeDecisionKey(activeId);
	const upstreamIds = new Set<string>();
	const downstreamIds = new Set<string>();
	const edgeKeys = new Set<string>();
	const upAdj = new Map<string, GlobalGraphEdge[]>();
	const downAdj = new Map<string, GlobalGraphEdge[]>();

	for (const e of edges) {
		const fk = normalizeDecisionKey(e.fromId);
		const tk = normalizeDecisionKey(e.toId);
		const down = downAdj.get(fk) ?? [];
		down.push(e);
		downAdj.set(fk, down);
		const up = upAdj.get(tk) ?? [];
		up.push(e);
		upAdj.set(tk, up);
	}

	const walk = (adj: Map<string, GlobalGraphEdge[]>, visited: Set<string>, nextId: (e: GlobalGraphEdge) => string) => {
		const stack = [startKey];
		while (stack.length > 0) {
			const cur = stack.pop()!;
			for (const e of adj.get(cur) ?? []) {
				edgeKeys.add(globalEdgeKey(e.fromId, e.toId));
				const nk = normalizeDecisionKey(nextId(e));
				if (nk === startKey || visited.has(nk)) continue;
				visited.add(nk);
				stack.push(nk);
			}
		}
	};

	walk(upAdj, upstreamIds, e => e.fromId);
	walk(downAdj, downstreamIds, e => e.toId);
	return { upstreamIds, downstreamIds, edgeKeys };
}
