import type { Arc } from '../../../models/Arc';
import type { PlotGridState } from '../state/PlotGridState';
import { createButton } from '../../../ui/button';
import { buildArcMirrorRows } from '../../../services/arcDefinitionLogic';
import { renderNotionTh } from './NotionTableHeader';
import { openColumnMenuFromHeader, type ColumnMenuCallback } from './ColumnHeaderMenu';
import { createGridTable } from './GridTable';

export interface ArcMirrorTableCallbacks {
	onEditDefinition: (arcId: string, sub: string, mirrorPartnerId?: string) => void;
	onCreateDefinition?: (arcId: string) => void;
	onFilterOrSelectionChange: () => void;
	/** Menu nagłówka kolumny łuku A/B (prawo-klik). */
	onColumnMenu?: ColumnMenuCallback;
}

function isUncertainStatus(status?: string): boolean {
	if (!status) return true;
	return status.trim().toLowerCase() !== 'approved';
}

/** Tabela porównawcza „Lustro” dwóch łuków (odpowiednik arkusza „Łuki”). */
export function renderArcMirrorTable(
	container: HTMLElement,
	visibleArcs: Arc[],
	state: PlotGridState,
	callbacks: ArcMirrorTableCallbacks,
): HTMLElement {
	const wrap = container.createDiv('ff-pg-arc-mirror-wrap');

	const arcA = visibleArcs.find(a => a.id === state.readColumnView().mirrorArcAId) ?? visibleArcs[0]!;
	const arcB = visibleArcs.find(a => a.id === state.readColumnView().mirrorArcBId && a.id !== arcA.id)
		?? visibleArcs.find(a => a.id !== arcA.id)
		?? visibleArcs[0]!;
	state.setMirrorArcAId(arcA.id);
	state.setMirrorArcBId(arcB.id);

	const controls = wrap.createDiv('ff-pg-arc-mirror-controls');
	const pickers = controls.createDiv('ff-pg-arc-mirror-pickers');

	const makePicker = (label: string, selectedId: string, onChange: (id: string) => void): void => {
		const field = pickers.createEl('label', { cls: 'ff-pg-arc-mirror-picker' });
		field.createSpan({ text: label });
		const sel = field.createEl('select', { cls: 'ff-pg-arc-mirror-select' });
		for (const arc of visibleArcs) {
			sel.createEl('option', { text: arc.name, attr: { value: arc.id } });
		}
		sel.value = selectedId;
		sel.addEventListener('change', () => {
			onChange(sel.value);
			callbacks.onFilterOrSelectionChange();
		});
	};

	makePicker('Arc A:', arcA.id, id => { state.setMirrorArcAId(id); });
	makePicker('Arc B:', arcB.id, id => { state.setMirrorArcBId(id); });

	const filters = controls.createDiv('ff-pg-arc-defs-filters');
	for (const [id, label] of [
		['all', 'All'],
		['questions', 'Notes / [?]'],
		['uncertain', 'Uncertain'],
	] as const) {
		createButton(filters, 'base', {
			cls: `ff-pg-pill-btn${state.readColumnView().arcsDefFilter === id ? ' is-active' : ''}`,
			text: label,
			onClick: () => {
				state.setArcsDefinitionFilter(id);
				callbacks.onFilterOrSelectionChange();
			},
		});
	}

	const rows = buildArcMirrorRows(arcA, arcB).filter(row => {
		if (state.readColumnView().arcsDefFilter === 'questions') return row.hasOpenQuestion;
		if (state.readColumnView().arcsDefFilter === 'uncertain') return isUncertainStatus(row.statusA) || isUncertainStatus(row.statusB);
		return true;
	});

	const scrollWrap = wrap.createDiv('ff-pg-scroll-wrap');
	const { table, enableColumnResize } = createGridTable(scrollWrap, state, 'ff-pg-arc-mirror-table', 'arc-mirror');

	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	const headers: HTMLTableCellElement[] = [];
	for (const [label, icon] of [
		['Aspect', 'type'],
		[arcA.name, 'trending-up'],
		[arcB.name, 'trending-up'],
		['Mirror (how they reflect each other)', 'arrow-left-right'],
		['Status', 'lock'],
		['To be invented / notes', 'message-square'],
	] as const) {
		headers.push(renderNotionTh(trHead, { label, icon }));
	}
	const attachMenu = (th: HTMLTableCellElement | undefined, ownerId: string): void => {
		if (!th || !callbacks.onColumnMenu) return;
		th.addEventListener('contextmenu', (event: MouseEvent) => {
			openColumnMenuFromHeader(state, ownerId, null, callbacks.onColumnMenu, event);
		});
	};
	attachMenu(headers[1], arcA.id);
	attachMenu(headers[2], arcB.id);

	const tbody = table.createEl('tbody');
	for (const row of rows) {
		const tr = tbody.createEl('tr');
		tr.createEl('td', { cls: 'ff-pg-mirror-aspect', text: row.aspect });

		const tdA = tr.createEl('td', { cls: `ff-pg-mirror-cell${row.arcAText ? '' : ' is-empty'}` });
		tdA.createDiv({ text: row.arcAText || '—' });
		if (row.arcASource) {
			tdA.createSpan({ cls: 'ff-pg-arc-defs-badge', text: `foundation: ${row.arcASource}` });
		}
		tdA.addEventListener('click', () => callbacks.onEditDefinition(arcA.id, row.aspect, arcB.id));

		const tdB = tr.createEl('td', { cls: `ff-pg-mirror-cell${row.arcBText ? '' : ' is-empty'}` });
		tdB.createDiv({ text: row.arcBText || '—' });
		if (row.arcBSource) {
			tdB.createSpan({ cls: 'ff-pg-arc-defs-badge', text: `foundation: ${row.arcBSource}` });
		}
		tdB.addEventListener('click', () => callbacks.onEditDefinition(arcB.id, row.aspect, arcA.id));

		const tdMirror = tr.createEl('td', { cls: `ff-pg-mirror-cell${row.mirror ? '' : ' is-empty'}` });
		tdMirror.textContent = row.mirror || '—';
		tdMirror.addEventListener('click', () => callbacks.onEditDefinition(arcA.id, row.aspect, arcB.id));

		const tdStatus = tr.createEl('td', { cls: 'ff-pg-mirror-status' });
		const renderStatus = (label: string, status?: string): void => {
			if (!status) return;
			tdStatus.createSpan({
				cls: `ff-pg-arc-defs-stan is-${status.trim().toLowerCase()}`,
				text: label ? `${label}: ${status}` : status,
			});
		};
		if (row.statusA && row.statusB && row.statusA === row.statusB) {
			renderStatus('', row.statusA);
		} else {
			renderStatus(arcA.id, row.statusA);
			renderStatus(arcB.id, row.statusB);
		}

		const tdNotes = tr.createEl('td', { cls: 'ff-pg-mirror-notes' });
		if (row.notesA) tdNotes.createDiv({ text: row.notesA });
		if (row.notesB && row.notesB !== row.notesA) {
			tdNotes.createDiv({ text: `${arcB.name}: ${row.notesB}` });
		}
	}

	if (rows.length === 0) {
		const trEmpty = tbody.createEl('tr');
		trEmpty.createEl('td', {
			cls: 'ff-pg-arc-defs-empty',
			attr: { colspan: '6' },
			text: 'No aspects match the selected filter.',
		});
	}

	enableColumnResize();
	return wrap;
}
