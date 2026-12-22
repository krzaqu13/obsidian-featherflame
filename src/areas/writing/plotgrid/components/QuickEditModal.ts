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
	type ModalHeaderButton,
	type ModalSegmentItem,
	type ModalShellRefs,
} from '../../../../ui/modalShell';
import {
	createPropertyGrid,
	createPropertyRow,
	renderInlinePropValue,
} from '../../../../ui/propertyGrid';
import { renderPropSelect, renderStyledSelect } from '../../../../ui/select';
import { renderNarrativeTextarea } from '../../../../ui/textarea';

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
	approved: '#10b981',
	partial: '#f59e0b',
	proposed: '#6366f1',
	open: '#6b7280',
};

const STATUS_CHOICES = [
	{ value: 'approved', label: 'Approved', dotColor: '#10b981' },
	{ value: 'proposed', label: 'Proposed', dotColor: '#f59e0b' },
	{ value: 'open', label: 'Open', dotColor: '#6b7280' },
];

const BEAT_STATUS_CHOICES = [
	{ value: 'Approved', label: 'Approved', dotColor: '#10b981' },
	{ value: 'Partial', label: 'Partial', dotColor: '#f59e0b' },
	{ value: 'Proposed', label: 'Proposed', dotColor: '#6366f1' },
	{ value: 'Open', label: 'Open', dotColor: '#6b7280' },
];

