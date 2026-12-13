import { setIcon } from 'obsidian';
import type { GridCol, PlotGridState } from '../state/PlotGridState';
import type { PlotGridCustomArea } from '../tabRegistry';
import {
	cellKey,
	cellValue,
	columnSubcolumns,
	getEntryStatuses,
	hasUnassignedSectionEntries,
	visibleColumnSubcolumns,
} from '../../../../services/PlotGridReader';
import { renderCellEntriesInteractive } from '../components/CellEntryRenderer';
import { addResizableTableColumns } from '../components/ColumnResizer';
import { addCtrlWheelZoom } from './PlotGridMatrixView';
import { renderNotionTh } from '../components/NotionTableHeader';
import { openColumnMenuFromHeader, type ColumnMenuCallback } from '../components/ColumnHeaderMenu';

export interface PlotGridCustomAreaViewOptions {
	area: PlotGridCustomArea;
	cols: GridCol[];
	onSelectColumn: (colId: string, sub: string | null) => void;
	onSelectCell: (beatFilePath: string, colId: string, sub: string | null) => void;
	/** Podwójne kliknięcie komórki otwiera edytor w oknie. */
	onEditCell?: (beatFilePath: string, colId: string, sub: string | null) => void;
	/** Podwójne kliknięcie nagłówka kolumny otwiera edytor kolumny. */
	onEditColumn?: (colId: string, sub: string | null) => void;
	/** Podwójne kliknięcie wiersza beatu otwiera edytor beatu. */
	onEditBeat?: (beatFilePath: string) => void;
	onColumnMenu?: ColumnMenuCallback;
	onAddColumn?: (ownerId: string) => void;
	onCreateOwner?: () => void;
	onRefreshView?: () => void;
}

