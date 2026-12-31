import { setIcon } from 'obsidian';
import { DECISION_STATUS_LABELS } from '../../../models/Decision';
import {
	buildLocalDecisionGraph,
	pickDefaultCenterDecision,
	type LocalGraphDepth,
	type LocalGraphModel,
	type LocalGraphNode,
} from '../../../services/decisionLocalGraph';
import { createButton } from '../../../ui/button';
import type { PlotGridState } from '../state/PlotGridState';
import type { PlotGridDecisionsViewCallbacks } from './PlotGridDecisionsView';

function drawVerticalEdges(
	canvas: HTMLElement,
	svg: SVGSVGElement,
	model: LocalGraphModel,
	nodeEls: Map<string, HTMLElement>,
	activeNodeId?: string | null,
): void {
	const cRect = canvas.getBoundingClientRect();
	const width = Math.max(canvas.scrollWidth, Math.ceil(cRect.width));
	const height = Math.max(canvas.scrollHeight, Math.ceil(cRect.height));
	svg.setAttribute('width', String(width));
	svg.setAttribute('height', String(height));
	svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
	while (svg.firstChild) svg.removeChild(svg.firstChild);

	const ns = 'http://www.w3.org/2000/svg';
	for (const edge of model.edges) {
		const fromEl = nodeEls.get(edge.fromId);
		const toEl = nodeEls.get(edge.toId);
		if (!fromEl || !toEl) continue;
		const fr = fromEl.getBoundingClientRect();
		const tr = toEl.getBoundingClientRect();
		const fx = fr.left - cRect.left + canvas.scrollLeft;
		const fy = fr.top - cRect.top + canvas.scrollTop;
		const tx = tr.left - cRect.left + canvas.scrollLeft;
		const ty = tr.top - cRect.top + canvas.scrollTop;

		const x1 = fx + fr.width / 2;
		const y1 = fy + fr.height;
		const x2 = tx + tr.width / 2;
		const y2 = ty;
		const dy = Math.max(28, Math.abs(y2 - y1) * 0.5);
		const d = `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`;

		const path = document.createElementNS(ns, 'path');
		path.setAttribute('d', d);
		path.setAttribute('data-from', edge.fromId);
		path.setAttribute('data-to', edge.toId);
		const targetNode = model.nodes.get(edge.toId);
		const multiCls = targetNode && targetNode.pathCount > 1 ? ' is-multi-path' : '';
		const activeCls = activeNodeId
			? (edge.fromId === activeNodeId || edge.toId === activeNodeId ? ' is-active' : ' is-dim')
			: '';
		path.setAttribute('class', `ff-dlg-edge is-${edge.side}${multiCls}${activeCls}`);
		svg.appendChild(path);
	}
}

