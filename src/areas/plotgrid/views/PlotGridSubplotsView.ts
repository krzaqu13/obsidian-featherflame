import { setIcon } from 'obsidian';
import type { PlotGridState } from '../state/PlotGridState';
import { createButton } from '../../../ui/button';
import {
	cellKey,
	cellValue,
	columnSubcolumns,
	getEntryStatuses,
	hasUnassignedSectionEntries,
	visibleColumnSubcolumns,
} from '../../../services/PlotGridReader';
import { renderCellEntriesInteractive } from '../components/CellEntryRenderer';
import { renderNotionTh } from '../components/NotionTableHeader';
import { openColumnMenuFromHeader, type ColumnMenuCallback } from '../components/ColumnHeaderMenu';
import { createGridTable } from '../components/GridTable';

export interface PlotGridSubplotsViewCallbacks {
	onSelectColumn: (subplotId: string, sub: string | null) => void;
	onSelectCell: (beatFilePath: string, colId: string, sub: string | null, colType: 'subplot') => void;
	/** Podwójne kliknięcie komórki otwiera edytor w oknie. */
	onEditCell?: (beatFilePath: string, colId: string, sub: string | null, colType: 'subplot') => void;
	/** Podwójne kliknięcie nagłówka kolumny otwiera szczegóły kolumny. */
	onEditColumn?: (subplotId: string, sub: string | null) => void;
	/** Podwójne kliknięcie wiersza beatu otwiera edytor beatu. */
	onEditBeat?: (beatFilePath: string) => void;
	/** Dodaje podkolumnę do aktywnego wątku — bez tworzenia nowego pliku. */
	onAddColumn?: (ownerId: string) => void;
	/** Menu nagłówka kolumny (prawo-klik) — odpowiednik menu z macierzy. */
	onColumnMenu?: ColumnMenuCallback;
}

export function renderPlotGridSubplotsView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridSubplotsViewCallbacks,
): HTMLElement {
	const layout = container.createDiv('ff-pg-two-col-layout');
	const selection = state.readNavigation().selection;
	const visibleSubs = state.readGridView().data.subplots.filter(sub => !state.readGridView().hiddenCols.has(sub.id));
	const activeSub = visibleSubs.find(s => s.id === state.readColumnView().selectedSubplotId) ?? visibleSubs[0];

	const mainContent = layout.createDiv('ff-pg-main-column');

	if (!activeSub) {
		mainContent.createDiv({
			cls: 'ff-pg-empty-panel',
			text: state.readGridView().data.subplots.length === 0
				? 'No subplots defined (Class: Subplot).'
				: 'All subplots are hidden. Turn them on in “View” → “Column visibility”.',
		});
		return layout;
	}

	if (!state.readColumnView().selectedSubplotId) {
		state.setActiveSubplotId(activeSub.id);
	}

	const toolbar = mainContent.createDiv('ff-pg-column-toolbar');
	toolbar.createSpan({ cls: 'ff-pg-arc-topbar-title', text: activeSub.name });
	if (callbacks.onAddColumn) {
		const addBtn = createButton(toolbar, 'pg-action', {
			title: 'Add a subcolumn to this subplot (no new file)',
			onClick: () => callbacks.onAddColumn?.(activeSub.id),
		});
		setIcon(addBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'plus');
		addBtn.createSpan({ text: '+ Column' });
	}

	// Baner opisu wątku
	if (activeSub.description) {
		const banner = mainContent.createDiv('ff-pg-subplot-banner');
		banner.createDiv({ cls: 'ff-pg-subplot-desc-text', text: activeSub.description });
	}

	// Tabela beatów
	const scrollWrap = mainContent.createDiv('ff-pg-scroll-wrap');
	const { table, enableColumnResize } = createGridTable(scrollWrap, state, 'ff-pg-arc-table', `subplot:${activeSub.id}`);

	// THEAD
	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	renderNotionTh(trHead, { cls: 'ff-pg-th-num', label: '#', icon: 'hash' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-beat', label: 'Beat', icon: 'type' });

	const visibleDefs = visibleColumnSubcolumns(activeSub);
	const hasUnassigned = visibleDefs.length > 0
		&& hasUnassignedSectionEntries(state.readGridView().data.beats, activeSub.id, 'subplot');
	const leaves: Array<{ slug: string | null; label: string }> = visibleDefs.length > 0
		? [
			...visibleDefs.map(s => ({
				slug: s.slug,
				label: columnSubcolumns(activeSub).length === 1 ? activeSub.name : s.label,
			})),
			...(hasUnassigned ? [{ slug: null, label: '(no subcolumn)' }] : []),
		]
		: [{ slug: null, label: activeSub.name }];
	const selectedColumn = selection?.kind === 'column' && selection.colId === activeSub.id
		? selection
		: null;
	for (const leaf of leaves) {
		const isSelected = !!selectedColumn && (selectedColumn.sub === undefined || selectedColumn.sub === leaf.slug);
		const th = renderNotionTh(trHead, {
			cls: `ff-pg-th-subcol${isSelected ? ' is-selected' : ''}`,
			label: leaf.label,
			icon: 'align-left',
		});
		th.addEventListener('click', () => callbacks.onSelectColumn(activeSub.id, leaf.slug));
		th.addEventListener('dblclick', (e) => {
			e.preventDefault();
			e.stopPropagation();
			callbacks.onEditColumn?.(activeSub.id, leaf.slug);
		});
		th.addEventListener('contextmenu', (event: MouseEvent) => {
			openColumnMenuFromHeader(state, activeSub.id, leaf.slug, callbacks.onColumnMenu, event);
		});
	}

	// TBODY
	const tbody = table.createEl('tbody');
	for (const beat of state.readGridView().data.beats) {
		const tr = tbody.createEl('tr', { cls: 'ff-pg-arc-tr' });
		tr.createEl('td', { cls: 'ff-pg-td-num', text: String(beat.order) });
		const tdBeat = tr.createEl('td', { cls: 'ff-pg-td-beat', text: beat.name });
		tdBeat.addEventListener('dblclick', (e) => {
			e.preventDefault();
			e.stopPropagation();
			callbacks.onEditBeat?.(beat.filePath);
		});
		const isBeatSelected = selection?.kind === 'beat'
			&& selection.beatFilePath === beat.filePath;

		for (const leaf of leaves) {
			const values = cellValue(beat, activeSub.id, leaf.slug, 'subplot');
			const isCellSelected = selection?.kind === 'cell'
				&& selection.beatFilePath === beat.filePath
				&& selection.colId === activeSub.id
				&& selection.sub === leaf.slug;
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
			td.addEventListener('dblclick', (e) => {
				e.preventDefault();
				e.stopPropagation();
				callbacks.onEditCell?.(beat.filePath, activeSub.id, leaf.slug, 'subplot');
			});
		}
	}

	enableColumnResize();
	return layout;
}
