import { Modal, Notice } from 'obsidian';
import type { App } from 'obsidian';
import { ConfirmModal } from '../../SceneDetails';
import type { ArcDefinitionUpdate } from '../../../../services/arcDefinitionWriter';
import { buildModalShell, createModalSection } from '../../../../ui/modalShell';
import { createPropertyGrid, createPropertyRow } from '../../../../ui/propertyGrid';
import { renderStyledSelect } from '../../../../ui/select';

export interface ArcDefinitionSubmitPayload extends ArcDefinitionUpdate {
	name: string;
	mirrorSyncToPartner?: boolean;
}

export interface ArcDefinitionModalOptions {
	arcName: string;
	mode?: 'create' | 'edit';
	sub: string;
	text: string;
	status: string;
	notes: string;
	mirror: string;
	isSubcolumn?: boolean;
	existingNames?: string[];
	mirrorPartnerName?: string;
	onSubmit: (payload: ArcDefinitionSubmitPayload) => Promise<void>;
	onDelete?: () => Promise<void>;
}

const CONFIDENCE_OPTIONS = ['', 'approved', 'partial', 'proposed', 'open'];

/** Editor and creator for a subcolumn definition / arc aspect. */
export class ArcDefinitionModal extends Modal {
	private readonly options: ArcDefinitionModalOptions;
	private readonly values: Record<string, string> = {};
	private addAsSubcolumn: boolean;
	private mirrorSyncToPartner: boolean;
	private saveBtn!: HTMLButtonElement;

	constructor(app: App, options: ArcDefinitionModalOptions) {
		super(app);
		this.options = options;
		this.values['name'] = options.sub;
		this.values['text'] = options.text;
		this.values['status'] = options.status;
		this.values['notes'] = options.notes;
		this.values['mirror'] = options.mirror;
		this.addAsSubcolumn = options.mode === 'create'
			? true
			: Boolean(options.isSubcolumn);
		this.mirrorSyncToPartner = Boolean(options.mirrorPartnerName);
	}

