import { setIcon } from 'obsidian';
import type { PlotGridState, PlotGridTabId } from '../state/PlotGridState';
import { DECISION_STATUS_LABELS } from '../../../../models/Decision';
import {
	computeSupersededMap,
	findDecisionById,
	buildDecisionGraphLayers,
	resolveUnlockTarget,
	unresolvedDependencies,
} from '../../../../services/openQuestionsLogic';
import { renderNotionTh } from '../components/NotionTableHeader';

export interface PlotGridDecisionsViewCallbacks {
	onNewDecision: () => void;
	onEditDecision: (filePath: string) => void;
	onOpenFile: (filePath: string) => void;
	onOpenDecision: (id: string) => void;
	onShowBeat?: (beatFilePath: string) => void;
	onOpenTab?: (tabId: PlotGridTabId) => void;
	onRefreshView?: () => void;
	onMigrateUnlocks?: () => void;
}
for (const [mode, label] of [['graph', 'Graf'], ['table', 'Tabela']] as const) {
	const btn = filterGroup.createEl('button', {
		cls: `ff-pg-pill-btn${state.decisionsViewMode === mode ? ' is-active' : ''}`,
		text: label,
		attr: { type: 'button' },
	});
	btn.addEventListener('click', () => {
		state.decisionsViewMode = mode;
		callbacks.onRefreshView?.();
	});
}
if (callbacks.onMigrateUnlocks) {
	toolbar.createEl('button', {
		cls: 'ff-pg-action-btn',
		text: 'Migruj „Odblokowuje”…',
		attr: { type: 'button' },
	}).addEventListener('click', () => callbacks.onMigrateUnlocks?.());
}

