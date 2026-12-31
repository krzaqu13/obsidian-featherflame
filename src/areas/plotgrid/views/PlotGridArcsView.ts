import { setIcon } from 'obsidian';
import type { PlotGridState } from '../state/PlotGridState';
import { createButton } from '../../../ui/button';
import { renderArcMirrorTable } from '../components/ArcMirrorTable';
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

export interface PlotGridArcsViewCallbacks {
	onSelectColumn: (arcId: string, sub: string | null) => void;
	onSelectCell: (beatFilePath: string, colId: string, sub: string | null, colType: 'arc') => void;
	/** Podwójne kliknięcie komórki otwiera edytor w oknie. */
	onEditCell?: (beatFilePath: string, colId: string, sub: string | null, colType: 'arc') => void;
	/** Podwójne kliknięcie nagłówka kolumny otwiera szczegóły kolumny. */
	onEditColumn?: (arcId: string, sub: string | null) => void;
	/** Podwójne kliknięcie wiersza beatu otwiera edytor beatu. */
	onEditBeat?: (beatFilePath: string) => void;
	/** Otwiera edytor własnej definicji podkolumny / aspektu (np. z tabeli Lustro). */
	onEditDefinition?: (arcId: string, sub: string, mirrorPartnerId?: string) => void;
	/** Otwiera notatkę postaci przypisanej jako owner arcu. */
	onOpenOwner?: (ownerName: string) => void;
	/** Przenosi użytkownika do zakładki Świat → Postacie (definicje, aspekty i fundamenty). */
	onOpenWorldCharacters?: (arcId?: string, ownerName?: string) => void;
	/** Odświeża widok po przełączeniu trybu lub filtra lokalnego. */
	onRefreshView?: () => void;
	/** Dodaje podkolumnę do aktywnego łuku — bez tworzenia nowego pliku. */
	onAddColumn?: (ownerId: string) => void;
	/** Menu nagłówka kolumny (prawo-klik) — odpowiednik menu z macierzy. */
	onColumnMenu?: ColumnMenuCallback;
}

