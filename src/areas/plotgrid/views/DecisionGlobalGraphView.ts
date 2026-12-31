import { setIcon } from 'obsidian';
import { DECISION_STATUS_LABELS } from '../../../models/Decision';
import {
	buildGlobalDecisionGraph,
	collectConnectedChain,
	GLOBAL_GRAPH_LAYOUT,
	type GlobalGraphNode,
} from '../../../services/decisionGlobalGraph';
import { normalizeDecisionKey } from '../../../services/decisionImpact';
import { createButton } from '../../../ui/button';
import type { PlotGridState } from '../state/PlotGridState';
import type { PlotGridDecisionsViewCallbacks } from './PlotGridDecisionsView';
import { drawGlobalEdges, reflowComponentHeights } from './decisionGlobalGraphEdges';

const SVG_NS = 'http://www.w3.org/2000/svg';
const ZOOM_MIN = 0.35;
const ZOOM_MAX = 1.8;
const ZOOM_STEP = 0.15;

function clampZoom(z: number): number {
	return Math.round(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z)) * 100) / 100;
}

/**
 * Renders the global decision graph: all decisions arranged loosely in
 * top-to-bottom trees with NO rigid distance-band headers, smooth curved
 * connectors (no arrowheads), zoom controls, and in-place filter highlighting.
 */
