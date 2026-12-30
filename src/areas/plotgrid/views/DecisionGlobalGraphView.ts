import { setIcon } from 'obsidian';
import { DECISION_STATUS_LABELS } from '../../../models/Decision';
import {
	buildGlobalDecisionGraph,
	collectConnectedChain,
	GLOBAL_GRAPH_LAYOUT,
	globalEdgeKey,
	type GlobalGraphModel,
	type GlobalGraphNode,
} from '../../../services/decisionGlobalGraph';
import { normalizeDecisionKey } from '../../../services/decisionImpact';
import { createButton } from '../../../ui/button';
import type { PlotGridState } from '../state/PlotGridState';
import type { PlotGridDecisionsViewCallbacks } from './PlotGridDecisionsView';

const SVG_NS = 'http://www.w3.org/2000/svg';

function createArrowMarker(defs: SVGDefsElement, id: string, cls: string): void {
	const marker = document.createElementNS(SVG_NS, 'marker');
	marker.setAttribute('id', id);
	marker.setAttribute('viewBox', '0 0 10 10');
	marker.setAttribute('refX', '8.5');
	marker.setAttribute('refY', '5');
	marker.setAttribute('markerWidth', '7');
	marker.setAttribute('markerHeight', '7');
	marker.setAttribute('orient', 'auto-start-reverse');
	const path = document.createElementNS(SVG_NS, 'path');
	path.setAttribute('d', 'M 0 1 L 9 5 L 0 9 z');
	path.setAttribute('class', cls);
	marker.appendChild(path);
	defs.appendChild(marker);
}

/**
 * Gently adjusts Y positions of nodes per visual component row based on real
 * rendered card heights so long questions never overlap the level below.
 */
function reflowComponentHeights(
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

function drawGlobalEdges(
	canvas: HTMLElement,
	svg: SVGSVGElement,
	model: GlobalGraphModel,
	nodeEls: Map<string, HTMLElement>,
	activeId: string | null,
): void {
	const width = Math.max(model.canvasWidth, canvas.scrollWidth);
	const height = Math.max(model.canvasHeight, canvas.scrollHeight);
	svg.setAttribute('width', String(width));
	svg.setAttribute('height', String(height));
	svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
	while (svg.firstChild) svg.removeChild(svg.firstChild);

	const defs = document.createElementNS(SVG_NS, 'defs');
	createArrowMarker(defs, 'ff-dgg-arrow-default', 'ff-dgg-arrow is-default');
	createArrowMarker(defs, 'ff-dgg-arrow-up', 'ff-dgg-arrow is-upstream');
	createArrowMarker(defs, 'ff-dgg-arrow-down', 'ff-dgg-arrow is-downstream');
	createArrowMarker(defs, 'ff-dgg-arrow-cycle', 'ff-dgg-arrow is-cycle');
	svg.appendChild(defs);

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
		let markerId = edge.isBackEdge ? 'ff-dgg-arrow-cycle' : 'ff-dgg-arrow-default';

		if (edge.isBackEdge) classes.push('is-cycle');

		if (chain && activeKey) {
			if (chain.edgeKeys.has(ek)) {
				const isUp = fk !== activeKey && (chain.upstreamIds.has(fk) || tk === activeKey);
				classes.push(isUp ? 'is-upstream' : 'is-downstream', 'is-active');
				markerId = isUp ? 'ff-dgg-arrow-up' : 'ff-dgg-arrow-down';
			} else {
				classes.push('is-dim');
			}
		}

		const path = document.createElementNS(SVG_NS, 'path');
		path.setAttribute('d', d);
		path.setAttribute('data-edge-key', ek);
		path.setAttribute('class', classes.join(' '));
		path.setAttribute('marker-end', `url(#${markerId})`);
		svg.appendChild(path);
	}
}

/**
 * Renders the global decision graph: all visible decisions arranged loosely
 * in top-to-bottom trees with NO rigid distance-band headers or dividers.
 */
