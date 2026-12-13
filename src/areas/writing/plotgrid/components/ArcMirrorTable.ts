import type { Arc } from '../../../../models/Arc';
import type { PlotGridState } from '../state/PlotGridState';
import { buildArcMirrorRows } from '../../../../services/arcDefinitionLogic';
import { addResizableTableColumns } from './ColumnResizer';
import { renderNotionTh } from './NotionTableHeader';
import { openColumnMenuFromHeader, type ColumnMenuCallback } from './ColumnHeaderMenu';

export interface ArcMirrorTableCallbacks {
	onEditDefinition: (arcId: string, sub: string, mirrorPartnerId?: string) => void;
	onCreateDefinition?: (arcId: string) => void;
	onFilterOrSelectionChange: () => void;
	/** Menu nagłówka kolumny łuku A/B (prawo-klik). */
	onColumnMenu?: ColumnMenuCallback;
}

function isUncertainStatus(stan?: string): boolean {
	if (!stan) return true;
	const norm = stan.trim().toUpperCase();
	return norm !== 'PEWNE';
}

/** Tabela porównawcza „Lustro” dwóch łuków (odpowiednik arkusza „Łuki”). */
export function renderArcMirrorTable(
	container: HTMLElement,
	visibleArcs: Arc[],
	state: PlotGridState,
	callbacks: ArcMirrorTableCallbacks,
): HTMLElement {
	const wrap = container.createDiv('ff-pg-arc-mirror-wrap');

	const arcA = visibleArcs.find(a => a.id === state.mirrorArcAId) ?? visibleArcs[0]!;
	const arcB = visibleArcs.find(a => a.id === state.mirrorArcBId && a.id !== arcA.id)
		?? visibleArcs.find(a => a.id !== arcA.id)
		?? visibleArcs[0]!;
	state.mirrorArcAId = arcA.id;
	state.mirrorArcBId = arcB.id;

	const controls = wrap.createDiv('ff-pg-arc-mirror-controls');
	const pickers = controls.createDiv('ff-pg-arc-mirror-pickers');

	const makePicker = (label: string, selectedId: string, onChange: (id: string) => void): void => {
		const field = pickers.createEl('label', { cls: 'ff-pg-arc-mirror-picker' });
		field.createSpan({ text: label });
		const sel = field.createEl('select', { cls: 'ff-pg-arc-mirror-select' });
		for (const arc of visibleArcs) {
			sel.createEl('option', { text: arc.nazwa, attr: { value: arc.id } });
		}
		sel.value = selectedId;
		sel.addEventListener('change', () => {
			onChange(sel.value);
			callbacks.onFilterOrSelectionChange();
		});
	};

	makePicker('Łuk A:', arcA.id, id => { state.mirrorArcAId = id; });
	makePicker('Łuk B:', arcB.id, id => { state.mirrorArcBId = id; });

	const filters = controls.createDiv('ff-pg-arc-defs-filters');
	for (const [id, label] of [
		['all', 'Wszystkie'],
		['questions', 'Uwagi / [?]'],
		['uncertain', 'Niepewne'],
	] as const) {
		const btn = filters.createEl('button', {
			cls: `ff-pg-pill-btn${state.arcsDefFilter === id ? ' is-active' : ''}`,
			text: label,
			attr: { type: 'button' },
		});
		btn.addEventListener('click', () => {
			state.arcsDefFilter = id;
			callbacks.onFilterOrSelectionChange();
		});
	}

	const rows = buildArcMirrorRows(arcA, arcB).filter(row => {
		if (state.arcsDefFilter === 'questions') return row.hasOpenQuestion;
		if (state.arcsDefFilter === 'uncertain') return isUncertainStatus(row.stanA) || isUncertainStatus(row.stanB);
		return true;
	});

	const scrollWrap = wrap.createDiv('ff-pg-scroll-wrap');
	const table = scrollWrap.createEl('table', { cls: 'ff-pg-arc-mirror-table' });

	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	const headers: HTMLTableCellElement[] = [];
	for (const [label, icon] of [
		['Aspekt', 'type'],
		[arcA.nazwa, 'trending-up'],
		[arcB.nazwa, 'trending-up'],
		['Lustro (jak się odbijają)', 'arrow-left-right'],
		['Status', 'lock'],
		['Do wymyślenia / uwagi', 'message-square'],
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
			tdA.createSpan({ cls: 'ff-pg-arc-defs-badge', text: `fundament: ${row.arcASource}` });
		}
		tdA.addEventListener('click', () => callbacks.onEditDefinition(arcA.id, row.aspect, arcB.id));

		const tdB = tr.createEl('td', { cls: `ff-pg-mirror-cell${row.arcBText ? '' : ' is-empty'}` });
		tdB.createDiv({ text: row.arcBText || '—' });
		if (row.arcBSource) {
			tdB.createSpan({ cls: 'ff-pg-arc-defs-badge', text: `fundament: ${row.arcBSource}` });
		}
		tdB.addEventListener('click', () => callbacks.onEditDefinition(arcB.id, row.aspect, arcA.id));

		const tdMirror = tr.createEl('td', { cls: `ff-pg-mirror-cell${row.lustro ? '' : ' is-empty'}` });
		tdMirror.textContent = row.lustro || '—';
		tdMirror.addEventListener('click', () => callbacks.onEditDefinition(arcA.id, row.aspect, arcB.id));

		const tdStatus = tr.createEl('td', { cls: 'ff-pg-mirror-status' });
		const renderStatus = (label: string, stan?: string): void => {
			if (!stan) return;
			const slug = stan.trim().toLowerCase().replace(/[^a-ząćęłńóśźż]/g, '')
				.replace('ę', 'e').replace('ś', 's').replace('ł', 'l').replace('ó', 'o').replace('ć', 'c');
			tdStatus.createSpan({
				cls: `ff-pg-arc-defs-stan is-${slug}`,
				text: label ? `${label}: ${stan}` : stan,
			});
		};
		if (row.stanA && row.stanB && row.stanA === row.stanB) {
			renderStatus('', row.stanA);
		} else {
			renderStatus(arcA.id, row.stanA);
			renderStatus(arcB.id, row.stanB);
		}

		const tdNotes = tr.createEl('td', { cls: 'ff-pg-mirror-notes' });
		if (row.uwagiA) tdNotes.createDiv({ text: row.uwagiA });
		if (row.uwagiB && row.uwagiB !== row.uwagiA) {
			tdNotes.createDiv({ text: `${arcB.nazwa}: ${row.uwagiB}` });
		}
	}

	if (rows.length === 0) {
		const trEmpty = tbody.createEl('tr');
		trEmpty.createEl('td', {
			cls: 'ff-pg-arc-defs-empty',
			attr: { colspan: '6' },
			text: 'Brak aspektów spełniających wybrany filtr.',
		});
	}

	addResizableTableColumns(table, state, 'arc-mirror');
	return wrap;
}