/** Renders the local decision impact graph (vertical layered SVG layout, Variant B). */
export function renderDecisionLocalGraphView(
	host: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridDecisionsViewCallbacks,
	rerender: () => void,
	matchingIds?: Set<string>,
	hasActiveFilter = false,
): void {
	const root = host.createDiv('ff-dlg-root');
	const decisions = state.readGridView().data.decisions;

	if (decisions.length === 0) {
		root.createDiv({
			cls: 'ff-pg-decisions-empty',
			text: 'No decisions yet. Use “+ New decision” to create one.',
		});
		return;
	}

	const selection = state.readNavigation().selection;
	const selectedId = selection?.kind === 'decision' ? selection.decisionId : null;
	const center = pickDefaultCenterDecision(decisions, state.readDecisionView().decisionsLocalCenterId ?? selectedId);
	if (!center) return;
	state.setDecisionsLocalCenter(center.id);

	const depth: LocalGraphDepth = state.readDecisionView().decisionsLocalDepth;
	const model = buildLocalDecisionGraph(center, decisions, depth);

	// Top controls bar
	const bar = root.createDiv('ff-dlg-controls');

	const centerGroup = bar.createDiv('ff-dlg-control-group');
	centerGroup.createSpan({ cls: 'ff-dlg-label', text: 'Center' });
	const selectEl = centerGroup.createEl('select', {
		cls: 'dropdown ff-dlg-select',
		attr: { 'aria-label': 'Center decision' },
	});
	const sorted = decisions.slice().sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
	for (const d of sorted) {
		const opt = selectEl.createEl('option', {
			value: d.id,
			text: `#${d.id} — ${d.question.slice(0, 48)}${d.question.length > 48 ? '…' : ''}`,
		});
		if (d.id === center.id) opt.selected = true;
	}
	selectEl.addEventListener('change', () => {
		state.setDecisionsLocalCenter(selectEl.value);
		state.setDecisionsLocalPinned(null);
		callbacks.onOpenDecision(selectEl.value);
	});

	const depthGroup = bar.createDiv('ff-dlg-control-group');
	depthGroup.createSpan({ cls: 'ff-dlg-label', text: 'Depth' });
	const depthPills = depthGroup.createDiv('ff-pg-arc-defs-filters');
	for (const [val, label] of [
		[1, '1 step'],
		[2, '2 steps'],
		['all', 'All'],
	] as const) {
		const btn = createButton(depthPills, 'base', {
			cls: `ff-pg-pill-btn${depth === val ? ' is-active' : ''}`,
			text: label,
		});
		btn.addEventListener('click', () => {
			state.setDecisionsLocalDepth(val);
			rerender();
		});
	}

	if (model.hiddenUpstreamCount > 0 || model.hiddenDownstreamCount > 0) {
		const infoGroup = bar.createDiv('ff-dlg-control-group ff-dlg-meta');
		infoGroup.createSpan({
			cls: 'ff-dlg-hidden-note',
			text: `Hidden: ↑${model.hiddenUpstreamCount} / ↓${model.hiddenDownstreamCount}`,
		});
	}

	const stage = root.createDiv('ff-dlg-stage');
	const canvas = stage.createDiv('ff-dlg-canvas ff-dlg-vertical');
	const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	svg.setAttribute('class', 'ff-dlg-svg');
	canvas.appendChild(svg);

	const nodeEls = new Map<string, HTMLElement>();

	const makeCard = (parent: HTMLElement, node: LocalGraphNode): HTMLElement => {
		const selection = state.readNavigation().selection;
		const isSelected = selection?.kind === 'decision' && selection.decisionId === node.decision.id;
		const isCenter = node.side === 'center';
		const isMulti = node.pathCount > 1;
		const isFilterDim = hasActiveFilter && matchingIds !== undefined && !matchingIds.has(node.decision.id);
		const cls = [
			'ff-pg-decision-node',
			'ff-dlg-node',
			`is-${node.decision.status}`,
			`is-side-${node.side}`,
			isCenter ? 'is-center' : '',
			isSelected ? 'is-selected' : '',
			node.isSuperseded ? 'is-superseded' : '',
			isMulti ? 'is-multi-path' : '',
			isFilterDim ? 'is-filter-dim' : '',
		].filter(Boolean).join(' ');

		const card = parent.createDiv(cls);
		card.dataset.nodeId = node.decision.id;
		card.setAttr('title', node.decision.question);

		card.addEventListener('click', (e) => {
			if ((e.target as HTMLElement | null)?.closest('button')) return;
			e.stopPropagation();
			state.setDecisionsLocalPinned(node.decision.id);
			callbacks.onOpenDecision(node.decision.id);
		});
		card.addEventListener('dblclick', (e) => {
			if ((e.target as HTMLElement | null)?.closest('button')) return;
			e.stopPropagation();
			state.setDecisionsLocalCenter(node.decision.id);
			state.setDecisionsLocalPinned(null);
			callbacks.onOpenDecision(node.decision.id);
		});

		const head = card.createDiv('ff-dlg-node-head');
		if (isCenter) {
			head.createSpan({ cls: 'ff-dlg-center-badge', text: 'CENTER' });
		}
		head.createEl('strong', { text: `#${node.decision.id}` });
		head.createSpan({
			cls: `ff-pg-decision-status is-${node.decision.status}`,
			text: DECISION_STATUS_LABELS[node.decision.status],
		});
		if (isMulti) {
			head.createSpan({
				cls: 'ff-dlg-multipath-badge',
				text: `×${node.pathCount}`,
				attr: {
					title: `Reached by ${node.pathCount} paths${node.viaIds.length ? ` via ${node.viaIds.map(i => `#${i}`).join(', ')}` : ''}`,
				},
			});
		}
		if (node.inCycle) {
			head.createSpan({ cls: 'ff-dlg-warn-badge', text: 'cycle' });
		}

		const actions = head.createDiv('ff-dlg-node-actions');
		if (!isCenter) {
			const centerBtn = createButton(actions, 'base', {
				cls: 'ff-pg-inline-action-btn is-icon-only',
				title: 'Center graph on this decision',
				attr: { 'aria-label': `Center on #${node.decision.id}` },
			});
			setIcon(centerBtn, 'crosshair');
			centerBtn.addEventListener('click', (e) => {
				e.stopPropagation();
				state.setDecisionsLocalCenter(node.decision.id);
				state.setDecisionsLocalPinned(null);
				callbacks.onOpenDecision(node.decision.id);
			});
		}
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

		nodeEls.set(node.decision.id, card);
		return card;
	};

	const formatDistLabel = (dist: number): string => {
		if (dist === 0) return 'Center';
		if (dist < 0) return `${dist} · Depends on`;
		return `+${dist} · Dependent`;
	};

	for (const layer of model.upstreamLayers) {
		const row = canvas.createDiv('ff-dlg-row');
		row.createDiv({ cls: 'ff-dlg-col-title', text: formatDistLabel(layer.distance) });
		const list = row.createDiv('ff-dlg-row-nodes');
		for (const node of layer.nodes) makeCard(list, node);
	}

	const centerRow = canvas.createDiv('ff-dlg-row is-center');
	centerRow.createDiv({ cls: 'ff-dlg-col-title', text: 'Center' });
	makeCard(centerRow.createDiv('ff-dlg-row-nodes'), model.nodes.get(center.id)!);

	for (const layer of model.downstreamLayers) {
		const row = canvas.createDiv('ff-dlg-row');
		row.createDiv({ cls: 'ff-dlg-col-title', text: formatDistLabel(layer.distance) });
		const list = row.createDiv('ff-dlg-row-nodes');
		for (const node of layer.nodes) makeCard(list, node);
	}

	const applyHighlight = (activeId: string | null, isPinned = false) => {
		if (!activeId || !nodeEls.has(activeId)) {
			stage.removeClass('has-hover');
			for (const el of nodeEls.values()) el.removeClass('is-hover-active', 'is-hover-neighbor', 'is-pinned');
			svg.querySelectorAll('path').forEach(p => p.classList.remove('is-active', 'is-dim'));
			return;
		}
		stage.addClass('has-hover');
		const neighbors = new Set<string>([activeId]);
		for (const e of model.edges) {
			if (e.fromId === activeId || e.toId === activeId) {
				neighbors.add(e.fromId);
				neighbors.add(e.toId);
			}
		}
		for (const [id, el] of nodeEls) {
			el.toggleClass('is-hover-active', id === activeId);
			el.toggleClass('is-hover-neighbor', id !== activeId && neighbors.has(id));
			el.toggleClass('is-pinned', isPinned && id === activeId);
		}
		svg.querySelectorAll('path').forEach(p => {
			const from = p.getAttribute('data-from');
			const to = p.getAttribute('data-to');
			const connected = from === activeId || to === activeId;
			p.classList.toggle('is-active', connected);
			p.classList.toggle('is-dim', !connected);
		});
	};

	const pinnedId = state.readDecisionView().decisionsLocalPinnedId;
	if (pinnedId && nodeEls.has(pinnedId)) {
		applyHighlight(pinnedId, true);
	} else if (pinnedId) {
		state.setDecisionsLocalPinned(null);
	}

	stage.addEventListener('click', (e) => {
		if ((e.target as HTMLElement | null)?.closest('.ff-dlg-node, button')) return;
		if (!state.readDecisionView().decisionsLocalPinnedId) return;
		state.setDecisionsLocalPinned(null);
		applyHighlight(null, false);
	});

	for (const [id, el] of nodeEls) {
		el.addEventListener('mouseenter', () => {
			if (state.readDecisionView().decisionsLocalPinnedId) return;
			applyHighlight(id, false);
		});
		el.addEventListener('mouseleave', () => {
			if (state.readDecisionView().decisionsLocalPinnedId) return;
			applyHighlight(null, false);
		});
	}

	requestAnimationFrame(() => drawVerticalEdges(canvas, svg, model, nodeEls, state.readDecisionView().decisionsLocalPinnedId));
	if (typeof ResizeObserver !== 'undefined') {
		const ro = new ResizeObserver(() => {
			if (!canvas.isConnected) {
				ro.disconnect();
				return;
			}
			drawVerticalEdges(canvas, svg, model, nodeEls, state.readDecisionView().decisionsLocalPinnedId);
		});
		ro.observe(canvas);
	}

	if (model.upstreamLayers.length === 0 && model.downstreamLayers.length === 0) {
		root.createDiv({
			cls: 'ff-dlg-empty-note',
			text: 'This decision has no upstream or downstream decision links yet.',
		});
	}
}
