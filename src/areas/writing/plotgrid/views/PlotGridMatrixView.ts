import { Menu, setIcon } from 'obsidian';
import type { GridCol, PlotGridState } from '../state/PlotGridState';
import { cellKey, cellValue, defaultSubcolumnSlugFor, getEntryStatuses } from '../../../../services/PlotGridReader';
import { renderTensionTempoBars } from '../components/TensionTempoBars';
import { renderSecretChip } from '../components/SecretChip';
import { renderCellEntriesInteractive } from '../components/CellEntryRenderer';
import {
	addColumnResizeHandle,
	type ResizableColumn,
	type ResizableColumnBinding,
} from '../components/ColumnResizer';
import type { SecretEventKind } from '../../../../models/Secret';

export function addCtrlWheelZoom(
	scrollWrap: HTMLElement,
	table: HTMLElement,
	state: PlotGridState,
): void {
	table.style.setProperty('zoom', String(state.getZoom()));
	scrollWrap.addEventListener('wheel', (event: WheelEvent) => {
		if (!event.ctrlKey && !event.metaKey) return;
		event.preventDefault();
		if (event.deltaY < 0) {
			state.zoomIn();
		} else {
			state.zoomOut();
		}
		table.style.setProperty('zoom', String(state.getZoom()));
	}, { passive: false });
}

function columnKeyForCell(colId: string, sub: string | null): string {
	return `grid:${JSON.stringify([colId, sub])}`;
}

export interface PlotGridMatrixViewCallbacks {
	onSelectCell: (beatFilePath: string, colId: string, sub: string | null, colType: 'arc' | 'subplot' | 'mechanic') => void;
	onSelectColumn: (colId: string, colType: 'arc' | 'subplot' | 'mechanic', sub?: string | null) => void;
	onSelectSecret: (secretId: string) => void;
	onSelectBeat?: (beatFilePath: string) => void;
	onAddBeat?: () => void;
	onReorderBeat?: (sourceFilePath: string, targetFilePath: string) => void;
	onCreateFile?: (className: string) => void;
	onColumnMenu?: (col: GridCol, sub: string | null, event: MouseEvent) => void;
	onEditCell?: (beatFilePath: string, colId: string, sub: string | null, colType: 'arc' | 'subplot' | 'mechanic') => void;
	onEditBeat?: (beatFilePath: string) => void;
	onEditColumn?: (colId: string, colType: 'arc' | 'subplot' | 'mechanic', sub?: string | null) => void;
	onFilterColumns?: (anchorEl: HTMLElement) => void;
}

