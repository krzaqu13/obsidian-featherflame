import { Modal, Notice, setIcon } from 'obsidian';
import type { App } from 'obsidian';
import { plural } from '../../../../i18n';
import type {
	PlotGridColumnType,
	PlotGridFieldMapping,
	PlotGridMappingType,
	PlotGridTextMode,
} from '../../../../models/PlotGridMapping';
import type { SecretEventKind } from '../../../../models/Secret';
import { suggestBeatMappings } from '../../../../services/plotGridMappingLogic';
import { buildModalShell, type ModalHeaderButton, type ModalShellRefs } from '../../../../ui/modalShell';
import { createPropertyGrid, createPropertyRow } from '../../../../ui/propertyGrid';
import { renderStyledSelect, type PropSelectOption } from '../../../../ui/select';

export interface FieldMappingColumnOption {
	id: string;
	label: string;
	kind: PlotGridColumnType;
	subs: string[];
}

export interface FieldMappingSecretOption {
	id: string;
	label: string;
}

export interface FieldMappingModalOptions {
	mappings: PlotGridFieldMapping[];
	/** Unmapped frontmatter keys detected in beat files. */
	detectedFields: string[];
	columns: FieldMappingColumnOption[];
	secrets: FieldMappingSecretOption[];
	onSubmit: (mappings: PlotGridFieldMapping[]) => Promise<void>;
}

const TYPES: Array<{ value: PlotGridMappingType; label: string }> = [
	{ value: 'cell', label: 'Grid cell' },
	{ value: 'attribute', label: 'Beat attribute (Beats table & inspector)' },
	{ value: 'secret', label: 'Secret event' },
	{ value: 'ignore', label: 'Ignore' },
];

const EVENTS: Array<{ value: SecretEventKind; label: string }> = [
	{ value: 'seed', label: 'Seed' },
	{ value: 'partial', label: 'Partial reveal' },
	{ value: 'reveal', label: 'Full reveal' },
	{ value: 'undermine', label: 'Undermine' },
];

const TEXT_MODES: Array<{ value: PlotGridTextMode; label: string }> = [
	{ value: 'lines', label: 'Split lines into separate entries' },
	{ value: 'block', label: 'Keep as one block of text' },
];

/** Editor for mappings saved in the book file as `plotgrid_field_map`. */
export class FieldMappingModal extends Modal {
	private readonly options: FieldMappingModalOptions;
	private draft: PlotGridFieldMapping[];
	private listEl!: HTMLElement;
	private statsEl!: HTMLElement;
	private saveBtn!: HTMLButtonElement;
	private shell!: ModalShellRefs;

	constructor(app: App, options: FieldMappingModalOptions) {
		super(app);
		this.options = options;
		this.draft = options.mappings.map(mapping => ({ ...mapping }));
	}

	onOpen(): void {
		const headerActions: ModalHeaderButton[] = [];
		if (this.options.detectedFields.length > 0) {
			headerActions.push({
				icon: 'wand-2',
				label: 'Suggest mappings automatically',
				onClick: () => this.suggestMappings(),
			});
		}
		headerActions.push({
			icon: 'plus',
			label: 'Add mapping',
			onClick: () => {
				this.draft.push({ source: '', type: 'cell', target: '' });
				this.renderRows();
			},
		});

		this.shell = buildModalShell(this, {
			width: 'min(920px, 95vw)',
			icon: 'waypoints',
			contextLabel: 'Book field mapping',
			managerHeader: {
				eyebrow: 'PLOTGRID · CONFIGURATION',
				title: 'Book field mapping',
			},
			headerActions,
			footerStatus: 'Saved in the book file (plotgrid_field_map)',
			onPrimaryShortcut: () => { void this.save(); },
		});

		const { bodyEl, footerActionsEl } = this.shell;

		bodyEl.createDiv({
			cls: 'ff-modal-hint-box',
			text: 'Files are the source of truth. Pick a field from Beat files and choose whether it goes to a grid cell, a row attribute (Beats/Inspector) or a secret.',
		});

		const toolbar = bodyEl.createDiv('ff-mgr-toolbar');
		this.statsEl = toolbar.createDiv('ff-mgr-stats');

		const toolbarBtns = toolbar.createDiv('ff-mgr-toolbar-actions');
		if (this.options.detectedFields.length > 0) {
			const suggestBtn = toolbarBtns.createEl('button', {
				cls: 'ff-modal-btn',
				text: 'Suggest mappings',
				attr: { type: 'button' },
			});
			suggestBtn.addEventListener('click', () => this.suggestMappings());
		}
		const addBtn = toolbarBtns.createEl('button', {
			cls: 'ff-modal-btn',
			text: '+ Add mapping',
			attr: { type: 'button' },
		});
		addBtn.addEventListener('click', () => {
			this.draft.push({ source: '', type: 'cell', target: '' });
			this.renderRows();
		});

		const datalist = bodyEl.createEl('datalist', { attr: { id: 'ff-pg-map-fields' } });
		for (const name of this.options.detectedFields) {
			datalist.createEl('option', { attr: { value: name } });
		}

		this.listEl = bodyEl.createDiv('ff-mgr-card-list');
		this.renderRows();

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Cancel', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());

		this.saveBtn = footerActionsEl.createEl('button', {
			cls: 'ff-modal-btn mod-cta',
			text: 'Save (Shift+Enter)',
			attr: { type: 'button' },
		});
		this.saveBtn.addEventListener('click', () => { void this.save(); });
	}

