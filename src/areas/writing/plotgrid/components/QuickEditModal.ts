import { App, Menu, Modal, Notice, setIcon } from 'obsidian';
import type { PlotGridState, PlotGridSelection, GridCol } from '../state/PlotGridState';
import type { PlotGridDrawerCallbacks } from '../drawer/PlotGridDrawer';
import {
	cellKey,
	cellValue,
	columnSubcolumns,
	defaultSubcolumnSlugFor,
	getEntryStatuses,
	subcolumnLabelFor,
	visibleColumnSubcolumns,
} from '../../../../services/PlotGridReader';
import {
	ENTRY_CONFIDENCE_LABELS,
	ENTRY_CONFIDENCE_ORDER,
	parseEntryConfidence,
	type EntryConfidence,
} from '../../../../models/EntryConfidence';
import type { SecretEventKind } from '../../../../models/Secret';
import { resolveSecretReferencedBeatPaths } from '../../../../services/secretMatchingLogic';
import { renderEditableEntryList, renderEntryGroups, type EntryEditCallbacks, type EntryGroupSpec } from './EditableEntryList';
import { renderSecretChip } from './SecretChip';
import { renderTensionTempoBars } from './TensionTempoBars';
import type { EditableFieldType } from './EditableFieldRow';
import {
	buildModalShell,
	createModalSection,
	createPropertyGrid,
	createPropertyRow,
	renderInlinePropValue,
	renderNarrativeTextarea,
	renderPropSelect,
	type ModalHeaderButton,
	type ModalSegmentItem,
	type ModalShellRefs,
} from './ModalShell';

export interface QuickEditModalOptions {
	state: PlotGridState;
	callbacks: PlotGridDrawerCallbacks;
	/** Ustawia zaznaczenie przed otwarciem (np. z menu kolumny lub podwójnego kliknięcia). */
	selection?: PlotGridSelection;
	/** Opcjonalne akcje popupu (dodanie podkolumny, menu kolumny, definicja łuku, nowa scena). */
	onAddSubcolumn?: (col: GridCol) => void;
	onOpenColumnMenu?: (col: GridCol, sub: string | null, event: MouseEvent) => void;
	onEditArcDefinition?: (arcId: string, sub?: string) => void;
	onRenameColumn?: (col: GridCol, sub: string) => void;
}

const CONFIDENCE_COLORS: Record<EntryConfidence, string> = {
	pewne: '#10b981',
	czesciowo: '#f59e0b',
	robocze: '#6366f1',
	puste: '#6b7280',
};

const STAN_CHOICES = [
	{ value: 'zatw', label: 'Zatwierdzona', dotColor: '#10b981' },
	{ value: 'prop', label: 'Propozycja', dotColor: '#f59e0b' },
	{ value: 'otwarte', label: 'Otwarta', dotColor: '#6b7280' },
];

const BEAT_STATUS_CHOICES = [
	{ value: 'Pewne', label: 'Pewne', dotColor: '#10b981' },
	{ value: 'Częściowo', label: 'Częściowo', dotColor: '#f59e0b' },
	{ value: 'Robocze', label: 'Robocze', dotColor: '#6366f1' },
	{ value: 'Puste', label: 'Puste', dotColor: '#6b7280' },
];

/**
 * Wyskakujący edytor szczegółów kolumny, wiersza (beatu), komórki, sekretu, postaci i sceny.
 * Wzorowany na widoku karty z dwukolumnową siatką właściwości, sekcją opisu,
 * listą wpisów z poziomami pewności oraz stopką ze ścieżką pliku.
 */
export class QuickEditModal extends Modal {
	private readonly options: QuickEditModalOptions;
	private shell: ModalShellRefs | null = null;
	private entrySearchQuery = '';
	private isRendering = false;
	private keyListener?: (e: KeyboardEvent) => void;

	constructor(app: App, options: QuickEditModalOptions) {
		super(app);
		this.options = options;
	}

	onOpen(): void {
		if (this.options.selection) {
			this.options.state.selection = this.options.selection;
			this.options.state.drawerMode = this.options.selection.kind === 'column' ? 'column' : 'cell';
			this.options.state.drawerOpen = true;
		}
		this.setupShortcuts();
		this.render();
	}

	/** Odświeża okno po zewnętrznej zmianie danych (np. po dodaniu podkolumny), zachowując scroll. */
	public refresh(): void {
		if (!this.shell || this.isRendering) return;
		const active = document.activeElement;
		if (active && this.contentEl.contains(active) && active.matches('input, textarea, select, [contenteditable]')) {
			return;
		}
		this.render();
	}

	onClose(): void {
		if (this.keyListener) {
			window.removeEventListener('keydown', this.keyListener);
			this.keyListener = undefined;
		}
		this.shell = null;
		this.contentEl.empty();
	}

	private setupShortcuts(): void {
		if (this.keyListener) return;
		this.keyListener = (e: KeyboardEvent) => {
			if (!e.altKey) return;
			if (e.key === 'ArrowLeft') {
				e.preventDefault();
				this.navigateSibling(-1);
			} else if (e.key === 'ArrowRight') {
				e.preventDefault();
				this.navigateSibling(1);
			}
		};
		window.addEventListener('keydown', this.keyListener);
	}

	private render(): void {
		this.isRendering = true;
		const prevScroll = this.shell?.bodyEl.scrollTop ?? 0;
		const sel = this.options.state.selection;
		const meta = this.describeSelectionMeta(sel);

		const headerActions: ModalHeaderButton[] = [];
		const canStep = this.canNavigateSibling(sel);
		if (canStep) {
			headerActions.push(
				{
					icon: 'chevron-left',
					label: 'Poprzedni element (Alt+←)',
					onClick: () => this.navigateSibling(-1),
				},
				{
					icon: 'chevron-right',
					label: 'Następny element (Alt+→)',
					onClick: () => this.navigateSibling(1),
				},
			);
		}
		if (meta.filePath) {
			headerActions.push({
				icon: 'external-link',
				label: 'Otwórz notatkę w edytorze',
				onClick: () => {
					this.options.callbacks.onOpenFile(meta.filePath!);
					this.close();
				},
			});
		}
		headerActions.push({
			icon: 'more-horizontal',
			label: 'Więcej akcji',
			onClick: (event) => this.showMoreMenu(sel, event),
		});

		this.shell = buildModalShell(this, {
			width: 'min(980px, 95vw)',
			modalClass: 'ff-pg-quick-edit-modal',
			icon: meta.icon,
			accentColor: meta.accentColor,
			contextLabel: meta.contextLabel,
			subLabel: meta.subLabel,
			segments: this.buildHeaderSegments(sel),
			headerActions,
			footerPath: meta.filePath,
			onOpenFooterPath: meta.filePath
				? () => {
					this.options.callbacks.onOpenFile(meta.filePath!);
					this.close();
				}
				: undefined,
			footerStatus: 'Zapis automatyczny',
		});

		const { bodyEl, footerActionsEl } = this.shell;
		if (!sel) {
			bodyEl.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Wybierz element, aby rozpocząć edycję.' });
		} else if (sel.kind === 'column') {
			this.renderColumnEditor(bodyEl, sel.colId, sel.sub);
		} else if (sel.kind === 'beat') {
			this.renderBeatEditor(bodyEl, sel.beatFilePath);
		} else if (sel.kind === 'cell') {
			this.renderCellEditor(bodyEl, sel);
		} else if (sel.kind === 'secret') {
			this.renderSecretEditor(bodyEl, sel.secretId);
		} else if (sel.kind === 'character') {
			this.renderCharacterEditor(bodyEl, sel.characterFilePath);
		} else if (sel.kind === 'scene') {
			this.renderSceneEditor(bodyEl, sel.sceneFilePath);
		}

		// Przyciski stopki
		this.renderFooterActions(footerActionsEl, sel, meta.filePath);

		if (prevScroll > 0) {
			requestAnimationFrame(() => {
				if (this.shell) this.shell.bodyEl.scrollTop = prevScroll;
			});
		}
		this.isRendering = false;
	}

