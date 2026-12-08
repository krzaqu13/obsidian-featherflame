import type { PlotGridState } from '../state/PlotGridState';
import { renderArcFoundationCards, type FoundationSaveHandler } from '../components/ArcFoundationCards';
import { renderArcMirrorTable } from '../components/ArcMirrorTable';
import { cellKey, cellValue, getEntryStatuses } from '../../../../services/PlotGridReader';
import { renderCellEntriesInteractive } from '../components/CellEntryRenderer';
import {
	collectArcAspectNames,
	resolveArcFoundationValue,
} from '../../../../services/arcDefinitionLogic';

export interface PlotGridArcsViewCallbacks {
	onSelectArc: (arcId: string) => void;
	onSelectColumn: (arcId: string, sub: string | null) => void;
	onSelectCell: (beatFilePath: string, colId: string, sub: string | null, colType: 'arc') => void;
	/** Otwiera edytor własnej definicji podkolumny / aspektu. */
	onEditDefinition?: (arcId: string, sub: string, mirrorPartnerId?: string) => void;
	/** Otwiera kreator nowej definicji / podkolumny bezpośrednio dla arcu. */
	onCreateDefinition?: (arcId: string) => void;
	/** Zapisuje edytowane inline pole fundamentu arcu. */
	onSaveField?: FoundationSaveHandler;
	/** Otwiera notatkę postaci przypisanej jako owner arcu. */
	onOpenOwner?: (ownerName: string) => void;
	/** Odświeża widok po przełączeniu trybu lub filtra lokalnego. */
	onRefreshView?: () => void;
}

function statusClassSlug(stan: string): string {
	const norm = stan.trim().toLowerCase();
	if (norm.startsWith('pewn') || norm === 'zatw' || norm === 'approved') return 'pewne';
	if (norm.startsWith('cz')) return 'czesciowo';
	if (norm.startsWith('rob') || norm === 'prop' || norm === 'proposed') return 'robocze';
	return 'puste';
}