/** Ogólny widok kolumn własnej zakładki (`area:<id>`) — beaty × podkolumny właściciela. */
export function renderPlotGridCustomAreaView(
	container: HTMLElement,
	state: PlotGridState,
	options: PlotGridCustomAreaViewOptions,
): HTMLElement {
	const layout = container.createDiv('ff-pg-two-col-layout');
	const main = layout.createDiv('ff-pg-main-column');
	const { area, cols } = options;

	const toolbar = main.createDiv('ff-pg-column-toolbar');
	toolbar.createSpan({ cls: 'ff-pg-arc-topbar-title', text: area.name });
	if (area.color) {
		const dot = toolbar.createSpan({ cls: 'ff-pg-col-dot' });
		dot.style.background = area.color;
	}
	if (options.onCreateOwner) {
		const ownerBtn = toolbar.createEl('button', {
			cls: 'ff-pg-action-btn',
			attr: { type: 'button', title: 'Nowy właściciel (Class: Arc) w folderze zakładki' },
		});
		setIcon(ownerBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'file-plus-2');
		ownerBtn.createSpan({ text: '+ Nowy właściciel' });
		ownerBtn.addEventListener('click', () => options.onCreateOwner?.());
	}
	if (options.onAddColumn && cols.length > 0) {
		const addBtn = toolbar.createEl('button', {
			cls: 'ff-pg-action-btn',
			attr: { type: 'button', title: 'Dodaj podkolumnę do aktywnego właściciela' },
		});
		setIcon(addBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'plus');
		addBtn.createSpan({ text: '+ Kolumna' });
		addBtn.addEventListener('click', () => options.onAddColumn?.(cols[0]!.source.id));
	}

	if (cols.length === 0) {
		const empty = main.createDiv({ cls: 'ff-pg-empty-panel' });
		empty.createDiv({
			text: `Brak właścicieli w folderze „${area.folder}". Dodaj plik Class: Arc przyciskiem „+ Nowy właściciel".`,
		});
		return layout;
	}

	const activeCol = cols.find(col => col.source.id === state.selectedArcId) ?? cols[0]!;
	state.selectedArcId = activeCol.source.id;

	const scrollWrap = main.createDiv('ff-pg-scroll-wrap');
	const table = scrollWrap.createEl('table', { cls: 'ff-pg-arc-table' });
	addCtrlWheelZoom(scrollWrap, table, state);

	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	renderNotionTh(trHead, { cls: 'ff-pg-th-num', label: '#', icon: 'hash' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-beat', label: 'Beat', icon: 'type' });

	const visible = visibleColumnSubcolumns(activeCol.source);
	const hasUnassigned = visible.length > 0
		&& hasUnassignedSectionEntries(state.data.beats, activeCol.source.id, 'arc');
	const leaves: Array<{ slug: string | null; label: string }> = visible.length > 0
		? [
			...visible.map(sub => ({
				slug: sub.slug,
				label: columnSubcolumns(activeCol.source).length === 1 ? activeCol.source.nazwa : sub.label,
			})),
			...(hasUnassigned ? [{ slug: null, label: '(bez podkolumny)' }] : []),
		]
		: [{ slug: null, label: activeCol.source.nazwa }];
	const selectedColumn = state.selection?.kind === 'column' && state.selection.colId === activeCol.source.id
		? state.selection
		: null;

	for (const leaf of leaves) {
		const isSelected = !!selectedColumn && (selectedColumn.sub === undefined || selectedColumn.sub === leaf.slug);
		const th = renderNotionTh(trHead, {
			cls: `ff-pg-th-subcol${isSelected ? ' is-selected' : ''}`,
			label: leaf.label,
			icon: 'align-left',
		});
		th.addEventListener('click', () => options.onSelectColumn(activeCol.source.id, leaf.slug));
		th.addEventListener('dblclick', (event) => {
			event.preventDefault();
			event.stopPropagation();
			options.onEditColumn?.(activeCol.source.id, leaf.slug);
		});
		th.addEventListener('contextmenu', (event: MouseEvent) => {
			// Własny obszar ma własną listę kolumn — nie tę z głównej siatki.
			openColumnMenuFromHeader(
				state, activeCol.source.id, leaf.slug, options.onColumnMenu, event, cols,
			);
		});
	}

	const tbody = table.createEl('tbody');
	for (const beat of state.data.beats) {
		const tr = tbody.createEl('tr', { cls: 'ff-pg-arc-tr' });
		tr.createEl('td', { cls: 'ff-pg-td-num', text: String(beat.order) });
		const tdBeat = tr.createEl('td', { cls: 'ff-pg-td-beat', text: beat.name });
		tdBeat.addEventListener('dblclick', (event) => {
			event.preventDefault();
			event.stopPropagation();
			options.onEditBeat?.(beat.filePath);
		});
		const isBeatSelected = state.selection?.kind === 'beat' && state.selection.beatFilePath === beat.filePath;

		for (const leaf of leaves) {
			const values = cellValue(beat, activeCol.source.id, leaf.slug, 'arc');
			const isCellSelected = state.selection?.kind === 'cell'
				&& state.selection.beatFilePath === beat.filePath
				&& state.selection.colId === activeCol.source.id
				&& state.selection.sub === leaf.slug;
			const isColumnActive = !!selectedColumn
				&& (selectedColumn.sub === undefined || selectedColumn.sub === leaf.slug);
			const td = tr.createEl('td', {
				cls: `ff-pg-arc-cell${isCellSelected ? ' is-selected' : ''}${isColumnActive ? ' is-column-active' : ''}${values.length === 0 ? ' is-empty' : ''}`,
			});
			renderCellEntriesInteractive(
				td, values, '—', 4, isColumnActive || isBeatSelected,
				getEntryStatuses(beat, cellKey(activeCol.source.id, leaf.slug, 'arc')),
			);
			td.addEventListener('click', (event) => {
				event.stopPropagation();
				options.onSelectCell(beat.filePath, activeCol.source.id, leaf.slug);
			});
			td.addEventListener('dblclick', (event) => {
				event.preventDefault();
				event.stopPropagation();
				options.onEditCell?.(beat.filePath, activeCol.source.id, leaf.slug);
			});
		}
	}

	addResizableTableColumns(table, state, `area:${area.id}:${activeCol.source.id}`);
	return layout;
}