	private renderFooterActions(
		footerActionsEl: HTMLElement,
		sel: PlotGridSelection,
		filePath?: string,
	): void {
		if (sel?.kind === 'column') {
			const col = this.options.state.findGridCol(sel.colId);
			if (col && this.options.onAddSubcolumn) {
				const addSubBtn = footerActionsEl.createEl('button', {
					cls: 'ff-modal-btn',
					text: '+ Podkolumna',
					attr: { type: 'button' },
				});
				addSubBtn.addEventListener('click', () => this.options.onAddSubcolumn?.(col));
			}
		}

		if (filePath) {
			const openBtn = footerActionsEl.createEl('button', {
				cls: 'ff-modal-btn',
				text: 'Otwórz plik',
				attr: { type: 'button' },
			});
			openBtn.addEventListener('click', () => {
				this.options.callbacks.onOpenFile(filePath);
				this.close();
			});
		}

		if (sel?.kind === 'beat' && this.options.state.activeTab !== 'plotgrid' && this.options.callbacks.onShowInPlotGrid) {
			const gridBtn = footerActionsEl.createEl('button', {
				cls: 'ff-modal-btn',
				text: 'Pokaż w siatce',
				attr: { type: 'button' },
			});
			gridBtn.addEventListener('click', () => {
				this.options.callbacks.onShowInPlotGrid?.(undefined, sel.beatFilePath);
				this.close();
			});
		}

		const doneBtn = footerActionsEl.createEl('button', {
			cls: 'ff-modal-btn mod-cta',
			text: 'Gotowe',
			attr: { type: 'button' },
		});
		doneBtn.addEventListener('click', () => this.close());
	}

	private buildHeaderSegments(sel: PlotGridSelection): ModalSegmentItem[] | undefined {
		if (!sel) return undefined;
		if (sel.kind === 'cell') {
			return [
				{
					id: 'cell',
					label: 'Komórka',
					icon: 'grid-3x3',
					active: true,
					onClick: () => {},
				},
				{
					id: 'column',
					label: 'Kolumna',
					icon: 'columns',
					active: false,
					onClick: () => {
						this.options.state.selection = {
							kind: 'column',
							colId: sel.colId,
							colType: sel.colType,
							sub: sel.sub,
						};
						this.options.state.drawerMode = 'column';
						this.render();
					},
				},
				{
					id: 'beat',
					label: 'Beat',
					icon: 'file-text',
					active: false,
					onClick: () => {
						this.options.state.selection = {
							kind: 'beat',
							beatFilePath: sel.beatFilePath,
						};
						this.render();
					},
				},
			];
		}

		if (sel.kind === 'column') {
			const col = this.options.state.findGridCol(sel.colId);
			if (!col) return undefined;
			const subs = visibleColumnSubcolumns(col.source);
			if (subs.length === 0) return undefined;

			const items: ModalSegmentItem[] = [
				{
					id: '__all__',
					label: 'Cała kolumna',
					active: sel.sub === undefined,
					onClick: () => {
						this.options.state.selection = { ...sel, sub: undefined };
						this.render();
					},
				},
			];
			for (const s of subs.slice(0, 5)) {
				items.push({
					id: s.slug,
					label: s.label,
					active: sel.sub === s.slug,
					onClick: () => {
						this.options.state.selection = { ...sel, sub: s.slug };
						this.render();
					},
				});
			}
			return items;
		}
		return undefined;
	}

	private describeSelectionMeta(sel: PlotGridSelection): {
		icon: string;
		accentColor?: string;
		contextLabel: string;
		subLabel?: string;
		filePath?: string;
	} {
		if (!sel) {
			return { icon: 'layout-grid', contextLabel: 'Szczegóły PlotGrid' };
		}
		const state = this.options.state;
		switch (sel.kind) {
			case 'column': {
				const col = state.findGridCol(sel.colId);
				const subLabel = sel.sub === undefined
					? col?.source.id
					: sel.sub === null
						? '(bez podkolumny)'
						: (col ? (subcolumnLabelFor(col.source, sel.sub) ?? sel.sub) : sel.sub);
				return {
					icon: 'columns',
					accentColor: col?.color,
					contextLabel: `${col?.type ?? 'Kolumna'} · ${col?.source.nazwa ?? sel.colId}`,
					subLabel,
					filePath: col?.source.filePath,
				};
			}
			case 'beat': {
				const beat = state.data.beats.find(b => b.filePath === sel.beatFilePath);
				return {
					icon: 'file-text',
					contextLabel: beat ? `Beat · Akt ${beat.act}` : 'Beat',
					subLabel: beat ? `#${beat.order}` : undefined,
					filePath: beat?.filePath,
				};
			}
			case 'cell': {
				const beat = state.data.beats.find(b => b.filePath === sel.beatFilePath);
				const col = state.findGridCol(sel.colId);
				const sub = sel.sub && col ? (subcolumnLabelFor(col.source, sel.sub) ?? sel.sub) : '';
				return {
					icon: 'grid-3x3',
					accentColor: col?.color,
					contextLabel: col ? `${col.source.nazwa}${sub ? ` · ${sub}` : ''}` : 'Komórka',
					subLabel: beat ? `Beat #${beat.order} · ${beat.name}` : undefined,
					filePath: beat?.filePath,
				};
			}
			case 'secret': {
				const secret = state.data.secrets.find(s => s.id === sel.secretId);
				return {
					icon: 'key',
					contextLabel: 'Sekret',
					subLabel: secret?.id ?? sel.secretId,
					filePath: secret?.filePath,
				};
			}
			case 'character': {
				const ch = state.data.characters.find(c => c.filePath === sel.characterFilePath);
				return {
					icon: 'user',
					contextLabel: 'Obsada · Postać',
					subLabel: ch?.statusZrodla ? ENTRY_CONFIDENCE_LABELS[ch.statusZrodla] : undefined,
					filePath: ch?.filePath,
				};
			}
			case 'scene': {
				const sc = state.data.scenes.find(s => s.filePath === sel.sceneFilePath);
				return {
					icon: 'clapperboard',
					contextLabel: sc ? `Scena · Akt ${sc.act ?? 1}` : 'Scena',
					subLabel: sc?.beat ? `Beat: ${sc.beat}` : undefined,
					filePath: sc?.filePath,
				};
			}
		}
	}

	// =========================================================================
	// Nawigacja Poprzedni / Następny i menu "..."
	// =========================================================================

	private canNavigateSibling(sel: PlotGridSelection): boolean {
		if (!sel) return false;
		const d = this.options.state.data;
		if (sel.kind === 'beat') return d.beats.length > 1;
		if (sel.kind === 'column') return d.cols.length > 1;
		if (sel.kind === 'secret') return d.secrets.length > 1;
		if (sel.kind === 'character') return d.characters.length > 1;
		if (sel.kind === 'scene') return d.scenes.length > 1;
		return false;
	}

	private navigateSibling(delta: number): void {
		const sel = this.options.state.selection;
		if (!sel) return;
		const d = this.options.state.data;
		if (sel.kind === 'beat' && d.beats.length > 1) {
			const idx = d.beats.findIndex(b => b.filePath === sel.beatFilePath);
			const next = d.beats[(idx + delta + d.beats.length) % d.beats.length];
			if (next) {
				this.options.state.selection = { kind: 'beat', beatFilePath: next.filePath };
				this.render();
			}
		} else if (sel.kind === 'column' && d.cols.length > 1) {
			const idx = d.cols.findIndex(c => c.source.id === sel.colId);
			const next = d.cols[(idx + delta + d.cols.length) % d.cols.length];
			if (next) {
				this.options.state.selection = {
					kind: 'column',
					colId: next.source.id,
					colType: next.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic',
					sub: undefined,
				};
				this.render();
			}
		} else if (sel.kind === 'secret' && d.secrets.length > 1) {
			const idx = d.secrets.findIndex(s => s.id === sel.secretId);
			const next = d.secrets[(idx + delta + d.secrets.length) % d.secrets.length];
			if (next) {
				this.options.state.selection = { kind: 'secret', secretId: next.id };
				this.render();
			}
		} else if (sel.kind === 'character' && d.characters.length > 1) {
			const idx = d.characters.findIndex(c => c.filePath === sel.characterFilePath);
			const next = d.characters[(idx + delta + d.characters.length) % d.characters.length];
			if (next) {
				this.options.state.selection = { kind: 'character', characterFilePath: next.filePath };
				this.render();
			}
		} else if (sel.kind === 'scene' && d.scenes.length > 1) {
			const idx = d.scenes.findIndex(s => s.filePath === sel.sceneFilePath);
			const next = d.scenes[(idx + delta + d.scenes.length) % d.scenes.length];
			if (next) {
				this.options.state.selection = { kind: 'scene', sceneFilePath: next.filePath };
				this.render();
			}
		}
	}

	private showMoreMenu(sel: PlotGridSelection, event: MouseEvent): void {
		if (!sel) return;
		if (sel.kind === 'column') {
			const col = this.options.state.findGridCol(sel.colId);
			if (col && this.options.onOpenColumnMenu) {
				this.options.onOpenColumnMenu(col, sel.sub ?? null, event);
				return;
			}
		}
		const menu = new Menu();
		const meta = this.describeSelectionMeta(sel);
		if (meta.filePath) {
			menu.addItem(item => item
				.setTitle('Otwórz plik w edytorze')
				.setIcon('external-link')
				.onClick(() => {
					this.options.callbacks.onOpenFile(meta.filePath!);
					this.close();
				}));
		}
		if (sel.kind === 'beat' && this.options.callbacks.onMapFields) {
			menu.addItem(item => item
				.setTitle('Mapuj pola książki…')
				.setIcon('waypoints')
				.onClick(() => this.options.callbacks.onMapFields?.()));
		}
		if (sel.kind === 'secret' && this.options.callbacks.onLinkSecretBeats) {
			menu.addItem(item => item
				.setTitle('Powiąż z beatami…')
				.setIcon('link')
				.onClick(() => this.options.callbacks.onLinkSecretBeats?.(sel.secretId)));
		}
		menu.showAtMouseEvent(event);
	}