export function renderPlotGridMatrixView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridMatrixViewCallbacks,
): HTMLElement {
	const scrollWrap = container.createDiv('ff-pg-scroll-wrap');
	const selectedColumn = state.selection?.kind === 'column' ? state.selection : null;
	const selectedBeat = state.selection?.kind === 'beat' ? state.selection.beatFilePath : null;

	// Filtruj ukryte kolumny
	const visibleCols = state.data.cols.filter(c => !state.hiddenCols.has(c.source.id));
	const showSecrets = !state.hiddenSecrets && state.data.secrets.length > 0;
	const columnSpecs: ResizableColumn[] = [
		{ key: 'beat', defaultWidth: 150, minWidth: 125, maxWidth: 360 },
		...visibleCols.flatMap(col => (col.leaves.length > 0 ? col.leaves : [null]).map(sub => ({
			key: columnKeyForCell(col.source.id, sub),
			defaultWidth: 200,
			minWidth: 100,
			maxWidth: 600,
		}))),
		...(showSecrets ? state.data.secrets.map(secret => ({
			key: `secret:${secret.id}`,
			defaultWidth: 72,
			minWidth: 56,
			maxWidth: 240,
		})) : []),
	];
	const table = scrollWrap.createEl('table', { cls: 'ff-pg-matrix-table' });
	table.addClass('ff-pg-resizable-table');
	const colgroup = table.createEl('colgroup');
	const tableColumns = columnSpecs.map(spec => {
		const column = colgroup.createEl('col');
		column.style.width = `${state.getColumnWidth(spec.key, spec.defaultWidth)}px`;
		return column;
	});
	const columnBindings = new Map<string, ResizableColumnBinding>();
	columnSpecs.forEach((spec, index) => {
		const element = tableColumns[index];
		if (element) columnBindings.set(spec.key, { spec, element });
	});
	if (callbacks.onCreateFile || callbacks.onFilterColumns) {
		const addFileCol = colgroup.createEl('col');
		addFileCol.style.width = callbacks.onCreateFile && callbacks.onFilterColumns ? '60px' : '36px';
	}
	addCtrlWheelZoom(scrollWrap, table, state);
	const resizeBinding = (key: string) => {
		const binding = columnBindings.get(key);
		return binding ? [binding] : [];
	};

	// -------------------------------------------------------------------------
	// THEAD: Dwa wiersze nagłówków pasmowych
	// -------------------------------------------------------------------------
	const thead = table.createEl('thead');

	// Wiersz 1: Pasma grupowe
	const trGroup = thead.createEl('tr', { cls: 'ff-pg-tr-group' });

	// Pojedyncza komórka Beat (zawiera nazwę, order oraz napięcie/tempo)
	const thStickyBeat = trGroup.createEl('th', { cls: 'ff-pg-th-sticky-beat' });
	thStickyBeat.rowSpan = 2;
	const beatHeaderInner = thStickyBeat.createDiv('ff-pg-th-prop-inner');
	setIcon(beatHeaderInner.createSpan({ cls: 'ff-pg-th-prop-icon' }), 'type');
	beatHeaderInner.createSpan({ text: 'Beat' });
	addColumnResizeHandle(thStickyBeat, resizeBinding('beat'), state);

	// Pasma kolumn fabularnych
	for (const col of visibleCols) {
		const leaves = col.leaves.length > 0 ? col.leaves : [null];
		const singleDefaultLeaf = leaves.length === 1
			&& leaves[0] !== null
			&& defaultSubcolumnSlugFor(col.source) === leaves[0];
		const groupBindings = leaves.flatMap(sub => resizeBinding(columnKeyForCell(col.source.id, sub)));
		const isWholeColumnSelected = selectedColumn?.colId === col.source.id && selectedColumn.sub === undefined;
		const thGroup = trGroup.createEl('th', {
			cls: `ff-pg-th-group ff-pg-group-${col.type.toLowerCase()}${singleDefaultLeaf ? ' is-single-default' : ''}${isWholeColumnSelected ? ' is-selected' : ''}`,
			attr: { colspan: String(leaves.length) },
		});
		if (singleDefaultLeaf) thGroup.rowSpan = 2;

		const groupInner = thGroup.createDiv('ff-pg-group-inner');
		const dot = groupInner.createSpan({ cls: 'ff-pg-col-dot' });
		dot.style.background = col.color;
		groupInner.createSpan({ cls: 'ff-pg-group-title', text: col.source.nazwa });
		groupInner.createSpan({ cls: 'ff-pg-group-type-tag', text: col.type });
		addColumnResizeHandle(thGroup, groupBindings, state);

		thGroup.addEventListener('click', () => {
			callbacks.onSelectColumn(col.source.id, col.type.toLowerCase() as any);
		});
		thGroup.addEventListener('dblclick', (e) => {
			e.preventDefault();
			e.stopPropagation();
			callbacks.onEditColumn?.(col.source.id, col.type.toLowerCase() as any);
		});
		thGroup.addEventListener('contextmenu', (event: MouseEvent) => {
			event.preventDefault();
			callbacks.onColumnMenu?.(col, null, event);
		});
	}

	// Pasmo Tajemnic
	if (showSecrets) {
		const secretGroup = trGroup.createEl('th', {
			cls: 'ff-pg-th-group ff-pg-group-secrets',
			attr: { colspan: String(state.data.secrets.length) },
		});
		const secHeaderInner = secretGroup.createDiv('ff-pg-group-inner');
		setIcon(secHeaderInner.createSpan({ cls: 'ff-pg-th-prop-icon' }), 'lock');
		secHeaderInner.createSpan({ cls: 'ff-pg-group-title', text: 'Sekrety' });
		const secretBindings = state.data.secrets.flatMap(secret => resizeBinding(`secret:${secret.id}`));
		addColumnResizeHandle(secretGroup, secretBindings, state);
	}

	// Przyciski „+" oraz „..." po ostatniej kolumnie (styl Notion)
	if (callbacks.onCreateFile || callbacks.onFilterColumns) {
		const thAdd = trGroup.createEl('th', {
			cls: 'ff-pg-th-add-file',
			attr: { rowSpan: '2' },
		});
		const headerActions = thAdd.createDiv('ff-pg-th-add-actions');
		if (callbacks.onCreateFile) {
			const addFileBtn = headerActions.createEl('button', {
				cls: 'ff-pg-th-icon-btn',
				attr: { type: 'button', 'aria-label': 'Utwórz plik nowej klasy', title: 'Utwórz plik nowej klasy' },
			});
			setIcon(addFileBtn, 'plus');
			addFileBtn.addEventListener('click', (e: MouseEvent) => {
				e.stopPropagation();
				const menu = new Menu();
				for (const [className, label] of [
					['Beat', 'Beat'],
					['Scene', 'Scena'],
					['Arc', 'Arc'],
					['Subplot', 'Subplot'],
					['Mechanic', 'Mechanik'],
					['Secret', 'Sekret'],
					['Character', 'Postać'],
				] as const) {
					menu.addItem(item => item
						.setTitle(label)
						.setIcon('file-plus-2')
						.onClick(() => callbacks.onCreateFile?.(className)));
				}
				menu.showAtMouseEvent(e);
			});
		}
		if (callbacks.onFilterColumns) {
			const colsBtn = headerActions.createEl('button', {
				cls: 'ff-pg-th-icon-btn',
				attr: { type: 'button', 'aria-label': 'Widoczność kolumn', title: 'Widoczność kolumn' },
			});
			setIcon(colsBtn, 'more-horizontal');
			colsBtn.addEventListener('click', (e: MouseEvent) => {
				e.stopPropagation();
				callbacks.onFilterColumns?.(colsBtn);
			});
		}
	}

	// Wiersz 2: Podkolumny / Liście
	const trSub = thead.createEl('tr', { cls: 'ff-pg-tr-sub' });

	for (const col of visibleCols) {
		const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
		const leaves = col.leaves.length > 0 ? col.leaves : [null];
		for (const sub of leaves) {
			if (leaves.length === 1 && sub !== null && defaultSubcolumnSlugFor(col.source) === sub) continue;
			const isLeafSelected = selectedColumn?.colId === col.source.id
				&& (selectedColumn.sub === sub || selectedColumn.sub === undefined);
			const leafLabel = sub
				? (col.leafLabels?.get(sub) ?? sub)
				: (col.hasSubcolumns ? '(bez podkolumny)' : col.source.nazwa);
			const thLeaf = trSub.createEl('th', {
				cls: `ff-pg-th-leaf${isLeafSelected ? ' is-selected' : ''}`,
				text: leafLabel,
			});
			addColumnResizeHandle(thLeaf, resizeBinding(columnKeyForCell(col.source.id, sub)), state);
			thLeaf.addEventListener('click', () => {
				callbacks.onSelectColumn(col.source.id, colType, sub);
			});
			thLeaf.addEventListener('dblclick', (e) => {
				e.preventDefault();
				e.stopPropagation();
				callbacks.onEditColumn?.(col.source.id, colType, sub);
			});
			thLeaf.addEventListener('contextmenu', (event: MouseEvent) => {
				event.preventDefault();
				callbacks.onColumnMenu?.(col, sub, event);
			});
		}
	}

	// Kolumny pojedynczych sekretów
	if (showSecrets) {
		for (const secret of state.data.secrets) {
			const thSec = trSub.createEl('th', {
				cls: 'ff-pg-th-secret-leaf',
				text: secret.id,
				attr: { title: `${secret.id}: ${secret.tytul}` },
			});
			addColumnResizeHandle(thSec, resizeBinding(`secret:${secret.id}`), state);
			thSec.addEventListener('click', () => {
				callbacks.onSelectSecret(secret.id);
			});
		}
	}

	// -------------------------------------------------------------------------
	// TBODY: Beaty pogrupowane po aktach
	// -------------------------------------------------------------------------
	const tbody = table.createEl('tbody');
	let currentAct: number | null = null;
	const hasTrailingActionsCol = Boolean(callbacks.onCreateFile || callbacks.onFilterColumns);
	const totalColsCount = 1
		+ visibleCols.reduce((acc, c) => acc + (c.leaves.length || 1), 0)
		+ (showSecrets ? state.data.secrets.length : 0)
		+ (hasTrailingActionsCol ? 1 : 0);

	if (state.data.beats.length === 0) {
		const trEmpty = tbody.createEl('tr', { cls: 'ff-pg-tr-empty-beats' });
		const tdEmpty = trEmpty.createEl('td', {
			cls: 'ff-pg-td-empty-beats',
			attr: { colspan: String(Math.max(1, totalColsCount)) },
		});
		tdEmpty.createDiv({
			cls: 'ff-pg-empty-beats-title',
			text: 'Pusta siatka narracyjna',
		});
		tdEmpty.createDiv({
			cls: 'ff-pg-empty-beats-hint',
			text: 'Dodaj pierwszy beat poniżej. Kolumny można dodać w menu „Widok" lub przyciskiem „+" w nagłówku.',
		});
	}

	for (const beat of state.data.beats) {
		// Separator Aktu
		if (beat.act !== currentAct) {
			currentAct = beat.act;
			const trAct = tbody.createEl('tr', { cls: 'ff-pg-tr-act-sep' });
			trAct.createEl('td', {
				cls: 'ff-pg-td-act-sep',
				attr: { colspan: String(totalColsCount) },
				text: `AKT ${currentAct}`,
			});
		}

		// Wiersz Beatu — przeciąganie zmienia Order (kolejność globalną).
		const trBeat = tbody.createEl('tr', { cls: 'ff-pg-tr-beat' });
		if (callbacks.onReorderBeat) {
			trBeat.setAttribute('draggable', 'true');
			trBeat.addClass('is-draggable');
			trBeat.addEventListener('dragstart', (e: DragEvent) => {
				if (e.dataTransfer) {
					e.dataTransfer.setData('text/plain', beat.filePath);
					e.dataTransfer.effectAllowed = 'move';
				}
				trBeat.addClass('is-dragging');
			});
			trBeat.addEventListener('dragend', () => {
				trBeat.removeClass('is-dragging');
				tbody.querySelectorAll('.is-drop-target').forEach(el => el.classList.remove('is-drop-target'));
			});
			trBeat.addEventListener('dragover', (e: DragEvent) => {
				e.preventDefault();
				if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
				trBeat.addClass('is-drop-target');
			});
			trBeat.addEventListener('dragleave', () => trBeat.removeClass('is-drop-target'));
			trBeat.addEventListener('drop', (e: DragEvent) => {
				e.preventDefault();
				trBeat.removeClass('is-drop-target');
				const source = e.dataTransfer?.getData('text/plain');
				if (source && source !== beat.filePath) callbacks.onReorderBeat?.(source, beat.filePath);
			});
		}

		// Kolumna Beatu: Numer, Tytuł, Range oraz Napięcie/Tempo pod spodem
		const isBeatSelected = selectedBeat === beat.filePath;
		const tdBeatInfo = trBeat.createEl('td', {
			cls: `ff-pg-td-beat-info${isBeatSelected ? ' is-selected' : ''}`,
		});

		const titleRow = tdBeatInfo.createDiv('ff-pg-beat-title-row');
		setIcon(titleRow.createSpan({ cls: 'ff-pg-beat-row-icon' }), 'file-text');
		titleRow.createSpan({ cls: 'ff-pg-beat-order-badge', text: String(beat.order) });
		titleRow.createSpan({ cls: 'ff-pg-beat-name', text: beat.name });

		if (beat.range) {
			tdBeatInfo.createDiv({ cls: 'ff-pg-beat-range', text: `Range ${beat.range}%` });
		}

		// Napięcie i tempo pod nazwą beatu w jego komórce
		const tensionWrap = tdBeatInfo.createDiv('ff-pg-beat-tension-wrap');
		renderTensionTempoBars(tensionWrap, {
			tension: beat.tension,
			pacing: beat.pacing,
		});

		tdBeatInfo.addEventListener('click', () => {
			callbacks.onSelectBeat?.(beat.filePath);
		});
		tdBeatInfo.addEventListener('dblclick', (e) => {
			e.preventDefault();
			e.stopPropagation();
			callbacks.onEditBeat?.(beat.filePath);
		});

		// Kolumny fabularne
		for (const col of visibleCols) {
			const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
			const leaves = col.leaves.length > 0 ? col.leaves : [null];

			for (const sub of leaves) {
				const values = cellValue(beat, col.source.id, sub, colType);
				const isSelected = state.selection?.kind === 'cell'
					&& state.selection.beatFilePath === beat.filePath
					&& state.selection.colId === col.source.id
					&& state.selection.sub === sub;
				const isColumnActive = selectedColumn?.colId === col.source.id
					&& (selectedColumn.sub === undefined || selectedColumn.sub === sub);

				const tdCell = trBeat.createEl('td', {
					cls: `ff-pg-matrix-cell${isSelected ? ' is-selected' : ''}${isColumnActive ? ' is-column-active' : ''}${isBeatSelected ? ' is-beat-active' : ''}${values.length === 0 ? ' is-empty' : ''}`,
				});

				renderCellEntriesInteractive(
					tdCell,
					values,
					'+',
					4,
					isColumnActive || isBeatSelected,
					getEntryStatuses(beat, cellKey(col.source.id, sub, colType)),
				);

				tdCell.addEventListener('click', (e) => {
					e.stopPropagation();
					callbacks.onSelectCell(beat.filePath, col.source.id, sub, colType);
				});
				tdCell.addEventListener('dblclick', (e) => {
					e.preventDefault();
					e.stopPropagation();
					callbacks.onEditCell?.(beat.filePath, col.source.id, sub, colType);
				});
			}
		}

		// Kolumny sekretów
		if (showSecrets) {
			for (const secret of state.data.secrets) {
				const kinds: SecretEventKind[] = [];
				if (beat.sekretZasiew.includes(secret.id)) kinds.push('zasiew');
				if (beat.sekretCzesciowo.includes(secret.id)) kinds.push('czesciowo');
				if (beat.sekretPelne.includes(secret.id)) kinds.push('pelne');
				if (beat.sekretPodwazenie.includes(secret.id)) kinds.push('podwazenie');

				const tdSec = trBeat.createEl('td', {
					cls: `ff-pg-secret-cell${isBeatSelected ? ' is-beat-active' : ''}`,
				});

				if (kinds.length > 0) {
					for (const k of kinds) {
						renderSecretChip(tdSec, {
							kind: k,
							interactive: true,
							onClick: () => callbacks.onSelectSecret(secret.id),
						});
					}
				}

				tdSec.addEventListener('click', () => {
					callbacks.onSelectSecret(secret.id);
				});
			}
		}
	}

	// „+ Nowy beat" pod ostatnim beatem — w stylu Notion „+ New page".
	if (callbacks.onAddBeat) {
		const trAdd = tbody.createEl('tr', { cls: 'ff-pg-tr-add-beat' });
		const tdAdd = trAdd.createEl('td', {
			cls: 'ff-pg-td-add-beat',
			attr: { colspan: String(Math.max(1, totalColsCount)) },
		});
		const addBeatBtn = tdAdd.createEl('button', {
			cls: 'ff-pg-btn-add-beat-row',
			attr: { type: 'button', 'aria-label': 'Dodaj nowy beat', title: 'Dodaj nowy beat' },
		});
		setIcon(addBeatBtn.createSpan({ cls: 'ff-pg-btn-add-beat-icon' }), 'plus');
		addBeatBtn.createSpan({ text: 'Nowy beat' });
		addBeatBtn.addEventListener('click', () => callbacks.onAddBeat?.());
	}

	return scrollWrap;
}