/**
 * Popup detail editor for column, row (beat), cell, secret, character, and scene.
 * Styled with a two-column property grid, description section,
 * confidence-level entry list, and file path footer.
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
					label: 'Previous item (Alt+←)',
					onClick: () => this.navigateSibling(-1),
				},
				{
					icon: 'chevron-right',
					label: 'Next item (Alt+→)',
					onClick: () => this.navigateSibling(1),
				},
			);
		}
		if (meta.filePath) {
			headerActions.push({
				icon: 'external-link',
				label: 'Open note in editor',
				onClick: () => {
					this.options.callbacks.onOpenFile(meta.filePath!);
					this.close();
				},
			});
		}
		headerActions.push({
			icon: 'more-horizontal',
			label: 'More actions',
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
			footerStatus: 'Auto-save',
		});

		const { bodyEl, footerActionsEl } = this.shell;
		if (!sel) {
			bodyEl.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Select an item to start editing.' });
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
					text: '+ Subcolumn',
					attr: { type: 'button' },
				});
				addSubBtn.addEventListener('click', () => this.options.onAddSubcolumn?.(col));
			}
		}

		if (filePath) {
			const openBtn = footerActionsEl.createEl('button', {
				cls: 'ff-modal-btn',
				text: 'Open file',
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
				text: 'Show in grid',
				attr: { type: 'button' },
			});
			gridBtn.addEventListener('click', () => {
				this.options.callbacks.onShowInPlotGrid?.(undefined, sel.beatFilePath);
				this.close();
			});
		}

		const doneBtn = footerActionsEl.createEl('button', {
			cls: 'ff-modal-btn mod-cta',
			text: 'Done',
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
					label: 'Cell',
					icon: 'grid-3x3',
					active: true,
					onClick: () => {},
				},
				{
					id: 'column',
					label: 'Column',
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
					label: 'Whole column',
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
			return { icon: 'layout-grid', contextLabel: 'PlotGrid details' };
		}
		const state = this.options.state;
		switch (sel.kind) {
			case 'column': {
				const col = state.findGridCol(sel.colId);
				const subLabel = sel.sub === undefined
					? col?.source.id
					: sel.sub === null
						? '(no subcolumn)'
						: (col ? (subcolumnLabelFor(col.source, sel.sub) ?? sel.sub) : sel.sub);
				return {
					icon: 'columns',
					accentColor: col?.color,
					contextLabel: `${col?.type ?? 'Column'} · ${col?.source.name ?? sel.colId}`,
					subLabel,
					filePath: col?.source.filePath,
				};
			}
			case 'beat': {
				const beat = state.data.beats.find(b => b.filePath === sel.beatFilePath);
				return {
					icon: 'file-text',
					contextLabel: beat ? `Beat · Act ${beat.act}` : 'Beat',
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
					contextLabel: col ? `${col.source.name}${sub ? ` · ${sub}` : ''}` : 'Cell',
					subLabel: beat ? `Beat #${beat.order} · ${beat.name}` : undefined,
					filePath: beat?.filePath,
				};
			}
			case 'secret': {
				const secret = state.data.secrets.find(s => s.id === sel.secretId);
				return {
					icon: 'key',
					contextLabel: 'Secret',
					subLabel: secret?.id ?? sel.secretId,
					filePath: secret?.filePath,
				};
			}
			case 'character': {
				const ch = state.data.characters.find(c => c.filePath === sel.characterFilePath);
				return {
					icon: 'user',
					contextLabel: 'Cast · Character',
					subLabel: ch?.sourceConfidence ? ENTRY_CONFIDENCE_LABELS[ch.sourceConfidence] : undefined,
					filePath: ch?.filePath,
				};
			}
			case 'scene': {
				const sc = state.data.scenes.find(s => s.filePath === sel.sceneFilePath);
				return {
					icon: 'clapperboard',
					contextLabel: sc ? `Scene · Act ${sc.act ?? 1}` : 'Scene',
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
				.setTitle('Open file in editor')
				.setIcon('external-link')
				.onClick(() => {
					this.options.callbacks.onOpenFile(meta.filePath!);
					this.close();
				}));
		}
		if (sel.kind === 'beat' && this.options.callbacks.onMapFields) {
			menu.addItem(item => item
				.setTitle('Map book fields…')
				.setIcon('waypoints')
				.onClick(() => this.options.callbacks.onMapFields?.()));
		}
		if (sel.kind === 'secret' && this.options.callbacks.onLinkSecretBeats) {
			menu.addItem(item => item
				.setTitle('Link to beats…')
				.setIcon('link')
				.onClick(() => this.options.callbacks.onLinkSecretBeats?.(sel.secretId)));
		}
		menu.showAtMouseEvent(event);
	}

	// =========================================================================
	// Shared save helper with footer status indicator
	// =========================================================================

	private async saveField(
		filePath: string,
		key: string,
		rawValue: string,
		type: EditableFieldType = 'text',
		rerenderAfter = false,
	): Promise<void> {
		if (!this.options.callbacks.onSaveField) return;
		this.shell?.setFooterStatus('Saving…');
		try {
			await this.options.callbacks.onSaveField(filePath, key, rawValue, type);
			this.shell?.setFooterStatus('✓ Saved');
			if (rerenderAfter) this.render();
		} catch (err) {
			this.shell?.setFooterStatus('Save error');
			new Notice(`Failed to save field “${key}”.`);
			console.error('FeatherFlame QuickEditModal saveField error:', err);
		}
	}

	private buildEntryCallbacks(): EntryEditCallbacks {
		const cb = this.options.callbacks;
		return {
			onAddEntry: cb.onAddEntry
				? async (fp, k, val) => {
					this.shell?.setFooterStatus('Adding entry…');
					await cb.onAddEntry!(fp, k, val);
					this.shell?.setFooterStatus('✓ Entry added');
					this.render();
				}
				: undefined,
			onEditEntry: cb.onEditEntry
				? async (fp, k, idx, val) => {
					this.shell?.setFooterStatus('Saving…');
					await cb.onEditEntry!(fp, k, idx, val);
					this.shell?.setFooterStatus('✓ Saved');
				}
				: undefined,
			onDeleteEntry: cb.onDeleteEntry
				? async (fp, k, idx) => {
					this.shell?.setFooterStatus('Deleting…');
					await cb.onDeleteEntry!(fp, k, idx);
					this.shell?.setFooterStatus('✓ Entry deleted');
					this.render();
				}
				: undefined,
			onSetStatus: cb.onSetEntryStatus
				? async (fp, k, idx, st) => {
					this.shell?.setFooterStatus('Saving status…');
					await cb.onSetEntryStatus!(fp, k, idx, st);
					this.shell?.setFooterStatus('✓ Status saved');
				}
				: undefined,
		};
	}

	// =========================================================================
	// 1. Column / Subcolumn Editor (double-click on column)
	// =========================================================================

	private renderColumnEditor(body: HTMLElement, colId: string, sub?: string | null): void {
		const state = this.options.state;
		const col = state.findGridCol(colId);
		if (!col) {
			body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Column not found.' });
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
			attr: { type: 'color', title: 'Change column color' },
		});
		colorSwatch.value = /^#[0-9a-fA-F]{6}$/.test(col.color) ? col.color : '#6366f1';
		colorSwatch.disabled = !source.filePath;
		colorSwatch.addEventListener('change', () => {
			void this.saveField(source.filePath, 'color', colorSwatch.value, 'text', true);
		});

		this.renderHeroEditableTitle(titleRow, {
			value: source.name,
			placeholder: 'Column name…',
			readOnly: !source.filePath,
			onSave: (next) => this.saveField(source.filePath, 'name', next, 'text', true),
		});

		titleRow.createSpan({ cls: 'ff-qe-type-badge', text: col.type });

		const filledBeats = state.data.beats.filter(b =>
			subsToCheck.some(s => cellValue(b, col.source.id, s, colType).length > 0),
		).length;
		const totalBeats = state.data.beats.length;
		const pct = totalBeats > 0 ? Math.round((filledBeats / totalBeats) * 100) : 0;
		const progressRow = hero.createDiv('ff-qe-progress-row');
		progressRow.createSpan({ cls: 'ff-qe-progress-label', text: `Beat coverage: ${filledBeats}/${totalBeats} (${pct}%)` });
		const track = progressRow.createDiv('ff-qe-progress-track');
		const fill = track.createDiv('ff-qe-progress-fill');
		fill.style.width = `${pct}%`;
		fill.style.background = col.color;

		// 2-column property grid
		const grid = createPropertyGrid(body);

		renderInlinePropValue(
			createPropertyRow(grid, { icon: 'fingerprint', label: 'ID' }),
			{ value: source.id, readOnly: true, mono: true, onSave: () => {} },
		);

		if (col.type === 'Arc' || col.type === 'Subplot') {
			renderPropSelect(
				createPropertyRow(grid, { icon: 'circle-dot', label: 'Status' }),
				{
					value: source.status ?? 'open',
					choices: STATUS_CHOICES,
					onChange: (next) => this.saveField(source.filePath, 'status', next),
				},
			);
		}

		renderInlinePropValue(
			createPropertyRow(grid, { icon: 'list-ordered', label: 'Order' }),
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
				createPropertyRow(grid, { icon: 'user', label: 'Owner' }),
				{
					value: source.owner ?? '',
					choices: ownerChoices,
					allowEmpty: true,
					emptyLabel: '+ Assign character',
					onChange: (next) => this.saveField(source.filePath, 'owner', next),
				},
			);
		}

		const allSubs = columnSubcolumns(col.source);
		if (allSubs.length > 0) {
			renderPropSelect(
				createPropertyRow(grid, { icon: 'star', label: 'Default subcolumn' }),
				{
					value: defaultSubcolumnSlugFor(col.source) ?? '',
					choices: allSubs.map(s => ({ value: s.slug, label: s.label })),
					allowEmpty: true,
					emptyLabel: 'No default',
					onChange: (next) => this.saveField(source.filePath, 'default_subcolumn', next),
				},
			);
		}

		// Subcolumns row as pills + "+ Add" button
		const subsSlot = createPropertyRow(grid, { icon: 'columns', label: 'Subcolumns' });
		const subsPills = subsSlot.createDiv('ff-qe-tag-list');
		for (const s of allSubs) {
			const chip = subsPills.createEl('button', {
				cls: `ff-qe-tag-pill${sub === s.slug ? ' is-active' : ''}`,
				text: s.label,
				attr: { type: 'button', title: 'Click to filter or edit subcolumn' },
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
				text: '+ Add',
				attr: { type: 'button' },
			});
			addSubPill.addEventListener('click', () => this.options.onAddSubcolumn?.(col));
		}

		// When viewing a specific arc subcolumn, show its definition
		if (col.type === 'Arc' && sub) {
			const subLabel = subcolumnLabelFor(col.source, sub) ?? sub;
			const defText = source.definitions?.[subLabel] ?? source.definitions?.[sub] ?? '';
			const defMeta = source.definitionMeta?.[subLabel] ?? source.definitionMeta?.[sub];
			const defSec = createModalSection(body, `SUBCOLUMN DEFINITION · ${subLabel.toUpperCase()}`);
			if (this.options.onEditArcDefinition) {
				const editDefBtn = defSec.actionsEl.createEl('button', {
					cls: 'ff-modal-sec-btn',
					text: 'Edit definition…',
					attr: { type: 'button' },
				});
				editDefBtn.addEventListener('click', () => this.options.onEditArcDefinition?.(col.source.id, subLabel));
			}
			const card = defSec.sectionEl.createDiv('ff-qe-definition-card');
			if (defMeta?.status) {
				card.createSpan({ cls: 'ff-qe-mini-badge', text: defMeta.status });
			}
			card.createDiv({
				cls: `ff-qe-definition-text${defText ? '' : ' is-empty'}`,
				text: defText || 'No definition description for this subcolumn.',
			});
			if (defMeta?.notes) {
				card.createDiv({ cls: 'ff-qe-definition-note', text: `Notes: ${defMeta.notes}` });
			}
		}

		// Section: Description / Column foundations
		if (col.type === 'Subplot') {
			const descSec = createModalSection(body, 'SUBPLOT DESCRIPTION');
			renderNarrativeTextarea(descSec.sectionEl, {
				value: source.description,
				placeholder: 'Add subplot description…',
				rows: 3,
				readOnly: !source.filePath,
				onSave: (next) => this.saveField(source.filePath, 'description', next, 'textarea'),
			});
		} else if (col.type === 'Arc') {
			const arcSec = createModalSection(body, 'ARC FOUNDATIONS');
			const arcGrid = arcSec.sectionEl.createDiv('ff-qe-narrative-grid');
			const foundationFields: Array<[string, string, string]> = [
				['lie', 'Lie', 'What false belief does the character hold at the start?'],
				['truth', 'Truth', 'What truth must they discover?'],
				['want', 'Want', 'External goal…'],
				['need', 'Need', 'Internal psychological need…'],
				['ghost', 'Ghost', 'Past wound or formative event…'],
				['flaws', 'Flaws', 'Character flaws…'],
				['handicaps', 'Handicaps', 'External obstacles / handicaps…'],
				['limitations', 'Limitations', 'Boundaries the character cannot cross…'],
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

		// Unassigned entries banner
		const unassignedCount = state.data.beats.reduce(
			(acc, b) => acc + cellValue(b, col.source.id, null, colType).length,
			0,
		);
		if (col.hasSubcolumns && unassignedCount > 0 && this.options.callbacks.onMoveUnassignedEntries) {
			const banner = body.createDiv('ff-qe-alert-banner');
			banner.createSpan({
				text: `${unassignedCount} ${unassignedCount === 1 ? 'entry in this column has' : 'entries in this column have'} no subcolumn assigned yet.`,
			});
			const moveBtn = banner.createEl('button', {
				cls: 'ff-modal-btn mod-cta',
				text: 'Move to subcolumn…',
				attr: { type: 'button' },
			});
			moveBtn.addEventListener('click', () => this.options.callbacks.onMoveUnassignedEntries?.(col.source.id));
		}

		// Section: ENTRIES IN SCOPE + quick add to any beat + filter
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
						label: s ? (subcolumnLabelFor(col.source, s) ?? s) : (col.hasSubcolumns ? '(no subcolumn)' : undefined),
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
			? (col.hasSubcolumns ? '(no subcolumn)' : source.name)
			: sub !== undefined
				? (subcolumnLabelFor(col.source, sub) ?? sub)
				: 'whole column';

		const entriesSec = createModalSection(body, `ENTRIES IN SCOPE (${subTitleLabel.toUpperCase()})`, {
			counter: totalEntries,
		});

		// Entry filter input
		const searchInput = entriesSec.actionsEl.createEl('input', {
			cls: 'ff-modal-sec-search',
			attr: { type: 'search', placeholder: 'Filter entries…' },
		});
		searchInput.value = this.entrySearchQuery;
		searchInput.addEventListener('input', () => {
			this.entrySearchQuery = searchInput.value;
			this.render();
		});

		// Quick add entry to selected beat
		if (state.data.beats.length > 0 && this.options.callbacks.onAddEntry) {
			this.renderColumnQuickAddBar(entriesSec.sectionEl, col, colType, sub);
		}

		renderEntryGroups(entriesSec.sectionEl, rangeGroups, this.buildEntryCallbacks(), {
			headerEl: entriesSec.actionsEl,
			emptyText: q ? 'No entries match the filter.' : 'No entries in this scope.',
		});

		// Section: VALIDATIONS & SCENES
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

		const beatSelect = renderStyledSelect(bar, {
			value: beats[0]?.filePath ?? '',
			choices: beats.map(b => ({ value: b.filePath, label: `#${b.order} ${b.name}` })),
			cls: 'is-quick-bar',
		});

		let subSlug = sub !== undefined ? sub : defaultSubcolumnSlugFor(col.source);
		const allSubs = columnSubcolumns(col.source);
		if (sub === undefined && allSubs.length > 0) {
			subSlug = subSlug ?? allSubs[0]?.slug ?? null;
			renderStyledSelect(bar, {
				value: subSlug ?? '',
				choices: allSubs.map(s => ({ value: s.slug, label: s.label })),
				cls: 'is-quick-bar is-sub',
				onChange: (next) => {
					subSlug = next || null;
				},
			});
		}

		const input = bar.createEl('input', {
			cls: 'ff-qe-quick-input',
			attr: { type: 'text', placeholder: 'Add new entry to selected beat… (Enter)' },
		});
		const addBtn = bar.createEl('button', {
			cls: 'ff-modal-btn',
			text: 'Add',
			attr: { type: 'button' },
		});

		const submit = async (): Promise<void> => {
			const val = input.value.trim();
			const targetBeat = beatSelect.getValue();
			if (!val || !targetBeat) return;
			const targetKey = cellKey(col.source.id, subSlug ?? null, colType);
			addBtn.disabled = true;
			input.disabled = true;
			try {
				await this.options.callbacks.onAddEntry?.(targetBeat, targetKey, val);
				input.value = '';
				this.shell?.setFooterStatus('✓ Entry added');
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
			i.title.toLowerCase().includes(source.name.toLowerCase()),
		);

		const valSec = createModalSection(body, 'VALIDATIONS', { counter: issues.length || 'OK' });
		const valBox = valSec.sectionEl.createDiv('ff-pg-val-box');
		if (issues.length > 0) {
			for (const iss of issues) {
				valBox.createDiv({ cls: 'ff-pg-val-item is-warn', text: `${iss.title}: ${iss.detail}` });
			}
		} else if (col.type === 'Arc' && !source.truth) {
			valBox.createDiv({ cls: 'ff-pg-val-item is-warn', text: 'Field “truth” is not defined yet.' });
		} else {
			valBox.createDiv({ cls: 'ff-pg-val-item is-ok', text: 'All consistency rules pass.' });
		}

		const relatedScenes = state.data.scenes.filter(s => {
			const subs = s.subplots ?? [];
			return subs.some(sp => sp.toLowerCase() === source.name.toLowerCase() || sp.toLowerCase() === source.id.toLowerCase());
		});
		if (relatedScenes.length > 0) {
			const scSec = createModalSection(body, 'SCENES WITH THIS SUBPLOT', { counter: relatedScenes.length });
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
			body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Beat not found.' });
			return;
		}

		// Hero Title
		const hero = body.createDiv('ff-qe-hero');
		const titleRow = hero.createDiv('ff-qe-hero-title-row');
		this.renderHeroEditableTitle(titleRow, {
			value: beat.name,
			placeholder: 'Beat name…',
			onSave: (next) => this.saveField(beat.filePath, 'title', next, 'text', true),
		});

		const beatConfidence = parseEntryConfidence(beat.status);
		if (beatConfidence) {
			const badge = titleRow.createSpan({
				cls: `ff-pg-status-pill is-${beatConfidence}`,
				text: ENTRY_CONFIDENCE_LABELS[beatConfidence],
			});
			badge.setAttribute('title', 'Confidence derived from entries or beat status');
		}

		// 2-column property grid
		const grid = createPropertyGrid(body);

		const currentStatus = beatConfidence ? ENTRY_CONFIDENCE_LABELS[beatConfidence] : (beat.status ?? 'Proposed');
		renderPropSelect(
			createPropertyRow(grid, { icon: 'circle-dot', label: 'Status' }),
			{
				value: currentStatus,
				choices: BEAT_STATUS_CHOICES,
				onChange: (next) => this.saveField(beat.filePath, 'Status', next, 'text', true),
			},
		);

		renderInlinePropValue(
			createPropertyRow(grid, { icon: 'layers', label: 'Act' }),
			{
				value: beat.act,
				type: 'number',
				onSave: (next) => this.saveField(beat.filePath, 'Act', next, 'number', true),
			},
		);

		renderInlinePropValue(
			createPropertyRow(grid, { icon: 'hash', label: 'Order' }),
			{
				value: beat.order,
				type: 'number',
				onSave: (next) => this.saveField(beat.filePath, 'Order', next, 'number', true),
			},
		);

		renderInlinePropValue(
			createPropertyRow(grid, { icon: 'percent', label: 'Range' }),
			{
				value: beat.range ?? '',
				placeholder: 'Set range…',
				onSave: (next) => this.saveField(beat.filePath, 'Range', next),
			},
		);

		const tensionSlot = createPropertyRow(grid, { icon: 'activity', label: 'Tension (1–10)' });
		renderInlinePropValue(tensionSlot, {
			value: beat.tension ?? '',
			type: 'number',
			placeholder: 'Set (1-10)',
			onSave: (next) => this.saveField(beat.filePath, 'StoryTension', next, 'number', true),
		});

		const pacingSlot = createPropertyRow(grid, { icon: 'gauge', label: 'Pacing (1–10)' });
		renderInlinePropValue(pacingSlot, {
			value: beat.pacing ?? '',
			type: 'number',
			placeholder: 'Set (1-10)',
			onSave: (next) => this.saveField(beat.filePath, 'StoryPacing', next, 'number', true),
		});

		if (beat.tension != null || beat.pacing != null) {
			const barsWrap = createPropertyRow(grid, { icon: 'bar-chart-2', label: 'Dynamics' });
			renderTensionTempoBars(barsWrap, { tension: beat.tension, pacing: beat.pacing });
		}

		renderPropSelect(
			createPropertyRow(grid, { icon: 'user', label: 'POV' }),
			{
				value: beat.pov ?? '',
				choices: state.data.characters.map(c => ({ value: c.name, label: c.name })),
				allowEmpty: true,
				emptyLabel: '+ Assign POV',
				onChange: (next) => this.saveField(beat.filePath, 'POV', next),
			},
		);

		// Zmapowane atrybuty
		for (const attr of Object.values(beat.mappedAttributes ?? {})) {
			renderInlinePropValue(
				createPropertyRow(grid, { icon: 'sliders-horizontal', label: attr.label }),
				{
					value: attr.value,
					placeholder: 'Set…',
					onSave: (next) => this.saveField(beat.filePath, attr.sourceKey, next),
				},
			);
		}

		// Secrets linked to this beat
		const allSecrets: Array<{ id: string; kind: SecretEventKind }> = [
			...beat.secretSeed.map(id => ({ id, kind: 'seed' as SecretEventKind })),
			...beat.secretPartial.map(id => ({ id, kind: 'partial' as SecretEventKind })),
			...beat.secretReveal.map(id => ({ id, kind: 'reveal' as SecretEventKind })),
			...beat.secretUndermine.map(id => ({ id, kind: 'undermine' as SecretEventKind })),
		];
		if (allSecrets.length > 0) {
			const secSlot = createPropertyRow(grid, { icon: 'key', label: 'Secrets' });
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

		// "+ Add attribute" button under property grid
		this.renderAddAttributeControl(body, beat.filePath);

		// Section: BEAT PURPOSE
		const descSec = createModalSection(body, 'BEAT PURPOSE');
		renderNarrativeTextarea(descSec.sectionEl, {
			value: beat.purpose,
			placeholder: 'Add narrative purpose for this beat…',
			rows: 3,
			onSave: (next) => this.saveField(beat.filePath, 'Purpose', next, 'textarea'),
		});

		// Section: ROW ENTRIES (with quick add to selected column!)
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
						label: sub ? (subcolumnLabelFor(col.source, sub) ?? sub) : (col.hasSubcolumns ? '(no subcolumn)' : undefined),
						filePath: beat.filePath,
						key: cellKey(col.source.id, sub, colType),
						values,
						statuses: getEntryStatuses(beat, cellKey(col.source.id, sub, colType)),
					});
				}
			}
			if (items.length > 0) {
				beatGroups.push({
					title: `${col.type.toUpperCase()}: ${(col.source as any).name}`,
					items,
				});
			}
		}

		const entriesSec = createModalSection(body, 'ROW ENTRIES', { counter: totalEntries });
		if (state.data.cols.length > 0 && this.options.callbacks.onAddEntry) {
			this.renderBeatQuickAddBar(entriesSec.sectionEl, beat.filePath);
		}
		renderEntryGroups(entriesSec.sectionEl, beatGroups, this.buildEntryCallbacks(), {
			headerEl: entriesSec.actionsEl,
			emptyText: 'No entries in this row. Select a column above to add the first entry.',
		});

		// Other file fields (if any)
		const extraEntries = Object.entries(beat.extraFields ?? {});
		if (extraEntries.length > 0) {
			const extraSec = createModalSection(body, 'OTHER FILE FIELDS', { counter: extraEntries.length });
			if (this.options.callbacks.onMapFields) {
				const mapBtn = extraSec.actionsEl.createEl('button', {
					cls: 'ff-modal-sec-btn',
					text: 'Map fields…',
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
						placeholder: 'Set…',
						onSave: (next) => this.saveField(beat.filePath, key, next),
					},
				);
			}
		}

		// Scenes and decisions linked to this beat
		const beatScenes = state.data.scenes.filter(s => s.beat && s.beat.toLowerCase() === beat.name.toLowerCase());
		const relatedDecisions = state.data.decisions.filter(decision =>
			decision.relatedBeats?.some(name => name.trim().toLowerCase() === beat.name.toLowerCase()),
		);
		if (beatScenes.length > 0 || relatedDecisions.length > 0) {
			const relSec = createModalSection(body, 'RELATED SCENES & DECISIONS', {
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
				btn.createSpan({ text: `#${dec.id} — ${dec.question}` });
				btn.addEventListener('click', () => this.options.callbacks.onOpenDecision?.(dec.id));
			}
		}
	}

	private renderBeatQuickAddBar(container: HTMLElement, beatFilePath: string): void {
		const cols = this.options.state.data.cols;
		const bar = container.createDiv('ff-qe-quick-add-bar');

		const targets: Array<{ value: string; label: string; group: string; dotColor: string }> = [];
		for (const col of cols) {
			const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
			const subs = visibleColumnSubcolumns(col.source);
			if (subs.length > 0) {
				for (const s of subs) {
					targets.push({
						value: cellKey(col.source.id, s.slug, colType),
						label: `${col.source.name} → ${s.label}`,
						group: col.type,
						dotColor: col.color,
					});
				}
			} else {
				targets.push({
					value: cellKey(col.source.id, null, colType),
					label: col.source.name,
					group: col.type,
					dotColor: col.color,
				});
			}
		}

		const targetSelect = renderStyledSelect(bar, {
			value: targets[0]?.value ?? '',
			choices: targets,
			cls: 'is-quick-bar',
		});

		const input = bar.createEl('input', {
			cls: 'ff-qe-quick-input',
			attr: { type: 'text', placeholder: 'Add new entry in selected column… (Enter)' },
		});
		const addBtn = bar.createEl('button', {
			cls: 'ff-modal-btn',
			text: 'Add',
			attr: { type: 'button' },
		});

		const submit = async (): Promise<void> => {
			const val = input.value.trim();
			const key = targetSelect.getValue();
			if (!val || !key) return;
			addBtn.disabled = true;
			input.disabled = true;
			try {
				await this.options.callbacks.onAddEntry?.(beatFilePath, key, val);
				input.value = '';
				this.shell?.setFooterStatus('✓ Entry added');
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
		addAttrBtn.createSpan({ text: 'Add attribute' });

		if (this.options.callbacks.onMapFields) {
			const mapBtn = btnRow.createEl('button', {
				cls: 'ff-qe-ghost-add-btn',
				attr: { type: 'button' },
			});
			setIcon(mapBtn.createSpan('ff-qe-ghost-add-icon'), 'waypoints');
			mapBtn.createSpan({ text: 'Map fields…' });
			mapBtn.addEventListener('click', () => this.options.callbacks.onMapFields?.());
		}

		const inlineForm = wrap.createDiv('ff-qe-add-attr-form is-hidden');
		const keyInput = inlineForm.createEl('input', {
			cls: 'ff-qe-quick-input',
			attr: { type: 'text', placeholder: 'Field name (e.g. Location)' },
		});
		const valInput = inlineForm.createEl('input', {
			cls: 'ff-qe-quick-input',
			attr: { type: 'text', placeholder: 'Value…' },
		});
		const saveBtn = inlineForm.createEl('button', {
			cls: 'ff-modal-btn mod-cta',
			text: 'Save',
			attr: { type: 'button' },
		});
		const cancelBtn = inlineForm.createEl('button', {
			cls: 'ff-modal-btn',
			text: 'Cancel',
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
				new Notice('Enter an attribute name.');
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
	// 3. Cell Editor (double-click on grid cell)
	// =========================================================================

	private renderCellEditor(
		body: HTMLElement,
		sel: { beatFilePath: string; colId: string; sub: string | null; colType: 'arc' | 'subplot' | 'mechanic' },
	): void {
		const state = this.options.state;
		const beat = state.data.beats.find(b => b.filePath === sel.beatFilePath);
		const col = state.findGridCol(sel.colId);
		if (!beat || !col) {
			body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Cell not found.' });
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
			text: `${col.source.name}${subLabel ? ` · ${subLabel}` : ''}`,
		});
		titleRow.createSpan({ cls: 'ff-qe-type-badge', text: `Beat #${beat.order}: ${beat.name}` });

		// Cell entries section
		const entriesSec = createModalSection(body, 'CELL ENTRIES', {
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
				emptyText: 'No entries in this cell — add below.',
				statuses: getEntryStatuses(beat, canonicalKey),
			},
		);

		// Side-by-side cell context (Beat Purpose + Column Definition)
		const ctxSec = createModalSection(body, 'CELL CONTEXT');
		const ctxGrid = ctxSec.sectionEl.createDiv('ff-qe-narrative-grid');

		const beatCard = ctxGrid.createDiv('ff-qe-narrative-card');
		beatCard.createDiv({ cls: 'ff-qe-narrative-label', text: `BEAT #${beat.order} PURPOSE (${beat.name})` });
		renderNarrativeTextarea(beatCard, {
			value: beat.purpose,
			placeholder: 'Add beat purpose…',
			rows: 3,
			onSave: (next) => this.saveField(beat.filePath, 'Purpose', next, 'textarea'),
		});

		const source = col.source as any;
		const colCard = ctxGrid.createDiv('ff-qe-narrative-card');
		if (col.type === 'Arc' && subLabel) {
			const def = source.definitions?.[subLabel] ?? source.definitions?.[sel.sub ?? ''] ?? '';
			colCard.createDiv({ cls: 'ff-qe-narrative-label', text: `SUBCOLUMN DEFINITION (${subLabel.toUpperCase()})` });
			colCard.createDiv({
				cls: `ff-qe-definition-text${def ? '' : ' is-empty'}`,
				text: def || 'No definition for this subcolumn.',
			});
		} else if (col.type === 'Subplot') {
			colCard.createDiv({ cls: 'ff-qe-narrative-label', text: `SUBPLOT DESCRIPTION (${source.name})` });
			renderNarrativeTextarea(colCard, {
				value: source.description,
				placeholder: 'Add subplot description…',
				rows: 3,
				readOnly: !source.filePath,
				onSave: (next) => this.saveField(source.filePath, 'description', next, 'textarea'),
			});
		} else {
			colCard.createDiv({ cls: 'ff-qe-narrative-label', text: `SUMMARY (${col.type})` });
			const summaryParts = [
				source.lie ? `Lie: ${source.lie}` : null,
				source.truth ? `Truth: ${source.truth}` : null,
				source.want ? `Want: ${source.want}` : null,
			].filter(Boolean);
			colCard.createDiv({
				cls: `ff-qe-definition-text${summaryParts.length > 0 ? '' : ' is-empty'}`,
				text: summaryParts.join('\n') || 'No additional definitions.',
			});
		}
	}

	// =========================================================================
	// 4. Secret, Character & Scene Editors
	// =========================================================================

	private renderSecretEditor(body: HTMLElement, secretId: string): void {
		const state = this.options.state;
		const secret = state.data.secrets.find(s => s.id === secretId);
		if (!secret) {
			body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Secret not found.' });
			return;
		}

		const hero = body.createDiv('ff-qe-hero');
		const titleRow = hero.createDiv('ff-qe-hero-title-row');
		this.renderHeroEditableTitle(titleRow, {
			value: secret.title || secret.id,
			placeholder: 'Secret title…',
			onSave: (next) => this.saveField(secret.filePath, 'title', next, 'text', true),
		});
		titleRow.createSpan({ cls: 'ff-qe-type-badge', text: secret.id });

		const grid = createPropertyGrid(body);
		renderInlinePropValue(createPropertyRow(grid, { icon: 'fingerprint', label: 'ID' }), {
			value: secret.id,
			readOnly: true,
			mono: true,
			onSave: () => {},
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'layers', label: 'Stage' }), {
			value: secret.stage ?? '',
			placeholder: 'e.g. 1, Rule',
			onSave: (next) => this.saveField(secret.filePath, 'stage', next),
		});
		renderPropSelect(createPropertyRow(grid, { icon: 'circle-dot', label: 'Source confidence' }), {
			value: secret.sourceConfidence ? ENTRY_CONFIDENCE_LABELS[secret.sourceConfidence] : '',
			choices: ENTRY_CONFIDENCE_ORDER.map(k => ({
				value: ENTRY_CONFIDENCE_LABELS[k],
				label: ENTRY_CONFIDENCE_LABELS[k],
				dotColor: CONFIDENCE_COLORS[k],
			})),
			allowEmpty: true,
			emptyLabel: 'Set confidence…',
			onChange: (next) => this.saveField(secret.filePath, 'source_confidence', next),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'target', label: 'Reveal target' }), {
			value: secret.revealTarget ?? '',
			placeholder: 'Beat name…',
			onSave: (next) => this.saveField(secret.filePath, 'reveal_target', next),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'users', label: 'Known by' }), {
			value: secret.knownBy.join(', '),
			placeholder: 'Add characters…',
			onSave: (next) => this.saveField(secret.filePath, 'known_by', next),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'bookmark', label: 'Beats (ref)' }), {
			value: secret.beatRef ?? '',
			placeholder: 'Beat names…',
			onSave: (next) => this.saveField(secret.filePath, 'beats', next),
		});
		renderPropSelect(createPropertyRow(grid, { icon: 'shuffle', label: 'Twist' }), {
			value: secret.twist ? 'true' : 'false',
			choices: [{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }],
			onChange: (next) => this.saveField(secret.filePath, 'twist', next),
		});
		renderPropSelect(createPropertyRow(grid, { icon: 'sprout', label: 'Seed required' }), {
			value: secret.seedRequired ? 'true' : 'false',
			choices: [{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }],
			onChange: (next) => this.saveField(secret.filePath, 'seed_required', next),
		});

		const narSec = createModalSection(body, 'SECRET DETAILS');
		const narGrid = narSec.sectionEl.createDiv('ff-qe-narrative-grid');
		const textFields: Array<[string, string, string | undefined]> = [
			['reader_question', 'Reader question', secret.readerQuestion],
			['truth', 'Truth / fact', secret.truth],
			['how', 'How (event / collision)', secret.how],
			['dimension_notes', 'Dimension & notes', secret.dimensionNotes],
		];
		for (const [fmKey, label, val] of textFields) {
			const card = narGrid.createDiv('ff-qe-narrative-card');
			card.createDiv({ cls: 'ff-qe-narrative-label', text: label });
			renderNarrativeTextarea(card, {
				value: val,
				placeholder: `Fill in ${label.toLowerCase()}…`,
				rows: 2,
				onSave: (next) => this.saveField(secret.filePath, fmKey, next, 'textarea'),
			});
		}

		// Secret event timeline
		const evSec = createModalSection(body, 'EVENTS ON BEAT AXIS');
		if (secret.beatRef && this.options.callbacks.onLinkSecretBeats) {
			const linkBtn = evSec.actionsEl.createEl('button', {
				cls: 'ff-modal-sec-btn',
				text: 'Link to beats…',
				attr: { type: 'button' },
			});
			linkBtn.addEventListener('click', () => this.options.callbacks.onLinkSecretBeats?.(secret.id));
		}
		const evList = evSec.sectionEl.createDiv('ff-pg-drawer-event-timeline');
		const referencedPaths = resolveSecretReferencedBeatPaths(secret, state.data.beats);
		let rendered = 0;
		for (const beat of state.data.beats) {
			const kinds: SecretEventKind[] = [];
			if (beat.secretSeed.includes(secret.id)) kinds.push('seed');
			if (beat.secretPartial.includes(secret.id)) kinds.push('partial');
			if (beat.secretReveal.includes(secret.id)) kinds.push('reveal');
			if (beat.secretUndermine.includes(secret.id)) kinds.push('undermine');
			for (const k of kinds) {
				const item = evList.createDiv('ff-pg-drawer-event-item');
				renderSecretChip(item, { kind: k });
				item.createSpan({ cls: 'ff-pg-event-beat-text', text: `Beat ${beat.order} — ${beat.name}: ${k}` });
				rendered++;
			}
			if (kinds.length === 0 && referencedPaths.has(beat.filePath)) {
				const item = evList.createDiv('ff-pg-drawer-event-item');
				item.createSpan({ cls: 'ff-pg-secret-ref-dot', text: 'ref' });
				item.createSpan({ cls: 'ff-pg-event-beat-text', text: `Beat ${beat.order} — ${beat.name} (reference)` });
				rendered++;
			}
		}
		if (rendered === 0) {
			evList.createDiv({ cls: 'ff-pg-drawer-empty', text: 'No beats assigned.' });
		}
	}

	private renderCharacterEditor(body: HTMLElement, characterFilePath: string): void {
		const state = this.options.state;
		const ch = state.data.characters.find(c => c.filePath === characterFilePath);
		if (!ch) {
			body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Character not found.' });
			return;
		}

		const hero = body.createDiv('ff-qe-hero');
		const titleRow = hero.createDiv('ff-qe-hero-title-row');
		this.renderHeroEditableTitle(titleRow, {
			value: ch.name,
			placeholder: 'Character name…',
			onSave: (next) => this.saveField(ch.filePath, 'name', next, 'text', true),
		});

		const grid = createPropertyGrid(body);
		renderPropSelect(createPropertyRow(grid, { icon: 'circle-dot', label: 'Source confidence' }), {
			value: ch.sourceConfidence ? ENTRY_CONFIDENCE_LABELS[ch.sourceConfidence] : '',
			choices: ENTRY_CONFIDENCE_ORDER.map(k => ({
				value: ENTRY_CONFIDENCE_LABELS[k],
				label: ENTRY_CONFIDENCE_LABELS[k],
				dotColor: CONFIDENCE_COLORS[k],
			})),
			allowEmpty: true,
			emptyLabel: 'Set confidence…',
			onChange: (next) => this.saveField(ch.filePath, 'source_confidence', next),
		});

		const factsSec = createModalSection(body, 'FACTS & OPEN QUESTIONS');
		const narGrid = factsSec.sectionEl.createDiv('ff-qe-narrative-grid');
		const factCard = narGrid.createDiv('ff-qe-narrative-card');
		factCard.createDiv({ cls: 'ff-qe-narrative-label', text: 'Approved facts' });
		renderNarrativeTextarea(factCard, {
			value: ch.approvedFacts,
			placeholder: 'Confirmed facts about this character…',
			rows: 3,
			onSave: (next) => this.saveField(ch.filePath, 'approved_facts', next, 'textarea'),
		});

		const qCard = narGrid.createDiv('ff-qe-narrative-card');
		qCard.createDiv({ cls: 'ff-qe-narrative-label', text: 'Open questions' });
		renderNarrativeTextarea(qCard, {
			value: ch.openQuestions,
			placeholder: 'Open questions about this character…',
			rows: 3,
			onSave: (next) => this.saveField(ch.filePath, 'open_questions', next, 'textarea'),
		});

		// Arc roles
		const roleKeys = new Map<string, string>(Object.entries(ch.arcRoles));
		for (const arc of state.data.arcs) {
			const hasRole = Array.from(roleKeys.keys()).some(k => k.toLowerCase().includes(arc.id.toLowerCase()));
			if (!hasRole) {
				roleKeys.set(`arc_role_${arc.id.toLowerCase()}`, '');
			}
		}
		if (roleKeys.size > 0) {
			const rolesSec = createModalSection(body, 'ROLES IN ARCS', { counter: roleKeys.size });
			const rolesGrid = rolesSec.sectionEl.createDiv('ff-qe-narrative-grid');
			for (const [roleKey, roleText] of roleKeys) {
				const card = rolesGrid.createDiv('ff-qe-narrative-card');
				card.createDiv({ cls: 'ff-qe-narrative-label', text: roleKey });
				renderNarrativeTextarea(card, {
					value: roleText,
					placeholder: 'Describe this character’s role in the arc…',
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
			body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Scene not found.' });
			return;
		}

		const hero = body.createDiv('ff-qe-hero');
		const titleRow = hero.createDiv('ff-qe-hero-title-row');
		this.renderHeroEditableTitle(titleRow, {
			value: scene.title,
			placeholder: 'Scene title…',
			onSave: (next) => this.saveField(scene.filePath, 'title', next, 'text', true),
		});

		const grid = createPropertyGrid(body);
		renderInlinePropValue(createPropertyRow(grid, { icon: 'layers', label: 'Act' }), {
			value: scene.act ?? 1,
			type: 'number',
			onSave: (next) => this.saveField(scene.filePath, 'Act', next, 'number'),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'hash', label: 'Sequence' }), {
			value: scene.sequence ?? 1,
			type: 'number',
			onSave: (next) => this.saveField(scene.filePath, 'Order', next, 'number'),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'milestone', label: 'Beat' }), {
			value: scene.beat ?? '',
			placeholder: 'Assign beat…',
			onSave: (next) => this.saveField(scene.filePath, 'Beat', next),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'user', label: 'POV' }), {
			value: scene.pov ?? '',
			placeholder: 'Assign POV…',
			onSave: (next) => this.saveField(scene.filePath, 'POV', next),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'git-branch', label: 'Subplots' }), {
			value: scene.subplots?.join(', ') ?? '',
			placeholder: 'Add subplots…',
			onSave: (next) => this.saveField(scene.filePath, 'Subplot', next),
		});
		renderInlinePropValue(createPropertyRow(grid, { icon: 'circle-dot', label: 'Status' }), {
			value: scene.status ?? 'idea',
			onSave: (next) => this.saveField(scene.filePath, 'Status', next),
		});

		if (scene.synopsis) {
			const synSec = createModalSection(body, 'SCENE SYNOPSIS');
			renderNarrativeTextarea(synSec.sectionEl, {
				value: scene.synopsis,
				placeholder: 'Scene synopsis…',
				rows: 3,
				onSave: (next) => this.saveField(scene.filePath, 'synopsis', next, 'textarea'),
			});
		}
	}

	// =========================================================================
	// Hero editable title helper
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