export function renderPlotGridArcsView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridArcsViewCallbacks,
): HTMLElement {
	const layout = container.createDiv('ff-pg-two-col-layout');
	const selection = state.readNavigation().selection;
	const visibleArcs = state.readGridView().data.arcs.filter(arc => !state.readGridView().hiddenCols.has(arc.id));
	const activeArc = visibleArcs.find(a => a.id === state.readColumnView().selectedArcId) ?? visibleArcs[0];

	const mainContent = layout.createDiv('ff-pg-main-column');

	if (!activeArc) {
		const emptyPanel = mainContent.createDiv({ cls: 'ff-pg-empty-panel' });
		emptyPanel.createDiv({
			text: state.readGridView().data.arcs.length === 0
				? 'No arcs defined (Class: Arc).'
				: 'All arcs are hidden. Turn them on in “View” → “Column visibility”.',
		});
		if (callbacks.onOpenWorldCharacters) {
			const worldBtn = createButton(emptyPanel, 'pg-action', {
				cls: 'ff-pg-arc-world-btn',
				title: 'Go to Worldbuilding → Characters (foundations, definitions and aspects)',
				onClick: () => callbacks.onOpenWorldCharacters?.(),
			});
			setIcon(worldBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'users');
			worldBtn.createSpan({ text: 'Worldbuilding: Characters — Definitions and aspects' });
		}
		return layout;
	}

	if (!state.readColumnView().selectedArcId) {
		state.setActiveArcId(activeArc.id);
	}

	// Arc title bar with owner link, button to Worldbuilding → Characters, and Mirror toggle
	const topBar = mainContent.createDiv('ff-pg-arc-topbar');
	const titleGroup = topBar.createDiv('ff-pg-arc-topbar-left');
	titleGroup.createSpan({ cls: 'ff-pg-arc-topbar-title', text: activeArc.name });
	if (activeArc.owner) {
		const ownerBtn = createButton(titleGroup, 'base', {
			cls: 'ff-pg-arc-owner-btn',
			title: `Open character note “${activeArc.owner}”`,
			onClick: () => callbacks.onOpenOwner?.(activeArc.owner!),
		});
		setIcon(ownerBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'user');
		ownerBtn.createSpan({ text: activeArc.owner });
	}

	const rightActions = topBar.createDiv('ff-pg-arc-topbar-right');
	if (callbacks.onAddColumn) {
		const addBtn = createButton(rightActions, 'pg-action', {
			title: 'Add a subcolumn to this arc (no new file)',
			onClick: () => callbacks.onAddColumn?.(activeArc.id),
		});
		setIcon(addBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'plus');
		addBtn.createSpan({ text: '+ Column' });
	}
	if (callbacks.onOpenWorldCharacters) {
		const worldBtn = createButton(rightActions, 'pg-action', {
			cls: 'ff-pg-arc-world-btn',
			title: 'Go to Worldbuilding → Characters (foundations, definitions and aspects)',
			onClick: () => callbacks.onOpenWorldCharacters?.(activeArc.id, activeArc.owner),
		});
		setIcon(worldBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'users');
		worldBtn.createSpan({ text: 'Definitions and aspects' });
		setIcon(worldBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'arrow-up-right');
	}

	if (visibleArcs.length >= 2) {
		const modeToggle = rightActions.createDiv('ff-pg-arc-mode-toggle');
		createButton(modeToggle, 'base', {
			cls: `ff-pg-pill-btn${state.readColumnView().arcsViewMode === 'single' ? ' is-active' : ''}`,
			text: 'Single arc',
			onClick: () => {
				if (state.readColumnView().arcsViewMode === 'single') return;
				state.setArcsViewMode('single');
				callbacks.onRefreshView?.();
			},
		});

		createButton(modeToggle, 'base', {
			cls: `ff-pg-pill-btn${state.readColumnView().arcsViewMode === 'mirror' ? ' is-active' : ''}`,
			text: 'Comparison (Mirror)',
			onClick: () => {
				if (state.readColumnView().arcsViewMode === 'mirror') return;
				state.setArcsViewMode('mirror');
				callbacks.onRefreshView?.();
			},
		});
	}

	if (state.readColumnView().arcsViewMode === 'mirror' && visibleArcs.length >= 2 && callbacks.onEditDefinition) {
		renderArcMirrorTable(mainContent, visibleArcs, state, {
			onEditDefinition: callbacks.onEditDefinition,
			onFilterOrSelectionChange: () => callbacks.onRefreshView?.(),
			onColumnMenu: callbacks.onColumnMenu,
		});
		return layout;
	}

	// Tabela beatów × podkolumny wybranego Arcu
	const scrollWrap = mainContent.createDiv('ff-pg-scroll-wrap');
	const { table, enableColumnResize } = createGridTable(scrollWrap, state, 'ff-pg-arc-table', `arc:${activeArc.id}`);

	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	renderNotionTh(trHead, { cls: 'ff-pg-th-num', label: '#', icon: 'hash' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-beat', label: 'Beat', icon: 'type' });

	const visibleDefs = visibleColumnSubcolumns(activeArc);
	const hasUnassigned = visibleDefs.length > 0
		&& hasUnassignedSectionEntries(state.readGridView().data.beats, activeArc.id, 'arc');
	const leaves: Array<{ slug: string | null; label: string }> = visibleDefs.length > 0
		? [
			...visibleDefs.map(s => ({
				slug: s.slug,
				label: columnSubcolumns(activeArc).length === 1 ? activeArc.name : s.label,
			})),
			...(hasUnassigned ? [{ slug: null, label: '(no subcolumn)' }] : []),
		]
		: [{ slug: null, label: activeArc.name }];
	const selectedColumn = selection?.kind === 'column' && selection.colId === activeArc.id
		? selection
		: null;
	for (const leaf of leaves) {
		const isSelected = !!selectedColumn && (selectedColumn.sub === undefined || selectedColumn.sub === leaf.slug);
		const th = renderNotionTh(trHead, {
			cls: `ff-pg-th-subcol${isSelected ? ' is-selected' : ''}`,
			label: leaf.label,
			icon: 'align-left',
		});
		th.addEventListener('click', () => callbacks.onSelectColumn(activeArc.id, leaf.slug));
		th.addEventListener('dblclick', (e) => {
			e.preventDefault();
			e.stopPropagation();
			callbacks.onEditColumn?.(activeArc.id, leaf.slug);
		});
		th.addEventListener('contextmenu', (event: MouseEvent) => {
			openColumnMenuFromHeader(state, activeArc.id, leaf.slug, callbacks.onColumnMenu, event);
		});
	}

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
			const values = cellValue(beat, activeArc.id, leaf.slug, 'arc');
			const isCellSelected = selection?.kind === 'cell'
				&& selection.beatFilePath === beat.filePath
				&& selection.colId === activeArc.id
				&& selection.sub === leaf.slug;
			const isColumnActive = !!selectedColumn
				&& (selectedColumn.sub === undefined || selectedColumn.sub === leaf.slug);

			const td = tr.createEl('td', {
				cls: `ff-pg-arc-cell${isCellSelected ? ' is-selected' : ''}${isColumnActive ? ' is-column-active' : ''}${values.length === 0 ? ' is-empty' : ''}`,
			});

			renderCellEntriesInteractive(
				td, values, '—', 4, isColumnActive || isBeatSelected,
				getEntryStatuses(beat, cellKey(activeArc.id, leaf.slug, 'arc')),
			);

			td.addEventListener('click', (e) => {
				e.stopPropagation();
				callbacks.onSelectCell(beat.filePath, activeArc.id, leaf.slug, 'arc');
			});
			td.addEventListener('dblclick', (e) => {
				e.preventDefault();
				e.stopPropagation();
				callbacks.onEditCell?.(beat.filePath, activeArc.id, leaf.slug, 'arc');
			});
		}
	}

	enableColumnResize();
	return layout;
}
