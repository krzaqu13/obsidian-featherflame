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

export interface PlotGridMechanicsViewCallbacks {
	onSelectColumn: (mechanicId: string, sub: string | null) => void;
	onSelectCell: (beatFilePath: string, colId: string, sub: string | null, colType: 'mechanic') => void;
	/** Double-clicking a cell opens the editor in a window. */
	onEditCell?: (beatFilePath: string, colId: string, sub: string | null, colType: 'mechanic') => void;
	/** Double-clicking a column header opens the column details. */
	onEditColumn?: (mechanicId: string, sub: string | null) => void;
	/** Double-clicking a beat row opens the beat editor. */
	onEditBeat?: (beatFilePath: string) => void;
	/** Adds a subcolumn to the active mechanic — without creating a new file. */
	onAddColumn?: (ownerId: string) => void;
	/** Column header menu (right-click) — equivalent to the matrix menu. */
	onColumnMenu?: ColumnMenuCallback;
}

export function renderPlotGridMechanicsView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridMechanicsViewCallbacks,
): HTMLElement {
	const layout = container.createDiv('ff-pg-two-col-layout');
	const selection = state.readNavigation().selection;
	const visibleMechs = state.readGridView().data.mechanics.filter(mech => !state.readGridView().hiddenCols.has(mech.id));
	const activeMech = visibleMechs.find(m => m.id === state.readColumnView().selectedMechanicId) ?? visibleMechs[0];

	const mainContent = layout.createDiv('ff-pg-main-column');

	if (!activeMech) {
		mainContent.createDiv({
			cls: 'ff-pg-empty-panel',
			text: state.readGridView().data.mechanics.length === 0
				? 'No mechanics defined (Class: Mechanic).'
				: 'All mechanics are hidden. Turn them on in “View” → “Column visibility”.',
		});
		return layout;
	}

	if (!state.readColumnView().selectedMechanicId) {
		state.setActiveMechanicId(activeMech.id);
	}

	const toolbar = mainContent.createDiv('ff-pg-column-toolbar');
	toolbar.createSpan({ cls: 'ff-pg-arc-topbar-title', text: activeMech.name });
	if (callbacks.onAddColumn) {
		const addBtn = createButton(toolbar, 'pg-action', {
			title: 'Add a subcolumn to this mechanic (no new file)',
			onClick: () => callbacks.onAddColumn?.(activeMech.id),
		});
		setIcon(addBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'plus');
		addBtn.createSpan({ text: '+ Column' });
	}

	// Mechanic table
	const scrollWrap = mainContent.createDiv('ff-pg-scroll-wrap');
	const { table, enableColumnResize } = createGridTable(scrollWrap, state, 'ff-pg-arc-table', `mechanic:${activeMech.id}`);

	const visibleDefs = visibleColumnSubcolumns(activeMech);
	let leaves: Array<{ slug: string | null; label: string }> = visibleDefs.map(s => ({
		slug: s.slug,
		label: columnSubcolumns(activeMech).length === 1 ? activeMech.name : s.label,
	}));
	if (leaves.length === 0 && activeMech.id === 'dosing') {
		leaves = [
			{ slug: 'allowed', label: 'Allowed' },
			{ slug: 'not-allowed', label: 'Not allowed' },
			{ slug: 'note', label: 'Note' },
		];
	} else if (leaves.length > 0 && hasUnassignedSectionEntries(state.readGridView().data.beats, activeMech.id, 'mechanic')) {
		leaves.push({ slug: null, label: '(no subcolumn)' });
	}
	if (leaves.length === 0) {
		leaves = [{ slug: null, label: activeMech.name }];
	}

	// THEAD
	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	renderNotionTh(trHead, { cls: 'ff-pg-th-num', label: '#', icon: 'hash' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-beat', label: 'Beat', icon: 'type' });

	const selectedColumn = selection?.kind === 'column' && selection.colId === activeMech.id
		? selection
		: null;
	for (const leaf of leaves) {
		const isSelected = !!selectedColumn && (selectedColumn.sub === undefined || selectedColumn.sub === leaf.slug);
		const th = renderNotionTh(trHead, {
			cls: `ff-pg-th-subcol${isSelected ? ' is-selected' : ''}`,
			label: leaf.label,
			icon: 'sliders-horizontal',
		});
		th.addEventListener('click', () => callbacks.onSelectColumn(activeMech.id, leaf.slug));
		th.addEventListener('dblclick', (e) => {
			e.preventDefault();
			e.stopPropagation();
			callbacks.onEditColumn?.(activeMech.id, leaf.slug);
		});
		th.addEventListener('contextmenu', (event: MouseEvent) => {
			openColumnMenuFromHeader(state, activeMech.id, leaf.slug, callbacks.onColumnMenu, event);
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
			const values = cellValue(beat, activeMech.id, leaf.slug, 'mechanic');
			const isCellSelected = selection?.kind === 'cell'
				&& selection.beatFilePath === beat.filePath
				&& selection.colId === activeMech.id
				&& selection.sub === leaf.slug;
			const isColumnActive = !!selectedColumn
				&& (selectedColumn.sub === undefined || selectedColumn.sub === leaf.slug);

			const isAllowed = leaf.label.toLowerCase() === 'allowed';
			const isForbidden = leaf.label.toLowerCase() === 'not allowed';

			const td = tr.createEl('td', {
				cls: `ff-pg-arc-cell${isCellSelected ? ' is-selected' : ''}${isColumnActive ? ' is-column-active' : ''}${values.length === 0 ? ' is-empty' : ''}${isAllowed ? ' is-allowed' : ''}${isForbidden ? ' is-forbidden' : ''}`,
			});

			renderCellEntriesInteractive(
				td, values, '—', 4, isColumnActive || isBeatSelected,
				getEntryStatuses(beat, cellKey(activeMech.id, leaf.slug, 'mechanic')),
			);

			td.addEventListener('click', (e) => {
				e.stopPropagation();
				callbacks.onSelectCell(beat.filePath, activeMech.id, leaf.slug, 'mechanic');
			});
			td.addEventListener('dblclick', (e) => {
				e.preventDefault();
				e.stopPropagation();
				callbacks.onEditCell?.(beat.filePath, activeMech.id, leaf.slug, 'mechanic');
			});
		}
	}

	enableColumnResize();
	return layout;
}