	// =========================================================================
	// Wspólny zapis z sygnalizacją w stopce
	// =========================================================================

	private async saveField(
		filePath: string,
		key: string,
		rawValue: string,
		type: EditableFieldType = 'text',
		rerenderAfter = false,
	): Promise<void> {
		if (!this.options.callbacks.onSaveField) return;
		this.shell?.setFooterStatus('Zapisywanie…');
		try {
			await this.options.callbacks.onSaveField(filePath, key, rawValue, type);
			this.shell?.setFooterStatus('✓ Zapisano');
			if (rerenderAfter) this.render();
		} catch (err) {
			this.shell?.setFooterStatus('Błąd zapisu');
			new Notice(`Nie udało się zapisać pola „${key}".`);
			console.error('FeatherFlame QuickEditModal saveField error:', err);
		}
	}

	private buildEntryCallbacks(): EntryEditCallbacks {
		const cb = this.options.callbacks;
		return {
			onAddEntry: cb.onAddEntry
				? async (fp, k, val) => {
					this.shell?.setFooterStatus('Dodawanie wpisu…');
					await cb.onAddEntry!(fp, k, val);
					this.shell?.setFooterStatus('✓ Dodano wpis');
					this.render();
				}
				: undefined,
			onEditEntry: cb.onEditEntry
				? async (fp, k, idx, val) => {
					this.shell?.setFooterStatus('Zapisywanie…');
					await cb.onEditEntry!(fp, k, idx, val);
					this.shell?.setFooterStatus('✓ Zapisano');
				}
				: undefined,
			onDeleteEntry: cb.onDeleteEntry
				? async (fp, k, idx) => {
					this.shell?.setFooterStatus('Usuwanie…');
					await cb.onDeleteEntry!(fp, k, idx);
					this.shell?.setFooterStatus('✓ Usunięto wpis');
					this.render();
				}
				: undefined,
			onSetStatus: cb.onSetEntryStatus
				? async (fp, k, idx, st) => {
					this.shell?.setFooterStatus('Zapisywanie statusu…');
					await cb.onSetEntryStatus!(fp, k, idx, st);
					this.shell?.setFooterStatus('✓ Zapisano status');
				}
				: undefined,
		};
	}

	// =========================================================================
	// 1. Edytor Kolumny / Podkolumny (podwójne kliknięcie na kolumnę)
	// =========================================================================

