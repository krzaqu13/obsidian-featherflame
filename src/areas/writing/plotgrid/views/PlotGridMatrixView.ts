import { Menu, setIcon } from 'obsidian';
import type { GridCol, PlotGridState } from '../state/PlotGridState';
import { cellKey, cellValue, getEntryStatuses } from '../../../../services/PlotGridReader';
import { renderTensionTempoBars } from '../components/TensionTempoBars';
import { renderSecretChip } from '../components/SecretChip';
import { renderCellEntriesInteractive } from '../components/CellEntryRenderer';
import type { SecretEventKind } from '../../../../models/Secret';

export interface PlotGridMatrixViewCallbacks {
	onSelectCell: (beatFilePath: string, colId: string, sub: string | null, colType: 'arc' | 'subplot' | 'mechanic') => void;
	onSelectColumn: (colId: string, colType: 'arc' | 'subplot' | 'mechanic', sub?: string | null) => void;
	onSelectSecret: (secretId: string) => void;
	onSelectBeat?: (beatFilePath: string) => void;
	onAddBeat?: () => void;
	onReorderBeat?: (sourceFilePath: string, targetFilePath: string) => void;
	onCreateFile?: (className: string) => void;
	onColumnMenu?: (col: GridCol, sub: string | null, event: MouseEvent) => void;
}

export function renderPlotGridMatrixView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridMatrixViewCallbacks,
): HTMLElement {
	const scrollWrap = container.createDiv('ff-pg-scroll-wrap');
	const table = scrollWrap.createEl('table', { cls: 'ff-pg-matrix-table' });
	const selectedColumn = state.selection?.kind === 'column' ? state.selection : null;
	const selectedBeat = state.selection?.kind === 'beat' ? state.selection.beatFilePath : null;

	// Filtruj ukryte kolumny
	const visibleCols = state.data.cols.filter(c => !state.hiddenCols.has(c.source.id));
	const showSecrets = !state.hiddenSecrets && state.data.secrets.length > 0;

	// -------------------------------------------------------------------------
	// THEAD: Dwa wiersze nagłówków pasmowych
	// -------------------------------------------------------------------------
	const thead = table.createEl('thead');

	// Wiersz 1: Pasma grupowe
	const trGroup = thead.createEl('tr', { cls: 'ff-pg-tr-group' });

	// Pojedyncza komórka Beat (zawiera nazwę, order oraz napięcie/tempo)
	const thStickyBeat = trGroup.createEl('th', { cls: 'ff-pg-th-sticky-beat', text: 'Beat' });
	thStickyBeat.rowSpan = 2;

	// Pasma kolumn fabularnych
	for (const col of visibleCols) {
		const leaves = col.leaves.length > 0 ? col.leaves : [null];
		const isWholeColumnSelected = selectedColumn?.colId === col.source.id && selectedColumn.sub === undefined;
		const thGroup = trGroup.createEl('th', {
			cls: `ff-pg-th-group ff-pg-group-${col.type.toLowerCase()}${isWholeColumnSelected ? ' is-selected' : ''}`,
			attr: { colspan: String(leaves.length) },
		});

		const groupInner = thGroup.createDiv('ff-pg-group-inner');
		const dot = groupInner.createSpan({ cls: 'ff-pg-col-dot' });
		dot.style.background = col.color;
		groupInner.createSpan({ text: `${col.type.toUpperCase()}: ${col.source.nazwa}` });

		thGroup.addEventListener('click', () => {
			callbacks.onSelectColumn(col.source.id, col.type.toLowerCase() as any);
		});
		thGroup.addEventListener('contextmenu', (event: MouseEvent) => {
			event.preventDefault();
			callbacks.onColumnMenu?.(col, null, event);
		});
	}

	// Pasmo Tajemnic
	if (showSecrets) {
		trGroup.createEl('th', {
			cls: 'ff-pg-th-group ff-pg-group-secrets',
			attr: { colspan: String(state.data.secrets.length) },
			text: 'SECRETS',
		});
	}

	// Plus po ostatniej kolumnie — menu wyboru klasy tworzonego pliku.
	if (callbacks.onCreateFile) {
		const thAdd = trGroup.createEl('th', {
			cls: 'ff-pg-th-add-file',
			attr: { rowSpan: '2', title: 'Utwórz plik nowej klasy' },
		});
		const addFileBtn = thAdd.createEl('button', {
			cls: 'ff-pg-btn-add-file',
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
			] as const) {
				menu.addItem(item => item
					.setTitle(label)
					.setIcon('file-plus-2')
					.onClick(() => callbacks.onCreateFile?.(className)));
			}
			menu.showAtMouseEvent(e);
		});
	}

	// Wiersz 2: Podkolumny / Liście
	const trSub = thead.createEl('tr', { cls: 'ff-pg-tr-sub' });

	for (const col of visibleCols) {
		const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
		const leaves = col.leaves.length > 0 ? col.leaves : [null];
		for (const sub of leaves) {
			const isLeafSelected = selectedColumn?.colId === col.source.id
				&& (selectedColumn.sub === sub || selectedColumn.sub === undefined);
			const thLeaf = trSub.createEl('th', {
				cls: `ff-pg-th-leaf${isLeafSelected ? ' is-selected' : ''}`,
				text: sub ?? col.source.nazwa,
			});
			thLeaf.addEventListener('click', () => {
				callbacks.onSelectColumn(col.source.id, colType, sub);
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
	const totalColsCount = 1
		+ visibleCols.reduce((acc, c) => acc + (c.leaves.length || 1), 0)
		+ (showSecrets ? state.data.secrets.length : 0)
		+ (callbacks.onCreateFile ? 1 : 0);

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

	// Plus pod ostatnim beatem — w komórce Beat, bezpośrednio w tabeli.
	if (callbacks.onAddBeat) {
		const trAdd = tbody.createEl('tr', { cls: 'ff-pg-tr-add-beat' });
		const tdAdd = trAdd.createEl('td', { cls: 'ff-pg-td-add-beat' });
		const addBeatBtn = tdAdd.createEl('button', {
			cls: 'ff-pg-btn-add-beat',
			attr: { type: 'button', 'aria-label': 'Dodaj nowy beat', title: 'Dodaj nowy beat' },
		});
		setIcon(addBeatBtn, 'plus');
		addBeatBtn.addEventListener('click', () => callbacks.onAddBeat?.());
		trAdd.createEl('td', {
			cls: 'ff-pg-td-add-filler',
			attr: { colspan: String(totalColsCount - 1) },
		});
	}

	return scrollWrap;
}