	private suggestMappings(): void {
		const suggestions = suggestBeatMappings(
			this.options.detectedFields,
			this.options.columns,
			this.draft,
		);
		if (suggestions.length === 0) {
			new Notice('All detected fields are already mapped.');
			return;
		}
		this.draft.push(...suggestions);
		this.renderRows();
		new Notice(`Suggested ${plural(suggestions.length, 'mapping')}. Check them and select “Save”.`);
	}

	private renderStats(): void {
		this.statsEl.empty();
		const totalPill = this.statsEl.createSpan({ cls: 'ff-mgr-stat-pill' });
		totalPill.createSpan({ cls: 'ff-mgr-stat-label', text: 'Mappings' });
		totalPill.createSpan({ cls: 'ff-mgr-stat-val', text: String(this.draft.length) });

		const detPill = this.statsEl.createSpan({
			cls: `ff-mgr-stat-pill${this.options.detectedFields.length > 0 ? ' is-accent' : ''}`,
		});
		detPill.createSpan({ cls: 'ff-mgr-stat-label', text: 'Detected in beats' });
		detPill.createSpan({ cls: 'ff-mgr-stat-val', text: String(this.options.detectedFields.length) });
	}

	private renderRows(): void {
		this.renderStats();
		this.listEl.empty();
		if (this.draft.length === 0) {
			this.listEl.createDiv({
				cls: 'ff-pg-map-empty',
				text: this.options.detectedFields.length > 0
					? `Found ${plural(this.options.detectedFields.length, 'unmapped field')} in beats. Use “Suggest mappings” or add a mapping manually.`
					: 'No mappings. Add the first one to connect your file fields to the grid.',
			});
			return;
		}

		this.draft.forEach((mapping, index) => {
			const card = this.listEl.createDiv('ff-mgr-card');
			const header = card.createDiv('ff-mgr-card-head');
			const headLeft = header.createDiv('ff-mgr-card-head-left');
			headLeft.createSpan({ cls: 'ff-pg-map-index', text: `#${index + 1}` });

			const statusEl = headLeft.createSpan({ cls: 'ff-pg-map-status' });
			const refreshStatus = (): void => {
				const field = mapping.source.trim();
				const detected = this.options.detectedFields.includes(field);
				const known = this.options.mappings.some(m => m.source === field);
				statusEl.textContent = detected
					? 'Detected in files'
					: known
						? 'Existing'
						: field
							? 'New field'
							: 'Fill in field';
				statusEl.className = `ff-pg-map-status${detected ? ' is-detected' : known ? ' is-known' : ' is-new'}`;
			};
			refreshStatus();

			const remove = header.createEl('button', {
				cls: 'ff-modal-icon-btn is-danger',
				attr: { type: 'button', 'aria-label': 'Delete mapping', title: 'Delete mapping' },
			});
			setIcon(remove, 'trash-2');
			remove.addEventListener('click', () => {
				this.draft.splice(index, 1);
				this.renderRows();
			});

			const grid = createPropertyGrid(card);

			const sourceSlot = createPropertyRow(grid, { icon: 'tag', label: 'Field in beat' });
			const sourceInput = sourceSlot.createEl('input', {
				cls: 'ff-modal-grid-input',
				attr: { type: 'text', list: 'ff-pg-map-fields', placeholder: 'e.g. MerharinArcImpact' },
			});
			sourceInput.value = mapping.source;
			sourceInput.addEventListener('input', () => {
				mapping.source = sourceInput.value.trim();
				refreshStatus();
				if (mapping.type === 'attribute' && !mapping.target) {
					mapping.target = mapping.source;
				}
			});

			const typeSlot = createPropertyRow(grid, { icon: 'layers', label: 'Mapping type' });
			renderStyledSelect(typeSlot, {
				value: mapping.type,
				fullWidth: true,
				choices: TYPES.map(item => ({ value: item.value, label: item.label })),
				onChange: (next) => {
					mapping.type = next as PlotGridMappingType;
					if (mapping.type === 'secret' && !mapping.event) mapping.event = 'seed';
					if (mapping.type === 'attribute') {
						if (!mapping.target && mapping.source) mapping.target = mapping.source;
						if (mapping.showInTable === undefined) mapping.showInTable = true;
					}
					this.renderRows();
				},
			});

			if (mapping.type === 'cell') {
				const targetSlot = createPropertyRow(grid, { icon: 'columns', label: 'Column / target' });
				const current = mapping.target;
				const groupForKind = (kind: string): string =>
					kind === 'arc' ? 'Arcs' : kind === 'subplot' ? 'Subplots' : 'Mechanics';
				const targetChoices: PropSelectOption[] = [];
				const seenTargets = new Set<string>();
				const addTarget = (group: string, label: string, value: string): void => {
					if (seenTargets.has(value)) return;
					seenTargets.add(value);
					targetChoices.push({ value, label, group });
				};
				for (const col of this.options.columns) {
					const groupName = groupForKind(col.kind);
					addTarget(groupName, col.label, `${col.kind}_${col.id}`);
					for (const sub of col.subs) {
						addTarget(groupName, `${col.label} → ${sub}`, `${col.kind}_${col.id}_${sub}`);
					}
				}
				if (current && !seenTargets.has(current)) {
					addTarget('Other', current, current);
				}
				for (const name of this.options.detectedFields) {
					if (!name || this.options.columns.some(col => col.id === name)) continue;
					const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'field';
					const optionVal = `mechanic_${id}`;
					addTarget('New columns', `New column: ${name}`, optionVal);
				}
				const initialTarget = current || (targetChoices[0]?.value ?? '');
				mapping.target = initialTarget;
				renderStyledSelect(targetSlot, {
					value: initialTarget,
					fullWidth: true,
					choices: targetChoices,
					onChange: (next) => { mapping.target = next; },
				});

				const subSlot = createPropertyRow(grid, { icon: 'corner-down-right', label: 'Subcolumn' });
				const sub = subSlot.createEl('input', {
					cls: 'ff-modal-grid-input',
					attr: {
						type: 'text',
						placeholder: 'optional, e.g. Isolation',
						title: 'Leave empty if the target above already points to “column → subcolumn”.',
					},
				});
				sub.value = mapping.subcolumn ?? '';
				sub.addEventListener('input', () => {
					mapping.subcolumn = sub.value.trim() || undefined;
				});

				const modeSlot = createPropertyRow(grid, { icon: 'align-left', label: 'Text mode' });
				renderStyledSelect(modeSlot, {
					value: mapping.textMode ?? 'lines',
					fullWidth: true,
					choices: TEXT_MODES.map(item => ({ value: item.value, label: item.label })),
					onChange: (next) => { mapping.textMode = next as PlotGridTextMode; },
				});
			} else if (mapping.type === 'attribute') {
				const labelSlot = createPropertyRow(grid, { icon: 'type', label: 'Label' });
				const labelInput = labelSlot.createEl('input', {
					cls: 'ff-modal-grid-input',
					attr: { type: 'text', placeholder: 'e.g. Phase / location' },
				});
				labelInput.value = mapping.label ?? mapping.source;
				labelInput.addEventListener('input', () => {
					mapping.label = labelInput.value.trim() || undefined;
				});

				const showSlot = createPropertyRow(grid, { icon: 'table', label: 'Beats table' });
				const showCheck = showSlot.createEl('label', { cls: 'ff-pg-create-modal-check' });
				const cb = showCheck.createEl('input', { attr: { type: 'checkbox' } });
				cb.checked = mapping.showInTable !== false;
				showCheck.createSpan({ text: 'Show as a table column' });
				cb.addEventListener('change', () => {
					mapping.showInTable = cb.checked;
				});
			} else if (mapping.type === 'secret') {
				const targetSlot = createPropertyRow(grid, { icon: 'key', label: 'Secret' });
				const secretChoices: PropSelectOption[] = this.options.secrets.map(s => ({
					value: s.id,
					label: s.label,
				}));
				if (mapping.target && !secretChoices.some(s => s.value === mapping.target)) {
					secretChoices.push({ value: mapping.target, label: mapping.target });
				}
				const initialSecret = mapping.target || (secretChoices[0]?.value ?? '');
				mapping.target = initialSecret;
				renderStyledSelect(targetSlot, {
					value: initialSecret,
					fullWidth: true,
					choices: secretChoices,
					onChange: (next) => { mapping.target = next; },
				});

				const eventSlot = createPropertyRow(grid, { icon: 'sparkles', label: 'Event' });
				const initialEvent = mapping.event ?? 'seed';
				mapping.event = initialEvent;
				renderStyledSelect(eventSlot, {
					value: initialEvent,
					fullWidth: true,
					choices: EVENTS.map(item => ({ value: item.value, label: item.label })),
					onChange: (next) => { mapping.event = next as SecretEventKind; },
				});
			}
		});
	}

	private async save(): Promise<void> {
		for (const mapping of this.draft) {
			if (mapping.type === 'attribute' && !mapping.target.trim()) {
				mapping.target = mapping.source.trim();
			}
			const needsTarget = mapping.type === 'cell' || mapping.type === 'secret';
			if (!mapping.source.trim() || (needsTarget && !mapping.target.trim())) {
				new Notice('Every mapping needs a field and a target (or the “Attribute” / “Ignore” type).');
				return;
			}
		}
		this.saveBtn.disabled = true;
		try {
			await this.options.onSubmit(this.draft);
			this.close();
		} catch (error) {
			new Notice(`Could not save mappings: ${error instanceof Error ? error.message : String(error)}`);
		} finally {
			this.saveBtn.disabled = false;
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