	private renderColumnEditor(body: HTMLElement, colId: string, sub?: string | null): void {
		const state = this.options.state;
		const col = state.findGridCol(colId);
		if (!col) {
			body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Nie znaleziono kolumny.' });
			return;
		}
		const source = col.source as any;
		const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
		const leaves = col.leaves.length > 0 ? col.leaves : [null];
		const subsToCheck = sub !== undefined ? [sub] : leaves;

		// Hero Title + progress
		const hero = body.createDiv('ff-qe-hero');
		const titleRow = hero.createDiv('ff-qe-hero-title-row');
		const colorSwatch = titleRow.createEl('input', {
			cls: 'ff-qe-hero-color-dot',
			attr: { type: 'color', title: 'Zmień kolor kolumny' },
		});
		colorSwatch.value = /^#[0-9a-fA-F]{6}$/.test(col.color) ? col.color : '#6366f1';
		colorSwatch.disabled = !source.filePath;
		colorSwatch.addEventListener('change', () => {
			void this.saveField(source.filePath, 'kolor', colorSwatch.value, 'text', true);
		});

		this.renderHeroEditableTitle(titleRow, {
			value: source.nazwa,
			placeholder: 'Nazwa kolumny…',
			readOnly: !source.filePath,
			onSave: (next) => this.saveField(source.filePath, 'nazwa', next, 'text', true),
		});

		hero.createSpan({ cls: 'ff-qe-type-badge', text: col.type });

		const filledBeats = state.data.beats.filter(b =>
			subsToCheck.some(s => cellValue(b, col.source.id, s, colType).length > 0),
		).length;
		const totalBeats = state.data.beats.length;
		const pct = totalBeats > 0 ? Math.round((filledBeats / totalBeats) * 100) : 0;
		const progressRow = hero.createDiv('ff-qe-progress-row');
		progressRow.createSpan({ cls: 'ff-qe-progress-label', text: `Pokrycie beatów: ${filledBeats}/${totalBeats} (${pct}%)` });
		const track = progressRow.createDiv('ff-qe-progress-track');
		const fill = track.createDiv('ff-qe-progress-fill');
		fill.style.width = `${pct}%`;
		fill.style.background = col.color;

		// 2-kolumnowa siatka właściwości
		const grid = createPropertyGrid(body);

		renderInlinePropValue(
			createPropertyRow(grid, { icon: 'fingerprint', label: 'Identyfikator' }),
			{ value: source.id, readOnly: true, mono: true, onSave: () => {} },
		);

		if (col.type === 'Arc' || col.type === 'Subplot') {
			renderPropSelect(
				createPropertyRow(grid, { icon: 'circle-dot', label: 'Stan' }),
				{
					value: source.stan ?? 'otwarte',
					choices: STAN_CHOICES,
					onChange: (next) => this.saveField(source.filePath, 'stan', next),
				},
			);
		}

		renderInlinePropValue(
			createPropertyRow(grid, { icon: 'list-ordered', label: 'Kolejność' }),
			{
				value: source.columnOrder,
				type: 'number',
				readOnly: !source.filePath,
				onSave: (next) => this.saveField(source.filePath, 'column_order', next, 'number', true),
			},
		);

		if (col.type === 'Arc') {
			const ownerChoices = state.data.characters.map(ch => ({
				value: ch.name,
				label: ch.name,
			}));
			renderPropSelect(
				createPropertyRow(grid, { icon: 'user', label: 'Właściciel' }),
				{
					value: source.owner ?? '',
					choices: ownerChoices,
					allowEmpty: true,
					emptyLabel: '+ Przypisz postać',
					onChange: (next) => this.saveField(source.filePath, 'owner', next),
				},
			);
		}

		const allSubs = columnSubcolumns(col.source);
		if (allSubs.length > 0) {
			renderPropSelect(
				createPropertyRow(grid, { icon: 'star', label: 'Domyślna podkolumna' }),
				{
					value: defaultSubcolumnSlugFor(col.source) ?? '',
					choices: allSubs.map(s => ({ value: s.slug, label: s.label })),
					allowEmpty: true,
					emptyLabel: 'Brak domyślnej',
					onChange: (next) => this.saveField(source.filePath, 'podkolumna_domyslna', next),
				},
			);
		}

		// Wiersz podkolumn jako pigułki + przycisk "+ Dodaj podkolumnę"
		const subsSlot = createPropertyRow(grid, { icon: 'columns', label: 'Podkolumny' });
		const subsPills = subsSlot.createDiv('ff-qe-tag-list');
		for (const s of allSubs) {
			const chip = subsPills.createEl('button', {
				cls: `ff-qe-tag-pill${sub === s.slug ? ' is-active' : ''}`,
				text: s.label,
				attr: { type: 'button', title: 'Kliknij, aby filtrować lub edytować podkolumnę' },
			});
			chip.addEventListener('click', () => {
				this.options.state.selection = {
					kind: 'column',
					colId: col.source.id,
					colType,
					sub: sub === s.slug ? undefined : s.slug,
				};
				this.render();
			});
		}
		if (this.options.onAddSubcolumn) {
			const addSubPill = subsPills.createEl('button', {
				cls: 'ff-qe-tag-add',
				text: '+ Dodaj',
				attr: { type: 'button' },
			});
			addSubPill.addEventListener('click', () => this.options.onAddSubcolumn?.(col));
		}

		// Jeżeli oglądamy konkretną podkolumnę łuku, pokaż jej definicję
		if (col.type === 'Arc' && sub) {
			const subLabel = subcolumnLabelFor(col.source, sub) ?? sub;
			const defText = source.definitions?.[subLabel] ?? source.definitions?.[sub] ?? '';
			const defMeta = source.definitionMeta?.[subLabel] ?? source.definitionMeta?.[sub];
			const defSec = createModalSection(body, `DEFINICJA PODKOLUMNY · ${subLabel.toUpperCase()}`);
			if (this.options.onEditArcDefinition) {
				const editDefBtn = defSec.actionsEl.createEl('button', {
					cls: 'ff-modal-sec-btn',
					text: 'Edytuj definicję…',
					attr: { type: 'button' },
				});
				editDefBtn.addEventListener('click', () => this.options.onEditArcDefinition?.(col.source.id, subLabel));
			}
			const card = defSec.sectionEl.createDiv('ff-qe-definition-card');
			if (defMeta?.stan) {
				card.createSpan({ cls: 'ff-qe-mini-badge', text: defMeta.stan });
			}
			card.createDiv({
				cls: `ff-qe-definition-text${defText ? '' : ' is-empty'}`,
				text: defText || 'Brak opisu definicji dla tej podkolumny.',
			});
			if (defMeta?.uwagi) {
				card.createDiv({ cls: 'ff-qe-definition-note', text: `Uwagi: ${defMeta.uwagi}` });
			}
		}

		// Sekcja: Opis / Fundamenty kolumny
		if (col.type === 'Subplot') {
			const descSec = createModalSection(body, 'OPIS WĄTKU');
			renderNarrativeTextarea(descSec.sectionEl, {
				value: source.description,
				placeholder: 'Dodaj opis wątku fabularnego…',
				rows: 3,
				readOnly: !source.filePath,
				onSave: (next) => this.saveField(source.filePath, 'opis', next, 'textarea'),
			});
		} else if (col.type === 'Arc') {
			const arcSec = createModalSection(body, 'FUNDAMENTY ŁUKU');
			const arcGrid = arcSec.sectionEl.createDiv('ff-qe-narrative-grid');
			const foundationFields: Array<[string, string, string]> = [
				['lie', 'Kłamstwo (Lie)', 'W co bohater błędnie wierzy na początku?'],
				['truth', 'Prawda (Truth)', 'Jaką prawdę musi odkryć?'],
				['want', 'Pragnienie (Want)', 'Zewnętrzny cel bohatera…'],
				['need', 'Potrzeba (Need)', 'Wewnętrzna potrzeba psychologiczna…'],
				['ghost', 'Duch przeszłości (Ghost)', 'Rana lub wydarzenie z przeszłości…'],
				['flaws', 'Wady (Flaws)', 'Wady charakteru…'],
				['handicaps', 'Ograniczenia sytuacyjne', 'Zewnętrzne przeszkody / handicapy…'],
				['limitations', 'Granice (Limitations)', 'Czego bohater nie może przekroczyć…'],
			];
			for (const [key, label, placeholder] of foundationFields) {
				const val = source[key] || source.definitions?.[key] || '';
				const card = arcGrid.createDiv('ff-qe-narrative-card');
				card.createDiv({ cls: 'ff-qe-narrative-label', text: label });
				renderNarrativeTextarea(card, {
					value: val,
					placeholder,
					rows: 2,
					readOnly: !source.filePath,
					onSave: (next) => this.saveField(source.filePath, key, next, 'textarea'),
				});
			}
		}

		// Nieprzypisane wpisy banner
		const unassignedCount = state.data.beats.reduce(
			(acc, b) => acc + cellValue(b, col.source.id, null, colType).length,
			0,
		);
		if (col.hasSubcolumns && unassignedCount > 0 && this.options.callbacks.onMoveUnassignedEntries) {
			const banner = body.createDiv('ff-qe-alert-banner');
			banner.createSpan({
				text: `${unassignedCount} wpisów w tej kolumnie nie ma jeszcze przypisanej podkolumny.`,
			});
			const moveBtn = banner.createEl('button', {
				cls: 'ff-modal-btn mod-cta',
				text: 'Przenieś do podkolumny…',
				attr: { type: 'button' },
			});
			moveBtn.addEventListener('click', () => this.options.callbacks.onMoveUnassignedEntries?.(col.source.id));
		}

		// Sekcja: WPISY W ZAKRESIE + szybkie dodawanie do dowolnego beatu + wyszukiwarka
		const rangeGroups: EntryGroupSpec[] = [];
		let totalEntries = 0;
		const q = this.entrySearchQuery.trim().toLowerCase();

		for (const beat of state.data.beats) {
			const items: EntryGroupSpec['items'] = [];
			for (const s of subsToCheck) {
				const values = cellValue(beat, col.source.id, s, colType);
				const filtered = q
					? values.filter(v => v.toLowerCase().includes(q) || beat.name.toLowerCase().includes(q))
					: values;
				if (filtered.length > 0) {
					totalEntries += filtered.length;
					items.push({
						label: s ? (subcolumnLabelFor(col.source, s) ?? s) : (col.hasSubcolumns ? '(bez podkolumny)' : undefined),
						filePath: beat.filePath,
						key: cellKey(col.source.id, s, colType),
						values: filtered,
						statuses: getEntryStatuses(beat, cellKey(col.source.id, s, colType)),
					});
				}
			}
			if (items.length > 0) {
				rangeGroups.push({
					title: `Beat ${beat.order} — ${beat.name}`,
					items,
				});
			}
		}

		const subTitleLabel = sub === null
			? (col.hasSubcolumns ? '(bez podkolumny)' : source.nazwa)
			: sub !== undefined
				? (subcolumnLabelFor(col.source, sub) ?? sub)
				: 'cała kolumna';

		const entriesSec = createModalSection(body, `WPISY W ZAKRESIE (${subTitleLabel.toUpperCase()})`, {
			counter: totalEntries,
		});

		// Pasek filtrowania wpisów (jak w Image 3)
		const searchInput = entriesSec.actionsEl.createEl('input', {
			cls: 'ff-modal-sec-search',
			attr: { type: 'search', placeholder: 'Filtruj wpisy…' },
		});
		searchInput.value = this.entrySearchQuery;
		searchInput.addEventListener('input', () => {
			this.entrySearchQuery = searchInput.value;
			this.render();
		});

		// Szybkie dodawanie wpisu do wybranego beatu
		if (state.data.beats.length > 0 && this.options.callbacks.onAddEntry) {
			this.renderColumnQuickAddBar(entriesSec.sectionEl, col, colType, sub);
		}

		renderEntryGroups(entriesSec.sectionEl, rangeGroups, this.buildEntryCallbacks(), {
			headerEl: entriesSec.actionsEl,
			emptyText: q ? 'Brak wpisów pasujących do filtra.' : 'Brak wpisów w tym zakresie.',
		});

		// Sekcja: WALIDACJE i SCENY
		this.renderColumnValidationsAndScenes(body, col);
	}

	private renderColumnQuickAddBar(
		container: HTMLElement,
		col: GridCol,
		colType: 'arc' | 'subplot' | 'mechanic',
		sub: string | null | undefined,
	): void {
		const beats = this.options.state.data.beats;
		const bar = container.createDiv('ff-qe-quick-add-bar');

		const beatSelect = bar.createEl('select', { cls: 'ff-qe-quick-select' });
		for (const b of beats) {
			beatSelect.createEl('option', { text: `#${b.order} ${b.name}`, attr: { value: b.filePath } });
		}

		let subSlug = sub !== undefined ? sub : defaultSubcolumnSlugFor(col.source);
		const allSubs = columnSubcolumns(col.source);
		if (sub === undefined && allSubs.length > 0) {
			const subSelect = bar.createEl('select', { cls: 'ff-qe-quick-select is-sub' });
			for (const s of allSubs) {
				subSelect.createEl('option', { text: s.label, attr: { value: s.slug } });
			}
			subSlug = subSlug ?? allSubs[0]?.slug ?? null;
			if (subSlug) subSelect.value = subSlug;
			subSelect.addEventListener('change', () => {
				subSlug = subSelect.value || null;
			});
		}

		const input = bar.createEl('input', {
			cls: 'ff-qe-quick-input',
			attr: { type: 'text', placeholder: 'Dodaj nowy wpis do wybranego beatu… (Enter)' },
		});
		const addBtn = bar.createEl('button', {
			cls: 'ff-modal-btn',
			text: 'Dodaj',
			attr: { type: 'button' },
		});

		const submit = async (): Promise<void> => {
			const val = input.value.trim();
			if (!val) return;
			const targetBeat = beatSelect.value;
			const targetKey = cellKey(col.source.id, subSlug ?? null, colType);
			addBtn.disabled = true;
			input.disabled = true;
			try {
				await this.options.callbacks.onAddEntry?.(targetBeat, targetKey, val);
				input.value = '';
				this.shell?.setFooterStatus('✓ Dodano wpis');
				this.render();
			} finally {
				addBtn.disabled = false;
				input.disabled = false;
			}
		};

		addBtn.addEventListener('click', () => { void submit(); });
		input.addEventListener('keydown', (e) => {
			e.stopPropagation();
			if (e.key === 'Enter') {
				e.preventDefault();
				void submit();
			}
		});
	}