export function renderPlotGridArcsView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridArcsViewCallbacks,
): HTMLElement {
	const layout = container.createDiv('ff-pg-two-col-layout');
	const visibleArcs = state.data.arcs.filter(arc => !state.hiddenCols.has(arc.id));

	// 1. Lewa kolumna: Lista Arcs
	const sidebar = layout.createDiv('ff-pg-sidebar-list');
	sidebar.createDiv({
		cls: 'ff-pg-sidebar-header',
		text: `ARCS (${visibleArcs.length})`,
	});

	if (visibleArcs.length === 0) {
		sidebar.createDiv({
			cls: 'ff-pg-sidebar-empty',
			text: state.data.arcs.length === 0
				? 'Brak zdefiniowanych łuków (Class: Arc).'
				: 'Wszystkie łuki są ukryte. Włącz je w menu „Widok" → „Widoczność kolumn".',
		});
		return layout;
	}

	const activeArc = visibleArcs.find(a => a.id === state.selectedArcId) ?? visibleArcs[0];
	if (!state.selectedArcId && activeArc) {
		state.selectedArcId = activeArc.id;
	}

	for (const arc of visibleArcs) {
		const isSelected = activeArc?.id === arc.id && state.arcsViewMode !== 'mirror';
		const card = sidebar.createDiv({
			cls: `ff-pg-sidebar-item${isSelected ? ' is-selected' : ''}`,
		});

		const headRow = card.createDiv('ff-pg-item-head');
		const colorSquare = headRow.createSpan({ cls: 'ff-pg-color-square' });
		colorSquare.style.background = arc.kolor;
		headRow.createSpan({ cls: 'ff-pg-item-title', text: arc.nazwa });

		const visibleSubCount = arc.podkolumny.filter(n => !arc.hiddenPodkolumny?.includes(n)).length;
		const defCount = Object.keys(arc.definitions ?? {}).length;
		const subInfo = [
			arc.owner ? `owner: ${arc.owner}` : null,
			visibleSubCount > 0 ? `podkolumny: ${visibleSubCount}` : 'bez podkolumn',
			defCount > 0 ? `definicje: ${defCount}` : null,
		].filter(Boolean).join(' · ');
		card.createDiv({ cls: 'ff-pg-item-subinfo', text: subInfo });

		const leaves = arc.podkolumny.filter(name => !arc.hiddenPodkolumny?.includes(name));
		const leafList = leaves.length > 0 ? leaves : [null];
		const totalPossible = state.data.beats.length * leafList.length;
		let filledCount = 0;
		for (const b of state.data.beats) {
			for (const sub of leafList) {
				if (cellValue(b, arc.id, sub, 'arc').length > 0) filledCount++;
			}
		}
		card.createDiv({
			cls: 'ff-pg-item-filled-stat',
			text: `${filledCount} z ${totalPossible} komórek wypełnionych`,
		});

		card.addEventListener('click', () => {
			state.selectedArcId = arc.id;
			if (state.arcsViewMode === 'mirror') state.arcsViewMode = 'single';
			callbacks.onSelectArc(arc.id);
		});
	}

	// 2. Prawa kolumna: Nagłówek trybu + treść
	const mainContent = layout.createDiv('ff-pg-main-column');

	if (!activeArc) {
		mainContent.createDiv({ cls: 'ff-pg-empty-panel', text: 'Wybierz łuk z listy po lewej stronie.' });
		return layout;
	}

	// Pasek tytułowy łuku z linkiem do właściciela i przełącznikiem Lustra
	const topBar = mainContent.createDiv('ff-pg-arc-topbar');
	const titleGroup = topBar.createDiv('ff-pg-arc-topbar-left');
	titleGroup.createSpan({ cls: 'ff-pg-arc-topbar-title', text: activeArc.nazwa });
	if (activeArc.owner) {
		const ownerBtn = titleGroup.createEl('button', {
			cls: 'ff-pg-arc-owner-btn',
			text: `Postać: ${activeArc.owner}`,
			attr: { type: 'button', title: `Otwórz notatkę postaci „${activeArc.owner}"` },
		});
		ownerBtn.addEventListener('click', () => callbacks.onOpenOwner?.(activeArc.owner!));
	}

	if (visibleArcs.length >= 2) {
		const modeToggle = topBar.createDiv('ff-pg-arc-mode-toggle');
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
			onCreateDefinition: callbacks.onCreateDefinition,
			onFilterOrSelectionChange: () => callbacks.onRefreshView?.(),
		});
		return layout;
	}

	// Fundamenty łuku postaci (Top Grid — edytowalne w miejscu)
	renderArcFoundationCards(mainContent, activeArc, callbacks.onSaveField);

	// Własne definicje podkolumn i aspektów
	if (callbacks.onEditDefinition) {
		const defSection = mainContent.createDiv('ff-pg-arc-defs-section');
		const head = defSection.createDiv('ff-pg-arc-defs-head');
		head.createSpan({ cls: 'ff-pg-arc-defs-title', text: 'DEFINICJE I ASPEKTY' });

		const filters = head.createDiv('ff-pg-arc-defs-filters');
		for (const [id, label] of [
			['all', 'Wszystkie'],
			['questions', 'Uwagi / [?]'],
			['uncertain', 'Niepewne'],
		] as const) {
			const fBtn = filters.createEl('button', {
				cls: `ff-pg-pill-btn${state.arcsDefFilter === id ? ' is-active' : ''}`,
				text: label,
				attr: { type: 'button' },
			});
			fBtn.addEventListener('click', () => {
				state.arcsDefFilter = id;
				callbacks.onRefreshView?.();
			});
		}

		if (callbacks.onCreateDefinition) {
			const addBtn = head.createEl('button', {
				cls: 'ff-pg-action-btn ff-pg-arc-add-def-btn',
				text: '+ Dodaj definicję',
				attr: { type: 'button' },
			});
			addBtn.addEventListener('click', () => callbacks.onCreateDefinition!(activeArc.id));
		}

		const list = defSection.createDiv('ff-pg-arc-defs-list');
		const allAspects = collectArcAspectNames(activeArc);
		const subSet = new Set(activeArc.podkolumny);
		const hiddenSet = new Set(activeArc.hiddenPodkolumny ?? []);

		const visibleAspects = allAspects.filter(sub => {
			const meta = activeArc.definitionMeta?.[sub];
			const stan = meta?.stan ?? activeArc.aspektyStan?.[sub];
			const note = meta?.uwagi ?? activeArc.uwagi?.[sub];
			const text = activeArc.definitions?.[sub] ?? resolveArcFoundationValue(activeArc, sub)?.value ?? '';
			if (state.arcsDefFilter === 'questions') {
				return Boolean(note) || text.includes('[?]');
			}
			if (state.arcsDefFilter === 'uncertain') {
				return !stan || statusClassSlug(stan) !== 'pewne';
			}
			return true;
		});

		if (visibleAspects.length === 0) {
			list.createDiv({
				cls: 'ff-pg-arc-defs-empty',
				text: allAspects.length === 0
					? 'Brak definicji. Użyj „+ Dodaj definicję”, aby zdefiniować własny aspekt łuku.'
					: 'Brak definicji pasujących do wybranego filtra.',
			});
		}

		for (const sub of visibleAspects) {
			const row = list.createDiv('ff-pg-arc-defs-row');
			const info = row.createDiv('ff-pg-arc-defs-info');
			info.createSpan({ cls: 'ff-pg-arc-defs-name', text: sub });

			if (!subSet.has(sub)) {
				info.createSpan({
					cls: 'ff-pg-arc-defs-badge',
					text: hiddenSet.has(sub) ? 'ukryta' : 'tylko definicja',
				});
			}

			const meta = activeArc.definitionMeta?.[sub];
			const stan = meta?.stan ?? activeArc.aspektyStan?.[sub];
			if (stan) {
				info.createSpan({
					cls: `ff-pg-arc-defs-stan is-${statusClassSlug(stan)}`,
					text: stan,
				});
			}

			const directText = activeArc.definitions?.[sub] ?? '';
			const foundation = !directText ? resolveArcFoundationValue(activeArc, sub) : null;
			const displayText = directText || foundation?.value || '';
			if (foundation) {
				info.createSpan({
					cls: 'ff-pg-arc-defs-badge',
					text: `fundament: ${foundation.key}`,
				});
			}
			info.createSpan({
				cls: `ff-pg-arc-defs-text${displayText ? '' : ' is-empty'}`,
				text: displayText || 'Brak definicji',
			});

			const note = meta?.uwagi ?? activeArc.uwagi?.[sub];
			if (note) info.createSpan({ cls: 'ff-pg-arc-defs-note', text: note });
			if (activeArc.lustro?.[sub]) {
				info.createSpan({ cls: 'ff-pg-arc-defs-mirror', text: `Lustro: ${activeArc.lustro[sub]}` });
			}

			const edit = row.createEl('button', {
				cls: 'ff-pg-action-btn',
				text: 'Edytuj',
				attr: { type: 'button', 'aria-label': `Edytuj definicję ${sub}` },
			});
			edit.addEventListener('click', (event) => {
				event.stopPropagation();
				callbacks.onEditDefinition!(activeArc.id, sub);
			});
		}
	}

	// Tabela beatów × podkolumny wybranego Arcu
	const scrollWrap = mainContent.createDiv('ff-pg-scroll-wrap');
	const table = scrollWrap.createEl('table', { cls: 'ff-pg-arc-table' });

	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	trHead.createEl('th', { cls: 'ff-pg-th-num', text: '#' });
	trHead.createEl('th', { cls: 'ff-pg-th-beat', text: 'BEAT' });

	const visibleSubcols = activeArc.podkolumny.filter(name => !activeArc.hiddenPodkolumny?.includes(name));
	const leaves = visibleSubcols.length > 0 ? visibleSubcols : [null];
	const selectedColumn = state.selection?.kind === 'column' && state.selection.colId === activeArc.id
		? state.selection
		: null;
	for (const sub of leaves) {
		const isSelected = !!selectedColumn && (selectedColumn.sub === undefined || selectedColumn.sub === sub);
		const th = trHead.createEl('th', {
			cls: `ff-pg-th-subcol${isSelected ? ' is-selected' : ''}`,
			text: (sub ?? activeArc.nazwa).toUpperCase(),
		});
		th.addEventListener('click', () => callbacks.onSelectColumn(activeArc.id, sub));
	}

	const tbody = table.createEl('tbody');
	for (const beat of state.data.beats) {
		const tr = tbody.createEl('tr', { cls: 'ff-pg-arc-tr' });
		tr.createEl('td', { cls: 'ff-pg-td-num', text: String(beat.order) });
		tr.createEl('td', { cls: 'ff-pg-td-beat', text: beat.name });
		const isBeatSelected = state.selection?.kind === 'beat'
			&& state.selection.beatFilePath === beat.filePath;

		for (const sub of leaves) {
			const values = cellValue(beat, activeArc.id, sub, 'arc');
			const isCellSelected = state.selection?.kind === 'cell'
				&& state.selection.beatFilePath === beat.filePath
				&& state.selection.colId === activeArc.id
				&& state.selection.sub === sub;
			const isColumnActive = !!selectedColumn
				&& (selectedColumn.sub === undefined || selectedColumn.sub === sub);

			const td = tr.createEl('td', {
				cls: `ff-pg-arc-cell${isCellSelected ? ' is-selected' : ''}${isColumnActive ? ' is-column-active' : ''}${values.length === 0 ? ' is-empty' : ''}`,
			});

			renderCellEntriesInteractive(
				td, values, '—', 4, isColumnActive || isBeatSelected,
				getEntryStatuses(beat, cellKey(activeArc.id, sub, 'arc')),
			);

			td.addEventListener('click', (e) => {
				e.stopPropagation();
				callbacks.onSelectCell(beat.filePath, activeArc.id, sub, 'arc');
			});
		}
	}

	return layout;
}
