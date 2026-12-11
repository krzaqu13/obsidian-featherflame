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

export interface PlotGridSubplotsViewCallbacks {
	onSelectColumn: (subplotId: string, sub: string | null) => void;
	onSelectCell: (beatFilePath: string, colId: string, sub: string | null, colType: 'subplot') => void;
}

export function renderPlotGridSubplotsView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridSubplotsViewCallbacks,
): HTMLElement {
	const layout = container.createDiv('ff-pg-two-col-layout');
	const visibleSubs = state.data.subplots.filter(sub => !state.hiddenCols.has(sub.id));
	const activeSub = visibleSubs.find(s => s.id === state.selectedSubplotId) ?? visibleSubs[0];

	const mainContent = layout.createDiv('ff-pg-main-column');

	if (!activeSub) {
		mainContent.createDiv({
			cls: 'ff-pg-empty-panel',
			text: state.data.subplots.length === 0
				? 'Brak zdefiniowanych wątków (Class: Subplot).'
				: 'Wszystkie wątki są ukryte. Włącz je w menu „Widok" → „Widoczność kolumn".',
		});
		return layout;
	}

	if (!state.selectedSubplotId) {
		state.selectedSubplotId = activeSub.id;
	}

	// Baner opisu wątku
	if (activeSub.description) {
		const banner = mainContent.createDiv('ff-pg-subplot-banner');
		banner.createDiv({ cls: 'ff-pg-subplot-desc-text', text: activeSub.description });
	}

	// Tabela beatów
	const scrollWrap = mainContent.createDiv('ff-pg-scroll-wrap');
	const table = scrollWrap.createEl('table', { cls: 'ff-pg-arc-table' });
	addCtrlWheelZoom(scrollWrap, table, state);

	// THEAD
	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	renderNotionTh(trHead, { cls: 'ff-pg-th-num', label: '#', icon: 'hash' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-beat', label: 'Beat', icon: 'type' });

	const visibleDefs = visibleColumnSubcolumns(activeSub);
	const hasUnassigned = visibleDefs.length > 0
		&& hasUnassignedSectionEntries(state.data.beats, activeSub.id, 'subplot');
	const leaves: Array<{ slug: string | null; label: string }> = visibleDefs.length > 0
		? [
			...visibleDefs.map(s => ({ slug: s.slug, label: s.label })),
			...(hasUnassigned ? [{ slug: null, label: '(bez podkolumny)' }] : []),
		]
		: [{ slug: null, label: activeSub.nazwa }];
	const selectedColumn = state.selection?.kind === 'column' && state.selection.colId === activeSub.id
		? state.selection
		: null;
	for (const leaf of leaves) {
		const isSelected = !!selectedColumn && (selectedColumn.sub === undefined || selectedColumn.sub === leaf.slug);
		const th = renderNotionTh(trHead, {
			cls: `ff-pg-th-subcol${isSelected ? ' is-selected' : ''}`,
			label: leaf.label,
			icon: 'align-left',
		});
		th.addEventListener('click', () => callbacks.onSelectColumn(activeSub.id, leaf.slug));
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
			const values = cellValue(beat, activeSub.id, leaf.slug, 'subplot');
			const isCellSelected = state.selection?.kind === 'cell'
				&& state.selection.beatFilePath === beat.filePath
				&& state.selection.colId === activeSub.id
				&& state.selection.sub === leaf.slug;
			const isColumnActive = !!selectedColumn
				&& (selectedColumn.sub === undefined || selectedColumn.sub === leaf.slug);

			const td = tr.createEl('td', {
				cls: `ff-pg-arc-cell${isCellSelected ? ' is-selected' : ''}${isColumnActive ? ' is-column-active' : ''}${values.length === 0 ? ' is-empty' : ''}`,
			});

			renderCellEntriesInteractive(
				td, values, '+', 4, isColumnActive || isBeatSelected,
				getEntryStatuses(beat, cellKey(activeSub.id, leaf.slug, 'subplot')),
			);

			td.addEventListener('click', (e) => {
				e.stopPropagation();
				callbacks.onSelectCell(beat.filePath, activeSub.id, leaf.slug, 'subplot');
			});
		}
	}

	addResizableTableColumns(table, state, `subplot:${activeSub.id}`);
	return layout;
}