	private renderColumnValidationsAndScenes(body: HTMLElement, col: GridCol): void {
		const state = this.options.state;
		const source = col.source as any;

		const issues = state.data.validation.issues.filter(i =>
			i.title.toLowerCase().includes(source.id.toLowerCase()) ||
			i.detail.toLowerCase().includes(source.id.toLowerCase()) ||
			i.title.toLowerCase().includes(source.nazwa.toLowerCase()),
		);

		const valSec = createModalSection(body, 'WALIDACJE', { counter: issues.length || 'OK' });
		const valBox = valSec.sectionEl.createDiv('ff-pg-val-box');
		if (issues.length > 0) {
			for (const iss of issues) {
				valBox.createDiv({ cls: 'ff-pg-val-item is-warn', text: `${iss.title}: ${iss.detail}` });
			}
		} else if (col.type === 'Arc' && !source.truth) {
			valBox.createDiv({ cls: 'ff-pg-val-item is-warn', text: 'Pole „truth” nie zostało jeszcze zdefiniowane.' });
		} else {
			valBox.createDiv({ cls: 'ff-pg-val-item is-ok', text: 'Wszystkie reguły spójności spełnione.' });
		}

		const relatedScenes = state.data.scenes.filter(s => {
			const subs = s.subplots ?? [];
			return subs.some(sp => sp.toLowerCase() === source.nazwa.toLowerCase() || sp.toLowerCase() === source.id.toLowerCase());
		});
		if (relatedScenes.length > 0) {
			const scSec = createModalSection(body, 'SCENY Z TYM WĄTKIEM', { counter: relatedScenes.length });
			const pills = scSec.sectionEl.createDiv('ff-qe-link-pills');
			for (const sc of relatedScenes) {
				const btn = pills.createEl('button', {
					cls: 'ff-qe-link-pill',
					attr: { type: 'button' },
				});
				setIcon(btn.createSpan('ff-qe-link-pill-icon'), 'clapperboard');
				btn.createSpan({ text: sc.title });
				btn.addEventListener('click', () => {
					this.options.state.selection = { kind: 'scene', sceneFilePath: sc.filePath };
					this.render();
				});
			}
		}
	}

	// =========================================================================
	// 2. Edytor Wiersza / Beatu (podwójne kliknięcie na wiersz)
	// =========================================================================

	private renderBeatEditor(body: HTMLElement, beatFilePath: string): void {
		const state = this.options.state;
		const beat = state.data.beats.find(b => b.filePath === beatFilePath);
		if (!beat) {
			body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Nie znaleziono beatu.' });
			return;
		}

		// Hero Title
		const hero = body.createDiv('ff-qe-hero');
		const titleRow = hero.createDiv('ff-qe-hero-title-row');
		this.renderHeroEditableTitle(titleRow, {
			value: beat.name,
			placeholder: 'Nazwa beatu…',
			onSave: (next) => this.saveField(beat.filePath, 'title', next, 'text', true),
		});

		const beatConfidence = parseEntryConfidence(beat.status);
		if (beatConfidence) {
			const badge = titleRow.createSpan({
				cls: `ff-pg-status-pill is-${beatConfidence}`,
				text: ENTRY_CONFIDENCE_LABELS[beatConfidence],
			});
			badge.setAttribute('title', 'Pewność wynikająca z wpisów lub statusu beatu');
		}

		// 2-kolumnowa siatka właściwości (Image 1!)
		const grid = createPropertyGrid(body);

		const currentStatus = beatConfidence ? ENTRY_CONFIDENCE_LABELS[beatConfidence] : (beat.status ?? 'Robocze');
		renderPropSelect(
			createPropertyRow(grid, { icon: 'circle-dot', label: 'Status' }),
			{
				value: currentStatus,
				choices: BEAT_STATUS_CHOICES,
				onChange: (next) => this.saveField(beat.filePath, 'Status', next, 'text', true),
			},
		);

		renderInlinePropValue(
			createPropertyRow(grid, { icon: 'layers', label: 'Akt' }),
			{
				value: beat.act,
				type: 'number',
				onSave: (next) => this.saveField(beat.filePath, 'Act', next, 'number', true),
			},
		);

		renderInlinePropValue(
			createPropertyRow(grid, { icon: 'hash', label: 'Kolejność (Order)' }),
			{
				value: beat.order,
				type: 'number',
				onSave: (next) => this.saveField(beat.filePath, 'Order', next, 'number', true),
			},
		);

		renderInlinePropValue(
			createPropertyRow(grid, { icon: 'percent', label: 'Zakres (Range)' }),
			{
				value: beat.range ?? '',
				placeholder: 'Ustaw zakres…',
				onSave: (next) => this.saveField(beat.filePath, 'Range', next),
			},
		);

		const tensionSlot = createPropertyRow(grid, { icon: 'activity', label: 'Napięcie (1–10)' });
		renderInlinePropValue(tensionSlot, {
			value: beat.tension ?? '',
			type: 'number',
			placeholder: 'Ustaw (1-10)',
			onSave: (next) => this.saveField(beat.filePath, 'StoryTension', next, 'number', true),
		});

		const pacingSlot = createPropertyRow(grid, { icon: 'gauge', label: 'Tempo (1–10)' });
		renderInlinePropValue(pacingSlot, {
			value: beat.pacing ?? '',
			type: 'number',
			placeholder: 'Ustaw (1-10)',
			onSave: (next) => this.saveField(beat.filePath, 'StoryPacing', next, 'number', true),
		});

		if (beat.tension != null || beat.pacing != null) {
			const barsWrap = createPropertyRow(grid, { icon: 'bar-chart-2', label: 'Dynamika' });
			renderTensionTempoBars(barsWrap, { tension: beat.tension, pacing: beat.pacing });
		}

		renderPropSelect(
			createPropertyRow(grid, { icon: 'user', label: 'POV' }),
			{
				value: beat.pov ?? '',
				choices: state.data.characters.map(c => ({ value: c.name, label: c.name })),
				allowEmpty: true,
				emptyLabel: '+ Przypisz POV',
				onChange: (next) => this.saveField(beat.filePath, 'POV', next),
			},
		);

		// Zmapowane atrybuty
		for (const attr of Object.values(beat.mappedAttributes ?? {})) {
			renderInlinePropValue(
				createPropertyRow(grid, { icon: 'sliders-horizontal', label: attr.label }),
				{
					value: attr.value,
					placeholder: 'Ustaw…',
					onSave: (next) => this.saveField(beat.filePath, attr.sourceKey, next),
				},
			);
		}

		// Sekrety powiązane z beatem
		const allSecrets: Array<{ id: string; kind: SecretEventKind }> = [
			...beat.sekretZasiew.map(id => ({ id, kind: 'zasiew' as SecretEventKind })),
			...beat.sekretCzesciowo.map(id => ({ id, kind: 'czesciowo' as SecretEventKind })),
			...beat.sekretPelne.map(id => ({ id, kind: 'pelne' as SecretEventKind })),
			...beat.sekretPodwazenie.map(id => ({ id, kind: 'podwazenie' as SecretEventKind })),
		];
		if (allSecrets.length > 0) {
			const secSlot = createPropertyRow(grid, { icon: 'key', label: 'Sekrety' });
			const chips = secSlot.createDiv('ff-qe-tag-list');
			for (const sk of allSecrets) {
				renderSecretChip(chips, {
					kind: sk.kind,
					secretId: sk.id,
					interactive: true,
					onClick: () => {
						this.options.state.selection = { kind: 'secret', secretId: sk.id };
						this.render();
					},
				});
			}
		}

		// Przycisk "+ Dodaj atrybut" pod siatką (wzorzec z Image 1!)
		this.renderAddAttributeControl(body, beat.filePath);

		// Sekcja: CEL / OPIS BEATU
		const descSec = createModalSection(body, 'CEL BEATU (OPIS)');
		renderNarrativeTextarea(descSec.sectionEl, {
			value: beat.purpose,
			placeholder: 'Dodaj cel narracyjny beatu…',
			rows: 3,
			onSave: (next) => this.saveField(beat.filePath, 'Purpose', next, 'textarea'),
		});

		// Sekcja: WPISY W WIERSZU (z szybkim dodawaniem do wybranej kolumny!)
		const beatGroups: EntryGroupSpec[] = [];
		let totalEntries = 0;
		for (const col of state.data.cols) {
			const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
			const leaves = col.leaves.length > 0 ? col.leaves : [null];
			const items: EntryGroupSpec['items'] = [];
			for (const sub of leaves) {
				const values = cellValue(beat, col.source.id, sub, colType);
				if (values.length > 0) {
					totalEntries += values.length;
					items.push({
						label: sub ? (subcolumnLabelFor(col.source, sub) ?? sub) : (col.hasSubcolumns ? '(bez podkolumny)' : undefined),
						filePath: beat.filePath,
						key: cellKey(col.source.id, sub, colType),
						values,
						statuses: getEntryStatuses(beat, cellKey(col.source.id, sub, colType)),
					});
				}
			}
			if (items.length > 0) {
				beatGroups.push({
					title: `${col.type.toUpperCase()}: ${(col.source as any).nazwa}`,
					items,
				});
			}
		}

		const entriesSec = createModalSection(body, 'WPISY W WIERSZU', { counter: totalEntries });
		if (state.data.cols.length > 0 && this.options.callbacks.onAddEntry) {
			this.renderBeatQuickAddBar(entriesSec.sectionEl, beat.filePath);
		}
		renderEntryGroups(entriesSec.sectionEl, beatGroups, this.buildEntryCallbacks(), {
			headerEl: entriesSec.actionsEl,
			emptyText: 'Brak wpisów w tym wierszu. Wybierz kolumnę powyżej, aby dodać pierwszy wpis.',
		});

		// Pozostałe pola pliku (jeśli istnieją)
		const extraEntries = Object.entries(beat.extraFields ?? {});
		if (extraEntries.length > 0) {
			const extraSec = createModalSection(body, 'POZOSTAŁE POLA PLIKU', { counter: extraEntries.length });
			if (this.options.callbacks.onMapFields) {
				const mapBtn = extraSec.actionsEl.createEl('button', {
					cls: 'ff-modal-sec-btn',
					text: 'Mapuj pola…',
					attr: { type: 'button' },
				});
				mapBtn.addEventListener('click', () => this.options.callbacks.onMapFields?.());
			}
			const extraGrid = createPropertyGrid(extraSec.sectionEl);
			for (const [key, value] of extraEntries) {
				renderInlinePropValue(
					createPropertyRow(extraGrid, { icon: 'tag', label: key }),
					{
						value,
						placeholder: 'Ustaw…',
						onSave: (next) => this.saveField(beat.filePath, key, next),
					},
				);
			}
		}

		// Sceny i decyzje powiązane z beatem
		const beatScenes = state.data.scenes.filter(s => s.beat && s.beat.toLowerCase() === beat.name.toLowerCase());
		const relatedDecisions = state.data.decisions.filter(decision =>
			decision.dotyczyBeatow?.some(name => name.trim().toLowerCase() === beat.name.toLowerCase()),
		);
		if (beatScenes.length > 0 || relatedDecisions.length > 0) {
			const relSec = createModalSection(body, 'POWIĄZANE SCENY I DECYZJE', {
				counter: beatScenes.length + relatedDecisions.length,
			});
			const pills = relSec.sectionEl.createDiv('ff-qe-link-pills');
			for (const sc of beatScenes) {
				const btn = pills.createEl('button', { cls: 'ff-qe-link-pill', attr: { type: 'button' } });
				setIcon(btn.createSpan('ff-qe-link-pill-icon'), 'clapperboard');
				btn.createSpan({ text: sc.title });
				btn.addEventListener('click', () => {
					this.options.state.selection = { kind: 'scene', sceneFilePath: sc.filePath };
					this.render();
				});
			}
			for (const dec of relatedDecisions) {
				const btn = pills.createEl('button', { cls: 'ff-qe-link-pill', attr: { type: 'button' } });
				setIcon(btn.createSpan('ff-qe-link-pill-icon'), 'git-branch');
				btn.createSpan({ text: `#${dec.id} — ${dec.pytanie}` });
				btn.addEventListener('click', () => this.options.callbacks.onOpenDecision?.(dec.id));
			}
		}
	}