/** Dziennik decyzji — tabela z zależnościami, historią zastąpień i statusami rozstrzygnięć. */
export function renderDecisionsView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridDecisionsViewCallbacks,
): HTMLElement {
	const wrap = container.createDiv('ff-pg-scroll-wrap');
	const decisions = state.data.decisions;
	const supersededMap = computeSupersededMap(decisions);

	const openCount = decisions.filter(item => item.status === 'otwarte' && !supersededMap.has(item.id)).length;
	const readyCount = decisions.filter(item =>
		item.status === 'otwarte'
		&& !supersededMap.has(item.id)
		&& unresolvedDependencies(item, decisions).length === 0).length;

	const toolbar = wrap.createDiv('ff-pg-decisions-toolbar');
	toolbar.createSpan({
		cls: 'ff-pg-badge',
		text: `${openCount} otwartych (${readyCount} gotowych) z ${decisions.length} decyzji`,
	});

	const filterGroup = toolbar.createDiv('ff-pg-arc-defs-filters');
	for (const [id, label] of [
		['all', 'Wszystkie'],
		['otwarte', 'Otwarte'],
		['czesciowo', 'Częściowo'],
		['ready', 'Odblokowane (gotowe)'],
		['blocked', 'Zablokowane'],
	] as const) {
		const btn = filterGroup.createEl('button', {
			cls: `ff-pg-pill-btn${state.decisionsFilter === id ? ' is-active' : ''}`,
			text: label,
			attr: { type: 'button' },
		});
		btn.addEventListener('click', () => {
			state.decisionsFilter = id;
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
	hideSupCb.checked = state.decisionsHideSuperseded;
	hideSupLabel.createSpan({ text: 'Ukryj zastąpione' });
	hideSupCb.addEventListener('change', () => {
		state.decisionsHideSuperseded = hideSupCb.checked;
		if (callbacks.onRefreshView) {
			callbacks.onRefreshView();
		} else {
			container.empty();
			renderDecisionsView(container, state, callbacks);
		}
	});

	const search = toolbar.createEl('input', {
		cls: 'ff-pg-obsada-search',
		attr: { type: 'search', placeholder: 'Szukaj decyzji, opcji lub rozstrzygnięcia…' },
	});
	search.value = state.decisionsSearch;
	search.addEventListener('input', () => {
		state.decisionsSearch = search.value;
		if (callbacks.onRefreshView) {
			callbacks.onRefreshView();
		} else {
			container.empty();
			renderDecisionsView(container, state, callbacks);
		}
	});

	/** Zależność jako klikalny chip — kolor wg statusu decyzji, którą wskazuje. */
	const renderDecisionRefs = (cell: HTMLElement, ids: string[]): void => {
		if (ids.length === 0) return;
		for (const id of ids) {
			const target = findDecisionById(decisions, id);
			const chip = cell.createEl('button', {
				cls: `ff-pg-decision-ref${target ? ` is-${target.status}` : ' is-missing'}`,
				text: id,
				attr: {
					type: 'button',
					title: target
						? `${target.id}: ${target.pytanie} (${DECISION_STATUS_LABELS[target.status]})`
						: `Brak decyzji o id ${id}`,
				},
			});
			chip.addEventListener('click', () => callbacks.onOpenDecision(id));
		}
	};

	const renderUnlockRefs = (cell: HTMLElement, items: string[]): void => {
		if (items.length === 0) return;
		for (const token of items) {
			const target = resolveUnlockTarget(token, {
				decisions,
				beats: state.data.beats,
			});
			if (target.kind === 'decision') {
				const chip = cell.createEl('button', {
					cls: `ff-pg-decision-ref is-${target.decision.status}`,
					text: token,
					attr: {
						type: 'button',
						title: `${target.decision.id}: ${target.decision.pytanie}`,
					},
				});
				chip.addEventListener('click', () => callbacks.onOpenDecision(target.id));
			} else if (target.kind === 'beat' && callbacks.onShowBeat) {
				const chip = cell.createEl('button', {
					cls: 'ff-pg-decision-target-tag is-link',
					text: token,
					attr: { type: 'button', title: `Pokaż beat: ${target.beat.name}` },
				});
				chip.addEventListener('click', () => callbacks.onShowBeat!(target.beat.filePath));
			} else if (target.kind === 'tab' && callbacks.onOpenTab) {
				const chip = cell.createEl('button', {
					cls: 'ff-pg-decision-target-tag is-link',
					text: token,
					attr: { type: 'button', title: `Przejdź do zakładki` },
				});
				chip.addEventListener('click', () => callbacks.onOpenTab!(target.tabId));
			} else {
				cell.createSpan({ cls: 'ff-pg-decision-target-tag', text: token });
			}
		}
	};

	if (state.decisionsViewMode === 'graph') {
		const graph = wrap.createDiv('ff-pg-decision-graph');
		const layers = buildDecisionGraphLayers(visible);
		for (const layer of layers) {
			const lane = graph.createDiv('ff-pg-decision-graph-lane');
			lane.createEl('h3', { text: layer.label });
			const nodes = lane.createDiv('ff-pg-decision-graph-nodes');
			for (const decision of layer.decisions) {
				const node = nodes.createDiv(`ff-pg-decision-node is-${decision.status}`);
				const head = node.createDiv('ff-pg-decision-node-head');
				head.createEl('strong', { text: `#${decision.id}` });
				head.createSpan({
					cls: `ff-pg-decision-status is-${decision.status}`,
					text: DECISION_STATUS_LABELS[decision.status],
				});
				node.createDiv({ cls: 'ff-pg-decision-node-question', text: decision.pytanie });
				const deps = node.createDiv('ff-pg-decision-node-links');
				deps.createSpan({ text: 'Zależy od' });
				renderDecisionRefs(deps, decision.zalezyOd);
				if (decision.odblokowuje.length > 0) {
					const unlocks = node.createDiv('ff-pg-decision-node-links');
					unlocks.createSpan({ text: 'Odblokowuje' });
					renderUnlockRefs(unlocks, decision.odblokowuje);
				}
				if (decision.odblokowujeOpis) {
					node.createDiv({ cls: 'ff-pg-decision-node-description', text: decision.odblokowujeOpis });
				}
				if (decision.dotyczyBeatow?.length) {
					node.createDiv({ cls: 'ff-pg-decision-node-description', text: `Beaty: ${decision.dotyczyBeatow.join(', ')}` });
				}
				const edit = node.createEl('button', {
					cls: 'ff-pg-inline-action-btn',
					text: 'Edytuj',
					attr: { type: 'button' },
				});
				edit.addEventListener('click', () => callbacks.onEditDecision(decision.filePath));
			}
		}
		if (visible.length === 0) {
			graph.createDiv({
				cls: 'ff-pg-decisions-empty',
				text: 'Brak decyzji pasujących do wybranego filtra.',
			});
		}
		return wrap;
	}

	const table = wrap.createEl('table', { cls: 'ff-pg-decisions-table' });
	const thead = table.createEl('thead');
	const headRow = thead.createEl('tr');
	for (const [label, icon] of [
		['#', 'hash'],
		['Decyzja', 'type'],
		['Opcje / Uwagi', 'align-left'],
		['Zależy od', 'git-branch'],
		['Odblokowuje', 'unlock'],
		['Status', 'lock'],
		['Twoja decyzja', 'check'],
		['Data', 'calendar'],
		['Zastępuje', 'history'],
		['Akcje', 'more-horizontal'],
	] as const) {
		renderNotionTh(headRow, { label, icon });
	}

	const tbody = table.createEl('tbody');
	const query = state.decisionsSearch.trim().toLowerCase();
	const visible = decisions.filter(item => {
		const isSuperseded = supersededMap.has(item.id);
		if (state.decisionsHideSuperseded && isSuperseded) return false;
		const unresolved = unresolvedDependencies(item, decisions);

		if (state.decisionsFilter === 'otwarte' && item.status !== 'otwarte') return false;
		if (state.decisionsFilter === 'czesciowo' && item.status !== 'czesciowo') return false;
		if (state.decisionsFilter === 'ready' && (item.status !== 'otwarte' || unresolved.length > 0 || isSuperseded)) return false;
		if (state.decisionsFilter === 'blocked' && (item.status !== 'otwarte' || unresolved.length === 0)) return false;

		if (query) {
			const hay = [
				item.id,
				item.pytanie,
				item.opcje ?? '',
				item.rozstrzygniecie ?? '',
				...item.odblokowuje,
				item.odblokowujeOpis ?? '',
				...(item.dotyczyBeatow ?? []),
			].join(' ').toLowerCase();
			if (!hay.includes(query)) return false;
		}
		return true;
	});

	for (const decision of visible) {
		const replacedBy = supersededMap.get(decision.id) ?? [];
		const isSuperseded = replacedBy.length > 0;
		const row = tbody.createEl('tr', {
			cls: `ff-pg-decision-row is-${decision.status}${isSuperseded ? ' is-superseded' : ''}`,
		});
		row.createEl('td', { cls: 'ff-pg-decision-id', text: decision.id });
		const questionCell = row.createEl('td', { cls: 'ff-pg-decision-question', attr: { title: decision.pytanie } });
		questionCell.createDiv({ text: decision.pytanie });
		if (decision.dotyczyBeatow?.length) {
			questionCell.createDiv({ cls: 'ff-pg-decision-node-description', text: `Beaty: ${decision.dotyczyBeatow.join(', ')}` });
		}
		row.createEl('td', { text: decision.opcje ?? '', attr: { title: decision.opcje ?? '' } });

		const dependsCell = row.createEl('td', { cls: 'ff-pg-decision-refs' });
		renderDecisionRefs(dependsCell, decision.zalezyOd);

		const unlocksCell = row.createEl('td', { cls: 'ff-pg-decision-refs' });
		renderUnlockRefs(unlocksCell, decision.odblokowuje);
		if (decision.odblokowujeOpis) {
			unlocksCell.createDiv({ cls: 'ff-pg-decision-node-description', text: decision.odblokowujeOpis });
		}

		const statusCell = row.createEl('td');
		statusCell.createSpan({
			cls: `ff-pg-decision-status is-${decision.status}`,
			text: DECISION_STATUS_LABELS[decision.status],
		});
		if (isSuperseded) {
			statusCell.createDiv({
				cls: 'ff-pg-decision-superseded-badge',
				text: `zastąpiona przez #${replacedBy.join(', #')}`,
			});
		}
		const unresolved = unresolvedDependencies(decision, decisions);
		if (unresolved.length > 0 && !isSuperseded) {
			statusCell.createDiv({
				cls: 'ff-pg-decision-blocked',
				text: `zablokowana (${unresolved.length})`,
				attr: { title: `Nierozstrzygnięte zależności: ${unresolved.join(', ')}` },
			});
		}
		row.createEl('td', { text: decision.rozstrzygniecie ?? '', attr: { title: decision.rozstrzygniecie ?? '' } });
		row.createEl('td', { cls: 'ff-pg-decision-date', text: decision.data ?? '—' });

		const replacesCell = row.createEl('td', { cls: 'ff-pg-decision-refs' });
		renderDecisionRefs(replacesCell, decision.zastepuje);

		const actions = row.createEl('td', { cls: 'ff-pg-decision-actions' });
		const editBtn = actions.createEl('button', {
			cls: 'ff-pg-inline-action-btn',
			attr: { type: 'button', title: 'Edytuj decyzję', 'aria-label': 'Edytuj decyzję' },
		});
		setIcon(editBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'pencil');
		editBtn.createSpan({ text: 'Edytuj' });
		editBtn.addEventListener('click', () => callbacks.onEditDecision(decision.filePath));

		const openBtn = actions.createEl('button', {
			cls: 'ff-pg-inline-action-btn is-icon-only',
			attr: { type: 'button', title: 'Otwórz plik decyzji', 'aria-label': 'Otwórz plik decyzji' },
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
				? 'Brak decyzji. Użyj przycisku „+ Nowa decyzja".'
				: 'Brak decyzji pasujących do wybranego filtra.',
		});
	}

	return wrap;
}