export function renderDecisionGlobalGraphView(
	host: HTMLElement,
	state: PlotGridState,
	visibleDecisions: PlotGridState['data']['decisions'],
	callbacks: PlotGridDecisionsViewCallbacks,
	rerender: () => void,
): void {
	const root = host.createDiv('ff-dgg-root');
	const allDecisions = state.data.decisions;

	if (visibleDecisions.length === 0) {
		root.createDiv({
			cls: 'ff-pg-decisions-empty',
			text: allDecisions.length === 0
				? 'No decisions yet. Use “+ New decision” to create one.'
				: 'No decisions match the filter.',
		});
		return;
	}

	const model = buildGlobalDecisionGraph(visibleDecisions, allDecisions);

	// Minimal, quiet meta bar (counts + highlight legend) — no bands on the graph itself.
	const bar = root.createDiv('ff-dgg-bar');
	bar.createSpan({
		cls: 'ff-dgg-summary',
		text: `${model.nodes.length} linked · ${model.edges.length} links${model.standalone.length > 0 ? ` · ${model.standalone.length} standalone` : ''}`,
	});
	const legend = bar.createDiv('ff-dgg-legend');
	const upLeg = legend.createSpan({ cls: 'ff-dgg-legend-item is-upstream' });
	upLeg.createSpan({ cls: 'ff-dgg-legend-dot' });
	upLeg.createSpan({ text: 'Upstream' });
	const downLeg = legend.createSpan({ cls: 'ff-dgg-legend-item is-downstream' });
	downLeg.createSpan({ cls: 'ff-dgg-legend-dot' });
	downLeg.createSpan({ text: 'Downstream' });

	const jumpToLocal = (decisionId: string) => {
		state.decisionsLocalCenterId = decisionId;
		state.decisionsLocalPinnedId = null;
		state.decisionsViewMode = 'local';
		callbacks.onOpenDecision(decisionId);
		rerender();
	};

	const nodeEls = new Map<string, HTMLElement>();

	const makeCard = (parent: HTMLElement, node: GlobalGraphNode, positioned: boolean): HTMLElement => {
		const isSelected = state.selection?.kind === 'decision' && state.selection.decisionId === node.decision.id;
		const cls = [
			'ff-pg-decision-node',
			'ff-dlg-node',
			'ff-dgg-node',
			`is-${node.decision.status}`,
			isSelected ? 'is-selected' : '',
			node.isRoot && positioned ? 'is-root' : '',
			node.isSuperseded ? 'is-superseded' : '',
			node.inCycle ? 'is-in-cycle' : '',
		].filter(Boolean).join(' ');

		const card = parent.createDiv(cls);
		card.dataset.nodeId = node.decision.id;
		card.setAttr('title', node.decision.question);

		if (positioned) {
			card.setCssProps({
				left: `${node.x}px`,
				top: `${node.y}px`,
				width: `${GLOBAL_GRAPH_LAYOUT.nodeWidth}px`,
			});
		}

		card.addEventListener('click', (e) => {
			if ((e.target as HTMLElement | null)?.closest('button')) return;
			e.stopPropagation();
			state.decisionsGlobalPinnedId = node.decision.id;
			callbacks.onOpenDecision(node.decision.id);
		});
		card.addEventListener('dblclick', (e) => {
			if ((e.target as HTMLElement | null)?.closest('button')) return;
			e.stopPropagation();
			jumpToLocal(node.decision.id);
		});

		const head = card.createDiv('ff-dlg-node-head');
		head.createEl('strong', { text: `#${node.decision.id}` });
		head.createSpan({
			cls: `ff-pg-decision-status is-${node.decision.status}`,
			text: DECISION_STATUS_LABELS[node.decision.status],
		});
		if (node.inCycle) {
			head.createSpan({ cls: 'ff-dlg-warn-badge', text: 'cycle' });
		}

		const actions = head.createDiv('ff-dlg-node-actions');
		const localBtn = createButton(actions, 'base', {
			cls: 'ff-pg-inline-action-btn is-icon-only',
			title: 'Open in Local graph',
			attr: { 'aria-label': `Open #${node.decision.id} in Local graph` },
		});
		setIcon(localBtn, 'crosshair');
		localBtn.addEventListener('click', (e) => {
			e.stopPropagation();
			jumpToLocal(node.decision.id);
		});
		const editBtn = createButton(actions, 'base', {
			cls: 'ff-pg-inline-action-btn is-icon-only',
			title: 'Edit decision',
			attr: { 'aria-label': `Edit #${node.decision.id}` },
		});
		setIcon(editBtn, 'pencil');
		editBtn.addEventListener('click', (e) => {
			e.stopPropagation();
			callbacks.onEditDecision(node.decision.filePath);
		});

		card.createDiv({ cls: 'ff-dlg-node-question', text: node.decision.question });

		const footParts: string[] = [];
		if (node.isSuperseded) footParts.push(`superseded by #${node.supersededBy.join(', #')}`);
		if (node.missingDepIds.length > 0) footParts.push(`missing: ${node.missingDepIds.map(i => `#${i}`).join(', ')}`);
		if (footParts.length > 0) {
			card.createDiv({ cls: 'ff-dlg-node-foot', text: footParts.join(' · ') });
		}

		nodeEls.set(normalizeDecisionKey(node.decision.id), card);
		return card;
	};

	let stage: HTMLElement | null = null;
	let canvas: HTMLElement | null = null;
	let svg: SVGSVGElement | null = null;

	const applyHighlight = (activeId: string | null, isPinned = false) => {
		if (!stage || !canvas || !svg) return;
		const activeKey = activeId ? normalizeDecisionKey(activeId) : null;
		if (!activeKey || !nodeEls.has(activeKey)) {
			stage.removeClass('has-hover');
			for (const el of nodeEls.values()) {
				el.removeClass('is-hover-active', 'is-hover-upstream', 'is-hover-downstream', 'is-pinned');
			}
			drawGlobalEdges(canvas, svg, model, nodeEls, null);
			return;
		}
		stage.addClass('has-hover');
		const chain = collectConnectedChain(activeId!, model.edges);
		for (const [key, el] of nodeEls) {
			el.toggleClass('is-hover-active', key === activeKey);
			el.toggleClass('is-hover-upstream', key !== activeKey && chain.upstreamIds.has(key));
			el.toggleClass('is-hover-downstream', key !== activeKey && chain.downstreamIds.has(key));
			el.toggleClass('is-pinned', isPinned && key === activeKey);
		}
		drawGlobalEdges(canvas, svg, model, nodeEls, activeId);
	};

	if (model.nodes.length > 0) {
		stage = root.createDiv('ff-dgg-stage');
		canvas = stage.createDiv('ff-dgg-canvas');
		canvas.setCssProps({
			width: `${model.canvasWidth}px`,
			height: `${model.canvasHeight}px`,
		});

		svg = document.createElementNS(SVG_NS, 'svg');
		svg.setAttribute('class', 'ff-dgg-svg');
		canvas.appendChild(svg);

		for (const node of model.nodes) {
			const el = makeCard(canvas, node, true);
			el.addEventListener('mouseenter', () => {
				if (state.decisionsGlobalPinnedId) return;
				applyHighlight(node.decision.id, false);
			});
			el.addEventListener('mouseleave', () => {
				if (state.decisionsGlobalPinnedId) return;
				applyHighlight(null, false);
			});
		}

		stage.addEventListener('click', (e) => {
			if ((e.target as HTMLElement | null)?.closest('.ff-dgg-node, button')) return;
			if (!state.decisionsGlobalPinnedId) return;
			state.decisionsGlobalPinnedId = null;
			applyHighlight(null, false);
		});

		requestAnimationFrame(() => {
			if (!canvas || !svg || !canvas.isConnected) return;
			reflowComponentHeights(canvas, model, nodeEls);
			const pinned = state.decisionsGlobalPinnedId && nodeEls.has(normalizeDecisionKey(state.decisionsGlobalPinnedId))
				? state.decisionsGlobalPinnedId
				: null;
			if (!pinned) state.decisionsGlobalPinnedId = null;
			applyHighlight(pinned, Boolean(pinned));
		});
	}

	if (model.standalone.length > 0) {
		const standaloneWrap = root.createDiv('ff-dgg-standalone');
		standaloneWrap.createDiv({
			cls: 'ff-dgg-standalone-label',
			text: `Standalone decisions (${model.standalone.length})`,
		});
		const grid = standaloneWrap.createDiv('ff-dgg-standalone-grid');
		for (const node of model.standalone) {
			makeCard(grid, node, false);
		}
	}
}