	private renderBeatQuickAddBar(container: HTMLElement, beatFilePath: string): void {
		const cols = this.options.state.data.cols;
		const bar = container.createDiv('ff-qe-quick-add-bar');
		const targetSelect = bar.createEl('select', { cls: 'ff-qe-quick-select' });

		const targets: Array<{ key: string; label: string }> = [];
		for (const col of cols) {
			const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
			const subs = visibleColumnSubcolumns(col.source);
			if (subs.length > 0) {
				for (const s of subs) {
					targets.push({
						key: cellKey(col.source.id, s.slug, colType),
						label: `${col.source.nazwa} → ${s.label}`,
					});
				}
			} else {
				targets.push({
					key: cellKey(col.source.id, null, colType),
					label: `${col.type}: ${col.source.nazwa}`,
				});
			}
		}
		for (const t of targets) {
			targetSelect.createEl('option', { text: t.label, attr: { value: t.key } });
		}

		const input = bar.createEl('input', {
			cls: 'ff-qe-quick-input',
			attr: { type: 'text', placeholder: 'Dodaj nowy wpis w wybranej kolumnie… (Enter)' },
		});
		const addBtn = bar.createEl('button', {
			cls: 'ff-modal-btn',
			text: 'Dodaj',
			attr: { type: 'button' },
		});

		const submit = async (): Promise<void> => {
			const val = input.value.trim();
			if (!val || !targetSelect.value) return;
			addBtn.disabled = true;
			input.disabled = true;
			try {
				await this.options.callbacks.onAddEntry?.(beatFilePath, targetSelect.value, val);
				input.value = '';
				this.shell?.setFooterStatus('✓ Dodano wpis');
				this.render();
			} finally {
				addBtn.disabled = false;
				input.disabled = false;
			}
		};

		addBtn.addEventListener('click', () => { void submit(); });
		input.addEventListener('keydown', (e) => {
			e.stopPropagation();
			if (e.key === 'Enter') {
				e.preventDefault();
				void submit();
			}
		});
	}

	private renderAddAttributeControl(container: HTMLElement, filePath: string): void {
		const wrap = container.createDiv('ff-qe-add-attr-wrap');
		const btnRow = wrap.createDiv('ff-qe-add-attr-actions');

		const addAttrBtn = btnRow.createEl('button', {
			cls: 'ff-qe-ghost-add-btn',
			attr: { type: 'button' },
		});
		setIcon(addAttrBtn.createSpan('ff-qe-ghost-add-icon'), 'plus');
		addAttrBtn.createSpan({ text: 'Dodaj atrybut' });

		if (this.options.callbacks.onMapFields) {
			const mapBtn = btnRow.createEl('button', {
				cls: 'ff-qe-ghost-add-btn',
				attr: { type: 'button' },
			});
			setIcon(mapBtn.createSpan('ff-qe-ghost-add-icon'), 'waypoints');
			mapBtn.createSpan({ text: 'Mapuj pola…' });
			mapBtn.addEventListener('click', () => this.options.callbacks.onMapFields?.());
		}

		const inlineForm = wrap.createDiv('ff-qe-add-attr-form is-hidden');
		const keyInput = inlineForm.createEl('input', {
			cls: 'ff-qe-quick-input',
			attr: { type: 'text', placeholder: 'Nazwa pola (np. Lokacja)' },
		});
		const valInput = inlineForm.createEl('input', {
			cls: 'ff-qe-quick-input',
			attr: { type: 'text', placeholder: 'Wartość…' },
		});
		const saveBtn = inlineForm.createEl('button', {
			cls: 'ff-modal-btn mod-cta',
			text: 'Zapisz',
			attr: { type: 'button' },
		});
		const cancelBtn = inlineForm.createEl('button', {
			cls: 'ff-modal-btn',
			text: 'Anuluj',
			attr: { type: 'button' },
		});

		addAttrBtn.addEventListener('click', () => {
			inlineForm.removeClass('is-hidden');
			keyInput.focus();
		});
		cancelBtn.addEventListener('click', () => {
			inlineForm.addClass('is-hidden');
			keyInput.value = '';
			valInput.value = '';
		});
		const commit = async (): Promise<void> => {
			const k = keyInput.value.trim();
			const v = valInput.value.trim();
			if (!k) {
				new Notice('Podaj nazwę atrybutu.');
				return;
			}
			await this.saveField(filePath, k, v, 'text', true);
		};
		saveBtn.addEventListener('click', () => { void commit(); });
		valInput.addEventListener('keydown', (e) => {
			e.stopPropagation();
			if (e.key === 'Enter') {
				e.preventDefault();
				void commit();
			} else if (e.key === 'Escape') {
				cancelBtn.click();
			}
		});
	}

	// =========================================================================
	// 3. Edytor Komórki (podwójne kliknięcie na komórkę siatki)
	// =========================================================================

