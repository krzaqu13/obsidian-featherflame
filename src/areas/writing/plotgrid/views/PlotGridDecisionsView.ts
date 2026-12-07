import type { PlotGridState } from '../state/PlotGridState';
import { DECISION_STATUS_LABELS } from '../../../../models/Decision';

export interface PlotGridDecisionsViewCallbacks {
	onNewDecision: () => void;
	onEditDecision: (filePath: string) => void;
	onOpenFile: (filePath: string) => void;
	onOpenDecision: (id: string) => void;
}

let onlyOpen = false;

/** Dziennik decyzji — tabela z zależnościami i statusami rozstrzygnięć. */
export function renderDecisionsView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridDecisionsViewCallbacks,
): HTMLElement {
	const wrap = container.createDiv('ff-pg-scroll-wrap');
	const decisions = state.data.decisions;
	const open = decisions.filter(item => item.status === 'otwarte').length;

	const toolbar = wrap.createDiv('ff-pg-decisions-toolbar');
	toolbar.createSpan({
		cls: 'ff-pg-badge',
		text: `${open} otwartych z ${decisions.length} decyzji`,
	});
	const filter = toolbar.createEl('button', {
		cls: 'ff-pg-pill-btn',
		text: onlyOpen ? 'Wszystkie decyzje' : 'Tylko otwarte',
		attr: { type: 'button' },
	});
	filter.addEventListener('click', () => {
		onlyOpen = !onlyOpen;
		filter.textContent = onlyOpen ? 'Wszystkie decyzje' : 'Tylko otwarte';
		container.empty();
		renderDecisionsView(container, state, callbacks);
	});

	const byId = new Map(decisions.map(item => [item.id, item]));

	/** Zależność jako klikalny chip — kolor wg statusu decyzji, którą wskazuje. */
	const renderRefs = (cell: HTMLElement, ids: string[]): void => {
		if (ids.length === 0) return;
		for (const id of ids) {
			const target = byId.get(id)
				?? decisions.find(item => item.filePath.toLowerCase().includes(id.toLowerCase()));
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

	const table = wrap.createEl('table', { cls: 'ff-pg-decisions-table' });
	const thead = table.createEl('thead');
	const headRow = thead.createEl('tr');
	for (const label of ['#', 'DECYZJA', 'OPCJE / UWAGI', 'ZALEŻY OD', 'ODBLOKOWUJE', 'STATUS', 'TWOJA DECYZJA', 'AKCJE']) {
		headRow.createEl('th', { text: label });
	}

	const tbody = table.createEl('tbody');
	const visible = onlyOpen ? decisions.filter(item => item.status === 'otwarte') : decisions;
	for (const decision of visible) {
		const row = tbody.createEl('tr', { cls: `ff-pg-decision-row is-${decision.status}` });
		row.createEl('td', { cls: 'ff-pg-decision-id', text: decision.id });
		row.createEl('td', { cls: 'ff-pg-decision-question', text: decision.pytanie, attr: { title: decision.pytanie } });
		row.createEl('td', { text: decision.opcje ?? '', attr: { title: decision.opcje ?? '' } });
		const dependsCell = row.createEl('td', { cls: 'ff-pg-decision-refs' });
		renderRefs(dependsCell, decision.zalezyOd);
		const unlocksCell = row.createEl('td', { cls: 'ff-pg-decision-refs' });
		renderRefs(unlocksCell, decision.odblokowuje);

		const statusCell = row.createEl('td');
		statusCell.createSpan({
			cls: `ff-pg-decision-status is-${decision.status}`,
			text: DECISION_STATUS_LABELS[decision.status],
		});
		const unresolved = decision.zalezyOd.filter(id => {
			const target = byId.get(id)
				?? decisions.find(item => item.filePath.toLowerCase().includes(id.toLowerCase()));
			return !target || target.status !== 'rozstrzygniete';
		});
		if (unresolved.length > 0) {
			statusCell.createDiv({
				cls: 'ff-pg-decision-blocked',
				text: `zablokowana (${unresolved.length})`,
				attr: { title: `Nierozstrzygnięte zależności: ${unresolved.join(', ')}` },
			});
		}
		row.createEl('td', { text: decision.rozstrzygniecie ?? '', attr: { title: decision.rozstrzygniecie ?? '' } });

		const actions = row.createEl('td', { cls: 'ff-pg-decision-actions' });
		actions.createEl('button', { text: 'Edytuj' })
			.addEventListener('click', () => callbacks.onEditDecision(decision.filePath));
		actions.createEl('button', { text: 'Otwórz plik' })
			.addEventListener('click', () => callbacks.onOpenFile(decision.filePath));
	}

	if (visible.length === 0) {
		const emptyRow = tbody.createEl('tr');
		emptyRow.createEl('td', {
			cls: 'ff-pg-decisions-empty',
			attr: { colspan: '8' },
			text: decisions.length === 0
				? 'Brak decyzji. Użyj przycisku „+ Nowa decyzja".'
				: 'Brak otwartych decyzji.',
		});
	}

	return wrap;
}
