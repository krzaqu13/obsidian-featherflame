import {
	collectConnectedChain,
	GLOBAL_GRAPH_LAYOUT,
	globalEdgeKey,
	type GlobalGraphModel,
	type GlobalGraphNode,
} from '../../../services/decisionGlobalGraph';
import { normalizeDecisionKey } from '../../../services/decisionImpact';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Gently adjusts Y positions of nodes per visual component based on real
 * rendered card heights so long questions never overlap the level below.
 */
export function reflowComponentHeights(
	canvas: HTMLElement,
	model: GlobalGraphModel,
	nodeEls: Map<string, HTMLElement>,
): void {
	const byComp = new Map<number, GlobalGraphNode[]>();
	for (const node of model.nodes) {
		const list = byComp.get(node.componentIndex) ?? [];
		list.push(node);
		byComp.set(node.componentIndex, list);
	}

	const levelVerticalGap = 56;
	let maxBottom = 0;

	for (const compNodes of byComp.values()) {
		const minY = Math.min(...compNodes.map(n => n.y));
		const levels = new Map<number, GlobalGraphNode[]>();
		for (const n of compNodes) {
			const bucket = levels.get(n.level) ?? [];
			bucket.push(n);
			levels.set(n.level, bucket);
		}
		const sortedLevels = Array.from(levels.keys()).sort((a, b) => a - b);
		let cursorY = minY;
		for (const lvl of sortedLevels) {
			const bucket = levels.get(lvl)!;
			let tallest = 0;
			for (const n of bucket) {
				const el = nodeEls.get(normalizeDecisionKey(n.decision.id));
				const h = el ? el.offsetHeight : 80;
				if (h > tallest) tallest = h;
				n.y = cursorY;
				if (el) el.setCssProps({ top: `${cursorY}px` });
			}
			cursorY += tallest + levelVerticalGap;
		}
		if (cursorY > maxBottom) maxBottom = cursorY;
	}

	if (maxBottom > 0) {
		const desiredHeight = Math.ceil(maxBottom + GLOBAL_GRAPH_LAYOUT.padding);
		if (desiredHeight > model.canvasHeight) {
			model.canvasHeight = desiredHeight;
			canvas.setCssProps({ height: `${desiredHeight}px` });
		}
	}
}

/** Draws smooth curved Bezier edges (no arrowheads) with chain/filter highlighting. */
export function drawGlobalEdges(
	canvas: HTMLElement,
	svg: SVGSVGElement,
	model: GlobalGraphModel,
	nodeEls: Map<string, HTMLElement>,
	activeId: string | null,
	matchingIds: Set<string>,
	hasActiveFilter: boolean,
): void {
	const width = Math.max(model.canvasWidth, canvas.scrollWidth);
	const height = Math.max(model.canvasHeight, canvas.scrollHeight);
	svg.setAttribute('width', String(width));
	svg.setAttribute('height', String(height));
	svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
	while (svg.firstChild) svg.removeChild(svg.firstChild);

	const chain = activeId ? collectConnectedChain(activeId, model.edges) : null;
	const activeKey = activeId ? normalizeDecisionKey(activeId) : null;

	for (const edge of model.edges) {
		const fk = normalizeDecisionKey(edge.fromId);
		const tk = normalizeDecisionKey(edge.toId);
		const fromNode = model.nodeMap.get(fk);
		const toNode = model.nodeMap.get(tk);
		const fromEl = nodeEls.get(fk);
		const toEl = nodeEls.get(tk);
		if (!fromNode || !toNode || !fromEl || !toEl) continue;

		const fw = fromEl.offsetWidth || GLOBAL_GRAPH_LAYOUT.nodeWidth;
		const fh = fromEl.offsetHeight || 80;
		const tw = toEl.offsetWidth || GLOBAL_GRAPH_LAYOUT.nodeWidth;
		const th = toEl.offsetHeight || 80;

		let d: string;
		if (edge.isBackEdge) {
			const x1 = fromNode.x + fw;
			const y1 = fromNode.y + fh / 2;
			const x2 = toNode.x + tw;
			const y2 = toNode.y + th / 2;
			const bend = Math.max(48, Math.abs(y1 - y2) * 0.25);
			d = `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 + bend} ${y2}, ${x2} ${y2}`;
		} else {
			const x1 = fromNode.x + fw / 2;
			const y1 = fromNode.y + fh;
			const x2 = toNode.x + tw / 2;
			const y2 = toNode.y;
			const dy = Math.max(32, Math.abs(y2 - y1) * 0.5);
			d = `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`;
		}

		const ek = globalEdgeKey(edge.fromId, edge.toId);
		const classes = ['ff-dgg-edge'];
		if (edge.isBackEdge) classes.push('is-cycle');

		if (chain && activeKey) {
			if (chain.edgeKeys.has(ek)) {
				const isUp = fk !== activeKey && (chain.upstreamIds.has(fk) || tk === activeKey);
				classes.push(isUp ? 'is-upstream' : 'is-downstream', 'is-active');
			} else {
				classes.push('is-dim');
			}
		} else if (hasActiveFilter) {
			const bothMatch = matchingIds.has(edge.fromId) && matchingIds.has(edge.toId);
			const eitherMatch = matchingIds.has(edge.fromId) || matchingIds.has(edge.toId);
			if (!eitherMatch) classes.push('is-dim');
			else if (!bothMatch) classes.push('is-filter-soft');
		}

		const path = document.createElementNS(SVG_NS, 'path');
		path.setAttribute('d', d);
		path.setAttribute('data-edge-key', ek);
		path.setAttribute('class', classes.join(' '));
		svg.appendChild(path);
	}
}