	private renderCellEditor(
		body: HTMLElement,
		sel: { beatFilePath: string; colId: string; sub: string | null; colType: 'arc' | 'subplot' | 'mechanic' },
	): void {
		const state = this.options.state;
		const beat = state.data.beats.find(b => b.filePath === sel.beatFilePath);
		const col = state.findGridCol(sel.colId);
		if (!beat || !col) {
			body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Nie znaleziono komórki.' });
			return;
		}

		const values = cellValue(beat, col.source.id, sel.sub, sel.colType);
		const canonicalKey = cellKey(col.source.id, sel.sub, sel.colType);
		const subLabel = sel.sub ? (subcolumnLabelFor(col.source, sel.sub) ?? sel.sub) : '';

		// Hero
		const hero = body.createDiv('ff-qe-hero');
		const titleRow = hero.createDiv('ff-qe-hero-title-row');
		const dot = titleRow.createSpan('ff-qe-hero-dot');
		dot.style.background = col.color;
		titleRow.createEl('h2', {
			cls: 'ff-qe-hero-title',
			text: `${col.source.nazwa}${subLabel ? ` · ${subLabel}` : ''}`,
		});
		titleRow.createSpan({ cls: 'ff-qe-type-badge', text: `Beat #${beat.order}: ${beat.name}` });

		// Sekcja wpisów komórki
		const entriesSec = createModalSection(body, 'WPISY W KOMÓRCE', {
			counter: values.length,
			noDivider: true,
		});
		renderEditableEntryList(
			entriesSec.sectionEl,
			beat.filePath,
			canonicalKey,
			values,
			this.buildEntryCallbacks(),
			{
				emptyText: 'Brak wpisu w tej komórce — dodaj poniżej.',
				statuses: getEntryStatuses(beat, canonicalKey),
			},
		);

		// Kontekst komórki obok siebie (Beat Purpose + Definicja kolumny)
		const ctxSec = createModalSection(body, 'KONTEKST KOMÓRKI');
		const ctxGrid = ctxSec.sectionEl.createDiv('ff-qe-narrative-grid');

		const beatCard = ctxGrid.createDiv('ff-qe-narrative-card');
		beatCard.createDiv({ cls: 'ff-qe-narrative-label', text: `CEL BEATU #${beat.order} (${beat.name})` });
		renderNarrativeTextarea(beatCard, {
			value: beat.purpose,
			placeholder: 'Dodaj cel beatu…',
			rows: 3,
			onSave: (next) => this.saveField(beat.filePath, 'Purpose', next, 'textarea'),
		});

		const source = col.source as any;
		const colCard = ctxGrid.createDiv('ff-qe-narrative-card');
		if (col.type === 'Arc' && subLabel) {
			const def = source.definitions?.[subLabel] ?? source.definitions?.[sel.sub ?? ''] ?? '';
			colCard.createDiv({ cls: 'ff-qe-narrative-label', text: `DEFINICJA PODKOLUMNY (${subLabel.toUpperCase()})` });
			colCard.createDiv({
				cls: `ff-qe-definition-text${def ? '' : ' is-empty'}`,
				text: def || 'Brak definicji dla tej podkolumny.',
			});
		} else if (col.type === 'Subplot') {
			colCard.createDiv({ cls: 'ff-qe-narrative-label', text: `OPIS WĄTKU (${source.nazwa})` });
			renderNarrativeTextarea(colCard, {
				value: source.description,
				placeholder: 'Dodaj opis wątku…',
				rows: 3,
				readOnly: !source.filePath,
				onSave: (next) => this.saveField(source.filePath, 'opis', next, 'textarea'),
			});
		} else {
			colCard.createDiv({ cls: 'ff-qe-narrative-label', text: `PODSUMOWANIE (${col.type})` });
			const summaryParts = [
				source.lie ? `Kłamstwo: ${source.lie}` : null,
				source.truth ? `Prawda: ${source.truth}` : null,
				source.want ? `Pragnienie: ${source.want}` : null,
			].filter(Boolean);
			colCard.createDiv({
				cls: `ff-qe-definition-text${summaryParts.length > 0 ? '' : ' is-empty'}`,
				text: summaryParts.join('\n') || 'Brak dodatkowych definicji.',
			});
		}
	}

	// =========================================================================
	// 4. Edytor Sekretu, Postaci i Sceny
	// =========================================================================

