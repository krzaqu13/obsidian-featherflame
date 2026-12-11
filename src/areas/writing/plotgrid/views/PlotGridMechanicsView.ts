import type { PlotGridState } from '../state/PlotGridState';
import {
	cellKey,
	cellValue,
	getEntryStatuses,
	hasUnassignedSectionEntries,
	visibleColumnSubcolumns,
} from '../../../../services/PlotGridReader';
import { renderCellEntriesInteractive } from '../components/CellEntryRenderer';
import { addResizableTableColumns } from '../components/ColumnResizer';
import { addCtrlWheelZoom } from './PlotGridMatrixView';
import { renderNotionTh } from '../components/NotionTableHeader';

export interface PlotGridMechanicsViewCallbacks {
	onSelectColumn: (mechanicId: string, sub: string | null) => void;
	onSelectCell: (beatFilePath: string, colId: string, sub: string | null, colType: 'mechanic') => void;
}

export function renderPlotGridMechanicsView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridMechanicsViewCallbacks,
): HTMLElement {
	const layout = container.createDiv('ff-pg-two-col-layout');
	const visibleMechs = state.data.mechanics.filter(mech => !state.hiddenCols.has(mech.id));
	const activeMech = visibleMechs.find(m => m.id === state.selectedMechanicId) ?? visibleMechs[0];

	const mainContent = layout.createDiv('ff-pg-main-column');

	if (!activeMech) {
		mainContent.createDiv({
			cls: 'ff-pg-empty-panel',
			text: state.data.mechanics.length === 0
				? 'Brak zdefiniowanych mechanik (Class: Mechanic).'
				: 'Wszystkie mechaniki są ukryte. Włącz je w menu „Widok" → „Widoczność kolumn".',
		});
		return layout;
	}

	if (!state.selectedMechanicId) {
		state.selectedMechanicId = activeMech.id;
	}

	// Tabela mechaniki
	const scrollWrap = mainContent.createDiv('ff-pg-scroll-wrap');
	const table = scrollWrap.createEl('table', { cls: 'ff-pg-arc-table' });
	addCtrlWheelZoom(scrollWrap, table, state);

	// Ustal liście (podkolumny): jeśli brak, a to dosing/dawkowanie, domyślne to Wolno, Nie wolno, Notatka
	const visibleDefs = visibleColumnSubcolumns(activeMech);
	let leaves: Array<{ slug: string | null; label: string }> = visibleDefs.map(s => ({ slug: s.slug, label: s.label }));
	if (leaves.length === 0 && (activeMech.id === 'dosing' || activeMech.id === 'dawkowanie')) {
		leaves = [
			{ slug: 'wolno', label: 'Wolno' },
			{ slug: 'nie-wolno', label: 'Nie wolno' },
			{ slug: 'notatka', label: 'Notatka' },
		];
	} else if (leaves.length > 0 && hasUnassignedSectionEntries(state.data.beats, activeMech.id, 'mechanic')) {
		leaves.push({ slug: null, label: '(bez podkolumny)' });
	}
	if (leaves.length === 0) {
		leaves = [{ slug: null, label: activeMech.nazwa }];
	}

	// THEAD
	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	renderNotionTh(trHead, { cls: 'ff-pg-th-num', label: '#', icon: 'hash' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-beat', label: 'Beat', icon: 'type' });

	const selectedColumn = state.selection?.kind === 'column' && state.selection.colId === activeMech.id
		? state.selection
		: null;
	for (const leaf of leaves) {
		const isSelected = !!selectedColumn && (selectedColumn.sub === undefined || selectedColumn.sub === leaf.slug);
		const th = renderNotionTh(trHead, {
			cls: `ff-pg-th-subcol${isSelected ? ' is-selected' : ''}`,
			label: leaf.label,
			icon: 'sliders-horizontal',
		});
		th.addEventListener('click', () => callbacks.onSelectColumn(activeMech.id, leaf.slug));
	}

	// TBODY
	const tbody = table.createEl('tbody');
	for (const beat of state.data.beats) {
		const tr = tbody.createEl('tr', { cls: 'ff-pg-arc-tr' });
		tr.createEl('td', { cls: 'ff-pg-td-num', text: String(beat.order) });
		tr.createEl('td', { cls: 'ff-pg-td-beat', text: beat.name });
		const isBeatSelected = state.selection?.kind === 'beat'
			&& state.selection.beatFilePath === beat.filePath;

		for (const leaf of leaves) {
			const values = cellValue(beat, activeMech.id, leaf.slug, 'mechanic');
			const isCellSelected = state.selection?.kind === 'cell'
				&& state.selection.beatFilePath === beat.filePath
				&& state.selection.colId === activeMech.id
				&& state.selection.sub === leaf.slug;
			const isColumnActive = !!selectedColumn
				&& (selectedColumn.sub === undefined || selectedColumn.sub === leaf.slug);

			const isWolno = leaf.label.toLowerCase() === 'wolno';
			const isNieWolno = leaf.label.toLowerCase() === 'nie wolno';

			const td = tr.createEl('td', {
				cls: `ff-pg-arc-cell${isCellSelected ? ' is-selected' : ''}${isColumnActive ? ' is-column-active' : ''}${values.length === 0 ? ' is-empty' : ''}${isWolno ? ' is-wolno' : ''}${isNieWolno ? ' is-nie-wolno' : ''}`,
			});

			renderCellEntriesInteractive(
				td, values, '—', 4, isColumnActive || isBeatSelected,
				getEntryStatuses(beat, cellKey(activeMech.id, leaf.slug, 'mechanic')),
			);

			td.addEventListener('click', (e) => {
				e.stopPropagation();
				callbacks.onSelectCell(beat.filePath, activeMech.id, leaf.slug, 'mechanic');
			});
		}
	}

	addResizableTableColumns(table, state, `mechanic:${activeMech.id}`);
	return layout;
}