export function renderDecisionGlobalGraphView(
	host: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridDecisionsViewCallbacks,
	rerender: () => void,
	matchingIds?: Set<string>,
	hasActiveFilter = false,
): void {
	const root = host.createDiv('ff-dgg-root');
	const allDecisions = state.readGridView().data.decisions;

	if (allDecisions.length === 0) {
		root.createDiv({
			cls: 'ff-pg-decisions-empty',
			text: 'No decisions yet. Use “+ New decision” to create one.',
		});
		return;
	}

	const activeMatches = matchingIds ?? new Set(allDecisions.map(d => d.id));
	// Always build the full graph so filters highlight matching decisions in place without breaking the tree.
	const model = buildGlobalDecisionGraph(allDecisions, allDecisions);

	const bar = root.createDiv('ff-dgg-bar');
	const matchCount = hasActiveFilter ? activeMatches.size : allDecisions.length;
	const summaryText = hasActiveFilter
		? `${matchCount} matching · ${model.nodes.length} linked · ${model.edges.length} links${model.standalone.length > 0 ? ` · ${model.standalone.length} standalone` : ''}`
		: `${model.nodes.length} linked · ${model.edges.length} links${model.standalone.length > 0 ? ` · ${model.standalone.length} standalone` : ''}`;
	bar.createSpan({ cls: 'ff-dgg-summary', text: summaryText });

	const rightControls = bar.createDiv('ff-dgg-bar-right');
	const legend = rightControls.createDiv('ff-dgg-legend');
	const upLeg = legend.createSpan({ cls: 'ff-dgg-legend-item is-upstream' });
	upLeg.createSpan({ cls: 'ff-dgg-legend-dot' });
	upLeg.createSpan({ text: 'Upstream' });
	const downLeg = legend.createSpan({ cls: 'ff-dgg-legend-item is-downstream' });
	downLeg.createSpan({ cls: 'ff-dgg-legend-dot' });
	downLeg.createSpan({ text: 'Downstream' });

	const zoomGroup = rightControls.createDiv('ff-dgg-zoom');
	const zoomOutBtn = createButton(zoomGroup, 'base', {
		cls: 'ff-pg-inline-action-btn is-icon-only',
		title: 'Zoom out',
		attr: { 'aria-label': 'Zoom out' },
	});
	setIcon(zoomOutBtn, 'zoom-out');
	const zoomResetBtn = createButton(zoomGroup, 'base', {
		cls: 'ff-pg-pill-btn ff-dgg-zoom-val',
		text: `${Math.round(clampZoom(state.readDecisionView().decisionsGlobalZoom) * 100)}%`,
		title: 'Reset zoom to 100%',
	});
	const zoomInBtn = createButton(zoomGroup, 'base', {
		cls: 'ff-pg-inline-action-btn is-icon-only',
		title: 'Zoom in',
		attr: { 'aria-label': 'Zoom in' },
	});
	setIcon(zoomInBtn, 'zoom-in');

	const jumpToLocal = (decisionId: string) => {
		state.setDecisionsLocalCenter(decisionId);
		state.setDecisionsLocalPinned(null);
		state.setDecisionsViewMode('local');
		callbacks.onOpenDecision(decisionId);
		rerender();
	};

	const nodeEls = new Map<string, HTMLElement>();

	const makeCard = (parent: HTMLElement, node: GlobalGraphNode, positioned: boolean): HTMLElement => {
		const selection = state.readNavigation().selection;
		const isSelected = selection?.kind === 'decision' && selection.decisionId === node.decision.id;
		const isFilterDim = hasActiveFilter && !activeMatches.has(node.decision.id);
		const cls = [
			'ff-pg-decision-node',
			'ff-dlg-node',
			'ff-dgg-node',
			`is-${node.decision.status}`,
			isSelected ? 'is-selected' : '',
			node.isRoot && positioned ? 'is-root' : '',
			node.isSuperseded ? 'is-superseded' : '',
			node.inCycle ? 'is-in-cycle' : '',
			isFilterDim ? 'is-filter-dim' : '',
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
			state.setDecisionsGlobalPinned(node.decision.id);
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
	let sizer: HTMLElement | null = null;
	let canvas: HTMLElement | null = null;
	let svg: SVGSVGElement | null = null;

	const applyZoom = (next: number) => {
		const z = clampZoom(next);
		state.setDecisionsGlobalZoom(z);
		zoomResetBtn.setText(`${Math.round(z * 100)}%`);
		if (!sizer || !canvas) return;
		sizer.setCssProps({
			width: `${Math.ceil(model.canvasWidth * z)}px`,
			height: `${Math.ceil(model.canvasHeight * z)}px`,
		});
		canvas.setCssProps({
			transform: `scale(${z})`,
		});
	};

	zoomOutBtn.addEventListener('click', () => applyZoom(state.readDecisionView().decisionsGlobalZoom - ZOOM_STEP));
	zoomInBtn.addEventListener('click', () => applyZoom(state.readDecisionView().decisionsGlobalZoom + ZOOM_STEP));
	zoomResetBtn.addEventListener('click', () => applyZoom(1));

	const applyHighlight = (activeId: string | null, isPinned = false) => {
		if (!stage || !canvas || !svg) return;
		const activeKey = activeId ? normalizeDecisionKey(activeId) : null;
		if (!activeKey || !nodeEls.has(activeKey)) {
			stage.removeClass('has-hover');
			for (const el of nodeEls.values()) {
				el.removeClass('is-hover-active', 'is-hover-upstream', 'is-hover-downstream', 'is-pinned');
			}
			drawGlobalEdges(canvas, svg, model, nodeEls, null, activeMatches, hasActiveFilter);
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
		drawGlobalEdges(canvas, svg, model, nodeEls, activeId, activeMatches, hasActiveFilter);
	};

	if (model.nodes.length > 0) {
		stage = root.createDiv('ff-dgg-stage');
		sizer = stage.createDiv('ff-dgg-zoom-sizer');
		canvas = sizer.createDiv('ff-dgg-canvas');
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
				if (state.readDecisionView().decisionsGlobalPinnedId) return;
				applyHighlight(node.decision.id, false);
			});
			el.addEventListener('mouseleave', () => {
				if (state.readDecisionView().decisionsGlobalPinnedId) return;
				applyHighlight(null, false);
			});
		}

		stage.addEventListener('click', (e) => {
			if ((e.target as HTMLElement | null)?.closest('.ff-dgg-node, button')) return;
			if (!state.readDecisionView().decisionsGlobalPinnedId) return;
			state.setDecisionsGlobalPinned(null);
			applyHighlight(null, false);
		});

		stage.addEventListener('wheel', (e) => {
			if (!e.ctrlKey && !e.metaKey) return;
			e.preventDefault();
			applyZoom(state.readDecisionView().decisionsGlobalZoom + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP));
		}, { passive: false });

		applyZoom(state.readDecisionView().decisionsGlobalZoom);

		requestAnimationFrame(() => {
			if (!canvas || !svg || !canvas.isConnected) return;
			reflowComponentHeights(canvas, model, nodeEls);
			applyZoom(state.readDecisionView().decisionsGlobalZoom);
			const pinnedId = state.readDecisionView().decisionsGlobalPinnedId;
			const pinned = pinnedId && nodeEls.has(normalizeDecisionKey(pinnedId))
				? pinnedId
				: null;
			if (!pinned) state.setDecisionsGlobalPinned(null);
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