	private renderSecretEditor(body: HTMLElement, secretId: string): void {
		const state = this.options.state;
		const secret = state.data.secrets.find(s => s.id === secretId);
		if (!secret) {
			body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Nie znaleziono sekretu.' });
			return;
		}

		const hero = body.createDiv('ff-qe-hero');
		const titleRow = hero.createDiv('ff-qe-hero-title-row');
		this.renderHeroEditableTitle(titleRow, {
			value: secret.tytul || secret.id,
			placeholder: 'Tytuł sekretu…',
			onSave: (next) => this.saveField(secret.filePath, 'tytul', next, 'text', true),
		});
		titleRow.createSpan({ cls: 'ff-qe-type-badge', text: secret.id });

		const grid = createPropertyGrid(body);
		renderInlinePropValue(createPropertyRow(grid, { icon: 'fingerprint', label: 'ID' }), {
			value: secret.id,
			readOnly: true,
			mono: true,
			onSave: () => {},
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'layers', label: 'Etap' }), {
			value: secret.etap ?? '',
			placeholder: 'np. 1, Zasada',
			onSave: (next) => this.saveField(secret.filePath, 'Etap', next),
		});
		renderPropSelect(createPropertyRow(grid, { icon: 'circle-dot', label: 'Pewność źródła' }), {
			value: secret.statusZrodla ? ENTRY_CONFIDENCE_LABELS[secret.statusZrodla] : '',
			choices: ENTRY_CONFIDENCE_ORDER.map(k => ({
				value: ENTRY_CONFIDENCE_LABELS[k],
				label: ENTRY_CONFIDENCE_LABELS[k],
				dotColor: CONFIDENCE_COLORS[k],
			})),
			allowEmpty: true,
			emptyLabel: 'Ustaw pewność…',
			onChange: (next) => this.saveField(secret.filePath, 'StatusZrodla', next),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'target', label: 'Cel odsłony' }), {
			value: secret.revealTarget ?? '',
			placeholder: 'Nazwa beatu…',
			onSave: (next) => this.saveField(secret.filePath, 'reveal_target', next),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'users', label: 'Kto wie' }), {
			value: secret.ktoWie.join(', '),
			placeholder: 'Dodaj postacie…',
			onSave: (next) => this.saveField(secret.filePath, 'known_by', next),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'bookmark', label: 'Beaty (ref)' }), {
			value: secret.beatRef ?? '',
			placeholder: 'Nazwy beatów…',
			onSave: (next) => this.saveField(secret.filePath, 'Beat', next),
		});
		renderPropSelect(createPropertyRow(grid, { icon: 'shuffle', label: 'Twist' }), {
			value: secret.twist ? 'tak' : 'nie',
			choices: [{ value: 'tak', label: 'Tak' }, { value: 'nie', label: 'Nie' }],
			onChange: (next) => this.saveField(secret.filePath, 'twist', next),
		});
		renderPropSelect(createPropertyRow(grid, { icon: 'sprout', label: 'Zasiew wymagany' }), {
			value: secret.zasiewWymagany ? 'tak' : 'nie',
			choices: [{ value: 'tak', label: 'Tak' }, { value: 'nie', label: 'Nie' }],
			onChange: (next) => this.saveField(secret.filePath, 'seed_required', next),
		});

		const narSec = createModalSection(body, 'TREŚĆ SEKRETU');
		const narGrid = narSec.sectionEl.createDiv('ff-qe-narrative-grid');
		const textFields: Array<[string, string, string | undefined]> = [
			['PytanieCzytelnika', 'Pytanie czytelnika', secret.pytanieCzytelnika],
			['prawda', 'Prawda / fakt', secret.prawda],
			['Jak', 'Jak (zdarzenie / zderzenie)', secret.jak],
			['WymiarIUwagi', 'Wymiar i uwagi', secret.wymiarIUwagi],
		];
		for (const [fmKey, label, val] of textFields) {
			const card = narGrid.createDiv('ff-qe-narrative-card');
			card.createDiv({ cls: 'ff-qe-narrative-label', text: label });
			renderNarrativeTextarea(card, {
				value: val,
				placeholder: `Uzupełnij: ${label.toLowerCase()}…`,
				rows: 2,
				onSave: (next) => this.saveField(secret.filePath, fmKey, next, 'textarea'),
			});
		}

		// Oś zdarzeń sekretu
		const evSec = createModalSection(body, 'ZDARZENIA NA OSI BEATÓW');
		if (secret.beatRef && this.options.callbacks.onLinkSecretBeats) {
			const linkBtn = evSec.actionsEl.createEl('button', {
				cls: 'ff-modal-sec-btn',
				text: 'Powiąż z beatami…',
				attr: { type: 'button' },
			});
			linkBtn.addEventListener('click', () => this.options.callbacks.onLinkSecretBeats?.(secret.id));
		}
		const evList = evSec.sectionEl.createDiv('ff-pg-drawer-event-timeline');
		const referencedPaths = resolveSecretReferencedBeatPaths(secret, state.data.beats);
		let rendered = 0;
		for (const beat of state.data.beats) {
			const kinds: SecretEventKind[] = [];
			if (beat.sekretZasiew.includes(secret.id)) kinds.push('zasiew');
			if (beat.sekretCzesciowo.includes(secret.id)) kinds.push('czesciowo');
			if (beat.sekretPelne.includes(secret.id)) kinds.push('pelne');
			if (beat.sekretPodwazenie.includes(secret.id)) kinds.push('podwazenie');
			for (const k of kinds) {
				const item = evList.createDiv('ff-pg-drawer-event-item');
				renderSecretChip(item, { kind: k });
				item.createSpan({ cls: 'ff-pg-event-beat-text', text: `Beat ${beat.order} — ${beat.name}: ${k}` });
				rendered++;
			}
			if (kinds.length === 0 && referencedPaths.has(beat.filePath)) {
				const item = evList.createDiv('ff-pg-drawer-event-item');
				item.createSpan({ cls: 'ff-pg-secret-ref-dot', text: 'ref' });
				item.createSpan({ cls: 'ff-pg-event-beat-text', text: `Beat ${beat.order} — ${beat.name} (referencja)` });
				rendered++;
			}
		}
		if (rendered === 0) {
			evList.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Brak przypisanych beatów.' });
		}
	}

	private renderCharacterEditor(body: HTMLElement, characterFilePath: string): void {
		const state = this.options.state;
		const ch = state.data.characters.find(c => c.filePath === characterFilePath);
		if (!ch) {
			body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Nie znaleziono postaci.' });
			return;
		}

		const hero = body.createDiv('ff-qe-hero');
		const titleRow = hero.createDiv('ff-qe-hero-title-row');
		this.renderHeroEditableTitle(titleRow, {
			value: ch.name,
			placeholder: 'Imię / nazwa postaci…',
			onSave: (next) => this.saveField(ch.filePath, 'name', next, 'text', true),
		});

		const grid = createPropertyGrid(body);
		renderPropSelect(createPropertyRow(grid, { icon: 'circle-dot', label: 'Pewność źródła' }), {
			value: ch.statusZrodla ? ENTRY_CONFIDENCE_LABELS[ch.statusZrodla] : '',
			choices: ENTRY_CONFIDENCE_ORDER.map(k => ({
				value: ENTRY_CONFIDENCE_LABELS[k],
				label: ENTRY_CONFIDENCE_LABELS[k],
				dotColor: CONFIDENCE_COLORS[k],
			})),
			allowEmpty: true,
			emptyLabel: 'Ustaw pewność…',
			onChange: (next) => this.saveField(ch.filePath, 'StatusZrodla', next),
		});

		const factsSec = createModalSection(body, 'FAKTY I PYTANIA [?]');
		const narGrid = factsSec.sectionEl.createDiv('ff-qe-narrative-grid');
		const factCard = narGrid.createDiv('ff-qe-narrative-card');
		factCard.createDiv({ cls: 'ff-qe-narrative-label', text: 'Pewne fakty' });
		renderNarrativeTextarea(factCard, {
			value: ch.pewneFakty,
			placeholder: 'Ustalenia o postaci…',
			rows: 3,
			onSave: (next) => this.saveField(ch.filePath, 'PewneFakty', next, 'textarea'),
		});

		const qCard = narGrid.createDiv('ff-qe-narrative-card');
		qCard.createDiv({ cls: 'ff-qe-narrative-label', text: 'Do wymyślenia [?]' });
		renderNarrativeTextarea(qCard, {
			value: ch.doWymyslenia,
			placeholder: 'Otwarte pytania o postać…',
			rows: 3,
			onSave: (next) => this.saveField(ch.filePath, 'DoWymyslenia', next, 'textarea'),
		});

		// Role w łukach
		const roleKeys = new Map<string, string>(Object.entries(ch.roleWLukach));
		for (const arc of state.data.arcs) {
			const hasRole = Array.from(roleKeys.keys()).some(k => k.toLowerCase().includes(arc.id.toLowerCase()));
			if (!hasRole) {
				roleKeys.set(`RolaWLuku${arc.id.charAt(0).toUpperCase()}${arc.id.slice(1)}`, '');
			}
		}
		if (roleKeys.size > 0) {
			const rolesSec = createModalSection(body, 'ROLE W ŁUKACH', { counter: roleKeys.size });
			const rolesGrid = rolesSec.sectionEl.createDiv('ff-qe-narrative-grid');
			for (const [roleKey, roleText] of roleKeys) {
				const card = rolesGrid.createDiv('ff-qe-narrative-card');
				card.createDiv({ cls: 'ff-qe-narrative-label', text: roleKey });
				renderNarrativeTextarea(card, {
					value: roleText,
					placeholder: 'Opisz rolę postaci w tym łuku…',
					rows: 2,
					onSave: (next) => this.saveField(ch.filePath, roleKey, next, 'textarea'),
				});
			}
		}
	}

	private renderSceneEditor(body: HTMLElement, sceneFilePath: string): void {
		const state = this.options.state;
		const scene = state.data.scenes.find(s => s.filePath === sceneFilePath);
		if (!scene) {
			body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Nie znaleziono sceny.' });
			return;
		}

		const hero = body.createDiv('ff-qe-hero');
		const titleRow = hero.createDiv('ff-qe-hero-title-row');
		this.renderHeroEditableTitle(titleRow, {
			value: scene.title,
			placeholder: 'Tytuł sceny…',
			onSave: (next) => this.saveField(scene.filePath, 'title', next, 'text', true),
		});

		const grid = createPropertyGrid(body);
		renderInlinePropValue(createPropertyRow(grid, { icon: 'layers', label: 'Akt' }), {
			value: scene.act ?? 1,
			type: 'number',
			onSave: (next) => this.saveField(scene.filePath, 'Act', next, 'number'),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'hash', label: 'Sekwencja' }), {
			value: scene.sequence ?? 1,
			type: 'number',
			onSave: (next) => this.saveField(scene.filePath, 'Order', next, 'number'),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'milestone', label: 'Beat' }), {
			value: scene.beat ?? '',
			placeholder: 'Przypisz beat…',
			onSave: (next) => this.saveField(scene.filePath, 'Beat', next),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'user', label: 'POV' }), {
			value: scene.pov ?? '',
			placeholder: 'Przypisz POV…',
			onSave: (next) => this.saveField(scene.filePath, 'POV', next),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'git-branch', label: 'Wątki (Subplot)' }), {
			value: scene.subplots?.join(', ') ?? '',
			placeholder: 'Dodaj wątki…',
			onSave: (next) => this.saveField(scene.filePath, 'Subplot', next),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'circle-dot', label: 'Status' }), {
			value: scene.status ?? 'idea',
			onSave: (next) => this.saveField(scene.filePath, 'Status', next),
		});

		if (scene.synopsis) {
			const synSec = createModalSection(body, 'STRESZCZENIE SCENY');
			renderNarrativeTextarea(synSec.sectionEl, {
				value: scene.synopsis,
				placeholder: 'Streszczenie sceny…',
				rows: 3,
				onSave: (next) => this.saveField(scene.filePath, 'synopsis', next, 'textarea'),
			});
		}
	}

	// =========================================================================
	// Pomocniczy edytowalny tytuł Hero (wzorowany na Image 1)
	// =========================================================================

	private renderHeroEditableTitle(
		container: HTMLElement,
		opts: {
			value: string;
			placeholder: string;
			readOnly?: boolean;
			onSave: (nextValue: string) => Promise<void>;
		},
	): void {
		if (opts.readOnly) {
			container.createEl('h2', { cls: 'ff-qe-hero-title', text: opts.value });
			return;
		}
		const input = container.createEl('input', {
			cls: 'ff-qe-hero-title-input',
			attr: {
				type: 'text',
				placeholder: opts.placeholder,
				'aria-label': opts.placeholder,
			},
		});
		input.value = opts.value;
		let lastSaved = opts.value;

		const commit = async (): Promise<void> => {
			const next = input.value.trim();
			if (!next) {
				input.value = lastSaved;
				return;
			}
			if (next === lastSaved) return;
			await opts.onSave(next);
			lastSaved = next;
		};

		input.addEventListener('blur', () => { void commit(); });
		input.addEventListener('keydown', (e) => {
			e.stopPropagation();
			if (e.key === 'Enter') {
				e.preventDefault();
				input.blur();
			} else if (e.key === 'Escape') {
				input.value = lastSaved;
				input.blur();
			}
		});
	}
}
