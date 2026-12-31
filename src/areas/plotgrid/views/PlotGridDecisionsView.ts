import { setIcon } from 'obsidian';
import type { PlotGridState, PlotGridTabId } from '../state/PlotGridState';
import { createButton } from '../../../ui/button';
import { renderViewSwitcher } from '../../../ui/viewSwitcher';
import { DECISION_STATUS_LABELS } from '../../../models/Decision';
import {
	computeSupersededMap,
	findDecisionById,
	buildDecisionGraphLayers,
	resolveUnlockTarget,
	unresolvedDependencies,
} from '../../../services/openQuestionsLogic';
import { renderNotionTh } from '../components/NotionTableHeader';
import { renderDecisionLocalGraphView } from './DecisionLocalGraphView';
import { renderDecisionGlobalGraphView } from './DecisionGlobalGraphView';

export interface PlotGridDecisionsViewCallbacks {
	onNewDecision: () => void;
	onEditDecision: (filePath: string) => void;
	onOpenFile: (filePath: string) => void;
	onOpenDecision: (id: string) => void;
	onShowBeat?: (beatFilePath: string) => void;
	onOpenTab?: (tabId: PlotGridTabId) => void;
	onRefreshView?: () => void;
}

/** Decision journal — table with dependencies, supersession history, and resolution statuses. */
export function renderDecisionsView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridDecisionsViewCallbacks,
): HTMLElement {
	const wrap = container.createDiv('ff-pg-scroll-wrap');
	const selection = state.readNavigation().selection;
	const decisions = state.readGridView().data.decisions;
	const supersededMap = computeSupersededMap(decisions);

	const openCount = decisions.filter(item => item.status === 'open' && !supersededMap.has(item.id)).length;
	const readyCount = decisions.filter(item =>
		item.status === 'open'
		&& !supersededMap.has(item.id)
		&& unresolvedDependencies(item, decisions).length === 0).length;

	const toolbar = wrap.createDiv('ff-pg-decisions-toolbar');
	const rerender = (): void => {
		if (callbacks.onRefreshView) {
			callbacks.onRefreshView();
		} else {
			container.empty();
			renderDecisionsView(container, state, callbacks);
		}
	};

	renderViewSwitcher(toolbar, {
		ariaLabel: 'Decisions view mode',
		activeId: state.readDecisionView().decisionsViewMode,
		items: [
			{ id: 'graph', label: 'Columns' },
			{ id: 'table', label: 'Table' },
			{ id: 'local', label: 'Local graph' },
			{ id: 'global', label: 'Global graph' },
		],
		onChange: (mode) => {
			state.setDecisionsViewMode(mode as 'graph' | 'table' | 'local' | 'global');
			rerender();
		},
	});

	toolbar.createSpan({
		cls: 'ff-pg-badge',
		text: `${openCount} open (${readyCount} ready) of ${decisions.length}`,
	});

	const filterGroup = toolbar.createDiv('ff-pg-arc-defs-filters');
	for (const [id, label] of [
		['all', 'All'],
		['open', 'Open'],
		['partial', 'Partial'],
		['ready', 'Unlocked (ready)'],
		['blocked', 'Blocked'],
	] as const) {
		const btn = createButton(filterGroup, 'base', {
			cls: `ff-pg-pill-btn${state.readDecisionView().decisionsFilter === id ? ' is-active' : ''}`,
			text: label,
		});
		btn.addEventListener('click', () => {
			state.setDecisionsFilter(id);
			if (callbacks.onRefreshView) {
				callbacks.onRefreshView();
			} else {
				container.empty();
				renderDecisionsView(container, state, callbacks);
			}
		});
	}

	const hideSupLabel = toolbar.createEl('label', { cls: 'ff-pg-create-modal-check' });
	const hideSupCb = hideSupLabel.createEl('input', { attr: { type: 'checkbox' } });
	hideSupCb.checked = state.readDecisionView().decisionsHideSuperseded;
	hideSupLabel.createSpan({ text: 'Hide superseded' });
	hideSupCb.addEventListener('change', () => {
		state.setDecisionsHideSuperseded(hideSupCb.checked);
		if (callbacks.onRefreshView) {
			callbacks.onRefreshView();
		} else {
			container.empty();
			renderDecisionsView(container, state, callbacks);
		}
	});

	const search = toolbar.createEl('input', {
		cls: 'ff-pg-obsada-search',
		attr: { type: 'search', placeholder: 'Search decision, option or resolution…' },
	});
	search.value = state.readDecisionView().decisionsSearch;
	search.addEventListener('input', () => {
		state.setDecisionsSearch(search.value);
		if (callbacks.onRefreshView) {
			callbacks.onRefreshView();
		} else {
			container.empty();
			renderDecisionsView(container, state, callbacks);
		}
	});

	const query = state.readDecisionView().decisionsSearch.trim().toLowerCase();
	const visible = decisions.filter(item => {
		const isSuperseded = supersededMap.has(item.id);
		if (state.readDecisionView().decisionsHideSuperseded && isSuperseded) return false;
		const unresolved = unresolvedDependencies(item, decisions);

		if (state.readDecisionView().decisionsFilter === 'open' && item.status !== 'open') return false;
		if (state.readDecisionView().decisionsFilter === 'partial' && item.status !== 'partial') return false;
		if (state.readDecisionView().decisionsFilter === 'ready' && (item.status !== 'open' || unresolved.length > 0 || isSuperseded)) return false;
		if (state.readDecisionView().decisionsFilter === 'blocked' && (item.status !== 'open' || unresolved.length === 0)) return false;

		if (query) {
			const hay = [
				item.id,
				item.question,
				item.options ?? '',
				item.resolution ?? '',
				...item.unlocks,
				item.unlocksNote ?? '',
				...(item.relatedBeats ?? []),
			].join(' ').toLowerCase();
			if (!hay.includes(query)) return false;
		}
		return true;
	});

	/** Renders a dependency as a clickable chip colored by target status. */
	const renderDecisionRefs = (cell: HTMLElement, ids: string[]): void => {
		if (ids.length === 0) return;
		for (const id of ids) {
			const target = findDecisionById(decisions, id);
			const chip = createButton(cell, 'base', {
				cls: `ff-pg-decision-ref${target ? ` is-${target.status}` : ' is-missing'}`,
				text: id,
				title: target
					? `${target.id}: ${target.question} (${DECISION_STATUS_LABELS[target.status]})`
					: `No decision with id ${id}`,
			});
			chip.addEventListener('click', () => callbacks.onOpenDecision(id));
		}
	};

	const renderUnlockRefs = (cell: HTMLElement, items: string[]): void => {
		if (items.length === 0) return;
		for (const token of items) {
			const target = resolveUnlockTarget(token, {
				decisions,
				beats: state.readGridView().data.beats,
			});
			if (target.kind === 'decision') {
				const chip = createButton(cell, 'base', {
					cls: `ff-pg-decision-ref is-${target.decision.status}`,
					text: token,
					title: `${target.decision.id}: ${target.decision.question}`,
				});
				chip.addEventListener('click', () => callbacks.onOpenDecision(target.id));
			} else if (target.kind === 'beat' && callbacks.onShowBeat) {
				const chip = createButton(cell, 'base', {
					cls: 'ff-pg-decision-target-tag is-link',
					text: token,
					title: `Show beat: ${target.beat.name}`,
				});
				chip.addEventListener('click', () => callbacks.onShowBeat!(target.beat.filePath));
			} else if (target.kind === 'tab' && callbacks.onOpenTab) {
				const chip = createButton(cell, 'base', {
					cls: 'ff-pg-decision-target-tag is-link',
					text: token,
					title: 'Go to tab',
				});
				chip.addEventListener('click', () => callbacks.onOpenTab!(target.tabId));
			} else {
				cell.createSpan({ cls: 'ff-pg-decision-target-tag', text: token });
			}
		}
	};

	/** Resolves stored beat ids/names in relatedBeats to human-readable beat names. */
	const formatBeatRefs = (refs: string[]): string => refs.map(ref => {
		const trimmed = ref.trim();
		const lower = trimmed.toLowerCase();
		const beat = state.readGridView().data.beats.find(b => b.id && b.id.toLowerCase() === lower)
			?? state.readGridView().data.beats.find(b => b.name.toLowerCase() === lower);
		return beat ? beat.name : trimmed;
	}).join(', ');

	const matchingIds = new Set(visible.map(item => item.id));
	const hasActiveFilter = state.readDecisionView().decisionsFilter !== 'all' || state.readDecisionView().decisionsHideSuperseded || query.length > 0;

	if (state.readDecisionView().decisionsViewMode === 'local') {
		renderDecisionLocalGraphView(wrap, state, callbacks, rerender, matchingIds, hasActiveFilter);
		return wrap;
	}

	if (state.readDecisionView().decisionsViewMode === 'global') {
		renderDecisionGlobalGraphView(wrap, state, callbacks, rerender, matchingIds, hasActiveFilter);
		return wrap;
	}

	if (state.readDecisionView().decisionsViewMode === 'graph') {
		const graph = wrap.createDiv('ff-pg-decision-graph');
		const layers = buildDecisionGraphLayers(visible);
		for (const layer of layers) {
			const lane = graph.createDiv('ff-pg-decision-graph-lane');
			lane.createEl('h3', { text: layer.label });
			const nodes = lane.createDiv('ff-pg-decision-graph-nodes');
			for (const decision of layer.decisions) {
				const isSelected = selection?.kind === 'decision' && selection.decisionId === decision.id;
				const node = nodes.createDiv(`ff-pg-decision-node is-${decision.status}${isSelected ? ' is-selected' : ''}`);
				node.addEventListener('click', (e) => {
					if ((e.target as HTMLElement | null)?.closest('button')) return;
					e.stopPropagation();
					callbacks.onOpenDecision(decision.id);
				});
				const head = node.createDiv('ff-pg-decision-node-head');
				head.createEl('strong', { text: `#${decision.id}` });
				head.createSpan({
					cls: `ff-pg-decision-status is-${decision.status}`,
					text: DECISION_STATUS_LABELS[decision.status],
				});
				node.createDiv({ cls: 'ff-pg-decision-node-question', text: decision.question });
				const deps = node.createDiv('ff-pg-decision-node-links');
				deps.createSpan({ text: 'Depends on' });
				renderDecisionRefs(deps, decision.dependsOn);
				if (decision.unlocks.length > 0) {
					const unlocks = node.createDiv('ff-pg-decision-node-links');
					unlocks.createSpan({ text: 'Unlocks' });
					renderUnlockRefs(unlocks, decision.unlocks);
				}
				if (decision.unlocksNote) {
					node.createDiv({ cls: 'ff-pg-decision-node-description', text: decision.unlocksNote });
				}
				if (decision.relatedBeats?.length) {
					node.createDiv({ cls: 'ff-pg-decision-node-description', text: `Beats: ${formatBeatRefs(decision.relatedBeats)}` });
				}
				const edit = createButton(node, 'base', {
					cls: 'ff-pg-inline-action-btn',
					text: 'Edit',
				});
				edit.addEventListener('click', () => callbacks.onEditDecision(decision.filePath));
			}
		}
		if (visible.length === 0) {
			graph.createDiv({
				cls: 'ff-pg-decisions-empty',
				text: 'No decisions match the filter.',
			});
		}
		return wrap;
	}

	const table = wrap.createEl('table', { cls: 'ff-pg-decisions-table' });
	const thead = table.createEl('thead');
	const headRow = thead.createEl('tr');
	for (const [label, icon] of [
		['#', 'hash'],
		['Decision', 'type'],
		['Options / Notes', 'align-left'],
		['Depends on', 'git-branch'],
		['Unlocks', 'unlock'],
		['Status', 'lock'],
		['Your decision', 'check'],
		['Date', 'calendar'],
		['Supersedes', 'history'],
		['Actions', 'more-horizontal'],
	] as const) {
		renderNotionTh(headRow, { label, icon });
	}

	const tbody = table.createEl('tbody');

	for (const decision of visible) {
		const replacedBy = supersededMap.get(decision.id) ?? [];
		const isSuperseded = replacedBy.length > 0;
		const isSelected = selection?.kind === 'decision' && selection.decisionId === decision.id;
		const row = tbody.createEl('tr', {
			cls: `ff-pg-decision-row is-${decision.status}${isSuperseded ? ' is-superseded' : ''}${isSelected ? ' is-selected' : ''}`,
		});
		row.addEventListener('click', (e) => {
			if ((e.target as HTMLElement | null)?.closest('button')) return;
			e.stopPropagation();
			callbacks.onOpenDecision(decision.id);
		});
		row.createEl('td', { cls: 'ff-pg-decision-id', text: decision.id });
		const questionCell = row.createEl('td', { cls: 'ff-pg-decision-question', attr: { title: decision.question } });
		questionCell.createDiv({ text: decision.question });
		if (decision.relatedBeats?.length) {
			questionCell.createDiv({ cls: 'ff-pg-decision-node-description', text: `Beats: ${formatBeatRefs(decision.relatedBeats)}` });
		}
		row.createEl('td', { text: decision.options ?? '', attr: { title: decision.options ?? '' } });

		const dependsCell = row.createEl('td', { cls: 'ff-pg-decision-refs' });
		renderDecisionRefs(dependsCell, decision.dependsOn);

		const unlocksCell = row.createEl('td', { cls: 'ff-pg-decision-refs' });
		renderUnlockRefs(unlocksCell, decision.unlocks);
		if (decision.unlocksNote) {
			unlocksCell.createDiv({ cls: 'ff-pg-decision-node-description', text: decision.unlocksNote });
		}

		const statusCell = row.createEl('td');
		statusCell.createSpan({
			cls: `ff-pg-decision-status is-${decision.status}`,
			text: DECISION_STATUS_LABELS[decision.status],
		});
		if (isSuperseded) {
			statusCell.createDiv({
				cls: 'ff-pg-decision-superseded-badge',
				text: `superseded by #${replacedBy.join(', #')}`,
			});
		}
		const unresolved = unresolvedDependencies(decision, decisions);
		if (unresolved.length > 0 && !isSuperseded) {
			statusCell.createDiv({
				cls: 'ff-pg-decision-blocked',
				text: `blocked (${unresolved.length})`,
				attr: { title: `Unresolved dependencies: ${unresolved.join(', ')}` },
			});
		}
		row.createEl('td', { text: decision.resolution ?? '', attr: { title: decision.resolution ?? '' } });
		row.createEl('td', { cls: 'ff-pg-decision-date', text: decision.date ?? '—' });

		const replacesCell = row.createEl('td', { cls: 'ff-pg-decision-refs' });
		renderDecisionRefs(replacesCell, decision.supersedes);

		const actions = row.createEl('td', { cls: 'ff-pg-decision-actions' });
		const editBtn = createButton(actions, 'base', {
			cls: 'ff-pg-inline-action-btn',
			title: 'Edit decision',
			attr: { 'aria-label': 'Edit decision' },
		});
		setIcon(editBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'pencil');
		editBtn.createSpan({ text: 'Edit' });
		editBtn.addEventListener('click', () => callbacks.onEditDecision(decision.filePath));

		const openBtn = createButton(actions, 'base', {
			cls: 'ff-pg-inline-action-btn is-icon-only',
			title: 'Open decision file',
			attr: { 'aria-label': 'Open decision file' },
		});
		setIcon(openBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'external-link');
		openBtn.addEventListener('click', () => callbacks.onOpenFile(decision.filePath));
	}

	if (visible.length === 0) {
		const emptyRow = tbody.createEl('tr');
		emptyRow.createEl('td', {
			cls: 'ff-pg-decisions-empty',
			attr: { colspan: '10' },
			text: decisions.length === 0
				? 'No decisions yet. Use the “+ New decision” button.'
				: 'No decisions match the filter.',
		});
	}

	return wrap;
}