	onOpen(): void {
		const isCreate = this.options.mode === 'create';
		const shell = buildModalShell(this, {
			width: 'min(760px, 94vw)',
			icon: 'sparkles',
			contextLabel: `Arc · ${this.options.arcName}`,
			subLabel: isCreate ? 'New definition' : this.options.sub,
			footerStatus: 'Saved to the arc file',
			onPrimaryShortcut: () => { void this.save(); },
		});

		const { bodyEl, footerActionsEl } = shell;

		const hero = bodyEl.createDiv('ff-qe-hero');
		if (isCreate) {
			const nameInput = hero.createEl('input', {
				cls: 'ff-qe-hero-title-input is-create-hero',
				attr: { type: 'text', placeholder: 'Definition / aspect name (e.g. External motivation)…' },
			});
			nameInput.value = this.values['name'] ?? '';
			nameInput.addEventListener('input', () => { this.values['name'] = nameInput.value; });
			requestAnimationFrame(() => nameInput.focus());
		} else {
			hero.createEl('h2', { cls: 'ff-qe-hero-title', text: this.options.sub });
		}

		// Property grid
		const grid = createPropertyGrid(bodyEl);
		const statusSlot = createPropertyRow(grid, { icon: 'circle-dot', label: 'Confidence' });
		const STATUS_COLORS: Record<string, string> = {
			approved: '#10b981',
			partial: '#f59e0b',
			proposed: '#6366f1',
			open: '#6b7280',
		};
		renderStyledSelect(statusSlot, {
			value: this.values['status'] ?? '',
			allowEmpty: true,
			emptyLabel: 'No change',
			choices: CONFIDENCE_OPTIONS.filter(Boolean).map(option => ({
				value: option,
				label: option.charAt(0).toUpperCase() + option.slice(1),
				dotColor: STATUS_COLORS[option],
			})),
			onChange: (next) => { this.values['status'] = next; },
		});

		if (isCreate || !this.options.isSubcolumn) {
			const subSlot = createPropertyRow(grid, { icon: 'columns', label: 'Grid' });
			const subRow = subSlot.createEl('label', { cls: 'ff-pg-create-modal-check' });
			const subCb = subRow.createEl('input', { attr: { type: 'checkbox' } });
			subCb.checked = this.addAsSubcolumn;
			subRow.createSpan({
				text: isCreate ? 'Add as subcolumn' : 'Show as subcolumn',
			});
			subCb.addEventListener('change', () => { this.addAsSubcolumn = subCb.checked; });
		}

		if (this.options.mirrorPartnerName) {
			const mirrorSlot = createPropertyRow(grid, { icon: 'flip-horizontal', label: 'Sync' });
			const mirrorRow = mirrorSlot.createEl('label', { cls: 'ff-pg-create-modal-check' });
			const mirrorCb = mirrorRow.createEl('input', { attr: { type: 'checkbox' } });
			mirrorCb.checked = this.mirrorSyncToPartner;
			mirrorRow.createSpan({ text: `Also save “Mirror” in: ${this.options.mirrorPartnerName}` });
			mirrorCb.addEventListener('change', () => { this.mirrorSyncToPartner = mirrorCb.checked; });
		}

		this.addNarrativeSection(bodyEl, 'text', 'DEFINITION', 4, 'Describe what this aspect means in the character arc…');
		this.addNarrativeSection(bodyEl, 'notes', 'NOTES / TO BE INVENTED [?]', 3, 'Open questions or working notes…');
		this.addNarrativeSection(bodyEl, 'mirror', 'REFLECTION IN THE MIRROR ARC', 3, 'How is this aspect reflected in the mirror arc?');

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Cancel', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());

		if (!isCreate && this.options.onDelete) {
			const deleteBtn = footerActionsEl.createEl('button', {
				cls: 'ff-modal-btn mod-warning',
				text: 'Delete',
				attr: { type: 'button' },
			});
			deleteBtn.addEventListener('click', () => {
				new ConfirmModal(this.app, {
					title: 'Delete definition',
					message: `Delete definition “${this.options.sub}”? A backup of the arc file will be created before changing it.`,
					confirmLabel: 'Delete',
					onConfirm: () => {
						void this.options.onDelete!()
							.then(() => this.close())
							.catch(error => new Notice(`Failed to delete: ${String(error)}`));
					},
				}).open();
			});
		}

		this.saveBtn = footerActionsEl.createEl('button', {
			cls: 'ff-modal-btn mod-cta',
			text: `${isCreate ? 'Create' : 'Save'} (Shift+Enter)`,
			attr: { type: 'button' },
		});
		this.saveBtn.addEventListener('click', () => { void this.save(); });
	}

	private addNarrativeSection(
		container: HTMLElement,
		key: string,
		title: string,
		rows: number,
		placeholder: string,
	): void {
		const sec = createModalSection(container, title);
		const area = sec.sectionEl.createEl('textarea', {
			cls: 'ff-modal-narrative-area',
			attr: { rows: String(rows), placeholder },
		});
		area.value = this.values[key] ?? '';
		area.addEventListener('input', () => { this.values[key] = area.value; });
	}

	private async save(): Promise<void> {
		const name = (this.values['name'] ?? '').trim();
		if (!name) {
			new Notice('Enter a definition name.');
			return;
		}
		if (
			this.options.mode === 'create'
			&& this.options.existingNames?.some(n => n.toLowerCase() === name.toLowerCase())
		) {
			new Notice(`Definition “${name}” already exists in this arc.`);
			return;
		}

		this.saveBtn.disabled = true;
		try {
			const payload: ArcDefinitionSubmitPayload = {
				name,
				text: this.values['text'] ?? '',
				notes: this.values['notes'] ?? '',
				mirror: this.values['mirror'] ?? '',
				addAsSubcolumn: this.addAsSubcolumn,
				mirrorSyncToPartner: this.mirrorSyncToPartner,
			};
			if (this.values['status']) payload.status = this.values['status'];
			await this.options.onSubmit(payload);
			this.close();
		} catch (error) {
			new Notice(`Failed to save definition: ${error instanceof Error ? error.message : String(error)}`);
		} finally {
			this.saveBtn.disabled = false;
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
