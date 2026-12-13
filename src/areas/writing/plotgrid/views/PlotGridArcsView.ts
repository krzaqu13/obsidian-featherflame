import { setIcon } from 'obsidian';
import type { PlotGridState } from '../state/PlotGridState';
import { renderArcMirrorTable } from '../components/ArcMirrorTable';
import { addResizableTableColumns } from '../components/ColumnResizer';
import {
	cellKey,
	cellValue,
	columnSubcolumns,
	getEntryStatuses,
	hasUnassignedSectionEntries,
	visibleColumnSubcolumns,
} from '../../../../services/PlotGridReader';
import { renderCellEntriesInteractive } from '../components/CellEntryRenderer';
import { addCtrlWheelZoom } from './PlotGridMatrixView';
import { renderNotionTh } from '../components/NotionTableHeader';
import { openColumnMenuFromHeader, type ColumnMenuCallback } from '../components/ColumnHeaderMenu';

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
	const visibleArcs = state.data.arcs.filter(arc => !state.hiddenCols.has(arc.id));
	const activeArc = visibleArcs.find(a => a.id === state.selectedArcId) ?? visibleArcs[0];

	const mainContent = layout.createDiv('ff-pg-main-column');

	if (!activeArc) {
		const emptyPanel = mainContent.createDiv({ cls: 'ff-pg-empty-panel' });
		emptyPanel.createDiv({
			text: state.data.arcs.length === 0
				? 'Brak zdefiniowanych łuków (Class: Arc).'
				: 'Wszystkie łuki są ukryte. Włącz je w menu „Widok" → „Widoczność kolumn".',
		});
		if (callbacks.onOpenWorldCharacters) {
			const worldBtn = emptyPanel.createEl('button', {
				cls: 'ff-pg-action-btn ff-pg-arc-world-btn',
				attr: {
					type: 'button',
					title: 'Przejdź do Świat → Postacie (fundamenty, definicje i aspekty)',
				},
			});
			setIcon(worldBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'users');
			worldBtn.createSpan({ text: 'Świat: Postacie — Definicje i aspekty' });
			worldBtn.addEventListener('click', () => callbacks.onOpenWorldCharacters?.());
		}
		return layout;
	}

	if (!state.selectedArcId) {
		state.selectedArcId = activeArc.id;
	}

	// Pasek tytułowy łuku z linkiem do właściciela, przyciskiem do Świat → Postacie i przełącznikiem Lustra
	const topBar = mainContent.createDiv('ff-pg-arc-topbar');
	const titleGroup = topBar.createDiv('ff-pg-arc-topbar-left');
	titleGroup.createSpan({ cls: 'ff-pg-arc-topbar-title', text: activeArc.nazwa });
	if (activeArc.owner) {
		const ownerBtn = titleGroup.createEl('button', {
			cls: 'ff-pg-arc-owner-btn',
			attr: { type: 'button', title: `Otwórz notatkę postaci „${activeArc.owner}"` },
		});
		setIcon(ownerBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'user');
		ownerBtn.createSpan({ text: activeArc.owner });
		ownerBtn.addEventListener('click', () => callbacks.onOpenOwner?.(activeArc.owner!));
	}

	const rightActions = topBar.createDiv('ff-pg-arc-topbar-right');
	if (callbacks.onAddColumn) {
		const addBtn = rightActions.createEl('button', {
			cls: 'ff-pg-action-btn',
			attr: { type: 'button', title: 'Dodaj podkolumnę do tego łuku (bez nowego pliku)' },
		});
		setIcon(addBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'plus');
		addBtn.createSpan({ text: '+ Kolumna' });
		addBtn.addEventListener('click', () => callbacks.onAddColumn?.(activeArc.id));
	}
	if (callbacks.onOpenWorldCharacters) {
		const worldBtn = rightActions.createEl('button', {
			cls: 'ff-pg-action-btn ff-pg-arc-world-btn',
			attr: {
				type: 'button',
				title: 'Przejdź do Świat → Postacie (fundamenty, definicje i aspekty)',
			},
		});
		setIcon(worldBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'users');
		worldBtn.createSpan({ text: 'Definicje i aspekty' });
		setIcon(worldBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'arrow-up-right');
		worldBtn.addEventListener('click', () => {
			callbacks.onOpenWorldCharacters?.(activeArc.id, activeArc.owner);
		});
	}

	if (visibleArcs.length >= 2) {
		const modeToggle = rightActions.createDiv('ff-pg-arc-mode-toggle');
		const singleBtn = modeToggle.createEl('button', {
			cls: `ff-pg-pill-btn${state.arcsViewMode === 'single' ? ' is-active' : ''}`,
			text: 'Pojedynczy łuk',
			attr: { type: 'button' },
		});
		singleBtn.addEventListener('click', () => {
			if (state.arcsViewMode === 'single') return;
			state.arcsViewMode = 'single';
			callbacks.onRefreshView?.();
		});

		const mirrorBtn = modeToggle.createEl('button', {
			cls: `ff-pg-pill-btn${state.arcsViewMode === 'mirror' ? ' is-active' : ''}`,
			text: 'Porównanie (Lustro)',
			attr: { type: 'button' },
		});
		mirrorBtn.addEventListener('click', () => {
			if (state.arcsViewMode === 'mirror') return;
			state.arcsViewMode = 'mirror';
			callbacks.onRefreshView?.();
		});
	}

	if (state.arcsViewMode === 'mirror' && visibleArcs.length >= 2 && callbacks.onEditDefinition) {
		renderArcMirrorTable(mainContent, visibleArcs, state, {
			onEditDefinition: callbacks.onEditDefinition,
			onFilterOrSelectionChange: () => callbacks.onRefreshView?.(),
			onColumnMenu: callbacks.onColumnMenu,
		});
		return layout;
	}

	// Tabela beatów × podkolumny wybranego Arcu
	const scrollWrap = mainContent.createDiv('ff-pg-scroll-wrap');
	const table = scrollWrap.createEl('table', { cls: 'ff-pg-arc-table' });
	addCtrlWheelZoom(scrollWrap, table, state);

	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	renderNotionTh(trHead, { cls: 'ff-pg-th-num', label: '#', icon: 'hash' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-beat', label: 'Beat', icon: 'type' });

	const visibleDefs = visibleColumnSubcolumns(activeArc);
	const hasUnassigned = visibleDefs.length > 0
		&& hasUnassignedSectionEntries(state.data.beats, activeArc.id, 'arc');
	const leaves: Array<{ slug: string | null; label: string }> = visibleDefs.length > 0
		? [
			...visibleDefs.map(s => ({
				slug: s.slug,
				label: columnSubcolumns(activeArc).length === 1 ? activeArc.nazwa : s.label,
			})),
			...(hasUnassigned ? [{ slug: null, label: '(bez podkolumny)' }] : []),
		]
		: [{ slug: null, label: activeArc.nazwa }];
	const selectedColumn = state.selection?.kind === 'column' && state.selection.colId === activeArc.id
		? state.selection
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
	for (const beat of state.data.beats) {
		const tr = tbody.createEl('tr', { cls: 'ff-pg-arc-tr' });
		tr.createEl('td', { cls: 'ff-pg-td-num', text: String(beat.order) });
		const tdBeat = tr.createEl('td', { cls: 'ff-pg-td-beat', text: beat.name });
		tdBeat.addEventListener('dblclick', (e) => {
			e.preventDefault();
			e.stopPropagation();
			callbacks.onEditBeat?.(beat.filePath);
		});
		const isBeatSelected = state.selection?.kind === 'beat'
			&& state.selection.beatFilePath === beat.filePath;

		for (const leaf of leaves) {
			const values = cellValue(beat, activeArc.id, leaf.slug, 'arc');
			const isCellSelected = state.selection?.kind === 'cell'
				&& state.selection.beatFilePath === beat.filePath
				&& state.selection.colId === activeArc.id
				&& state.selection.sub === leaf.slug;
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

	addResizableTableColumns(table, state, `arc:${activeArc.id}`);
	return layout;
}
