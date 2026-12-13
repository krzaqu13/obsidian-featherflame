import { Modal, Notice } from 'obsidian';
import type { App } from 'obsidian';
import { ConfirmModal } from '../../SceneDetails';
import type { ArcDefinitionUpdate } from '../../../../services/arcDefinitionWriter';
import {
	buildModalShell,
	createModalSection,
	createPropertyGrid,
	createPropertyRow,
} from './ModalShell';

export interface ArcDefinitionSubmitPayload extends ArcDefinitionUpdate {
	name: string;
	mirrorSyncToPartner?: boolean;
}

export interface ArcDefinitionModalOptions {
	arcName: string;
	mode?: 'create' | 'edit';
	sub: string;
	tekst: string;
	stan: string;
	uwagi: string;
	lustro: string;
	isSubcolumn?: boolean;
	existingNames?: string[];
	mirrorPartnerName?: string;
	onSubmit: (payload: ArcDefinitionSubmitPayload) => Promise<void>;
	onDelete?: () => Promise<void>;
}

const STANY = ['', 'PEWNE', 'CZĘŚCIOWO', 'ROBOCZE', 'PUSTE'];

/** Edytor i kreator własnej definicji podkolumny / aspektu łuku. */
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
		this.values['tekst'] = options.tekst;
		this.values['stan'] = options.stan;
		this.values['uwagi'] = options.uwagi;
		this.values['lustro'] = options.lustro;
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
			contextLabel: `Łuk · ${this.options.arcName}`,
			subLabel: isCreate ? 'Nowa definicja' : this.options.sub,
			footerStatus: 'Zapisuje się w pliku łuku',
			onPrimaryShortcut: () => { void this.save(); },
		});

		const { bodyEl, footerActionsEl } = shell;

		const hero = bodyEl.createDiv('ff-qe-hero');
		if (isCreate) {
			const nameInput = hero.createEl('input', {
				cls: 'ff-qe-hero-title-input is-create-hero',
				attr: { type: 'text', placeholder: 'Nazwa definicji / aspektu (np. Motywacja zewnętrzna)…' },
			});
			nameInput.value = this.values['name'] ?? '';
			nameInput.addEventListener('input', () => { this.values['name'] = nameInput.value; });
			requestAnimationFrame(() => nameInput.focus());
		} else {
			hero.createEl('h2', { cls: 'ff-qe-hero-title', text: this.options.sub });
		}

		// Siatka właściwości
		const grid = createPropertyGrid(bodyEl);
		const stanSlot = createPropertyRow(grid, { icon: 'circle-dot', label: 'Pewność' });
		const stanSelect = stanSlot.createEl('select', { cls: 'ff-prop-select' });
		stanSelect.createEl('option', { text: 'Bez zmiany', attr: { value: '' } });
		for (const option of STANY) {
			if (!option) continue;
			stanSelect.createEl('option', { text: option, attr: { value: option } });
		}
		stanSelect.value = this.values['stan'] ?? '';
		stanSelect.addEventListener('change', () => { this.values['stan'] = stanSelect.value; });

		if (isCreate || !this.options.isSubcolumn) {
			const subSlot = createPropertyRow(grid, { icon: 'columns', label: 'Siatka' });
			const subRow = subSlot.createEl('label', { cls: 'ff-pg-create-modal-check' });
			const subCb = subRow.createEl('input', { attr: { type: 'checkbox' } });
			subCb.checked = this.addAsSubcolumn;
			subRow.createSpan({
				text: isCreate ? 'Dodaj jako podkolumnę' : 'Pokaż jako podkolumnę',
			});
			subCb.addEventListener('change', () => { this.addAsSubcolumn = subCb.checked; });
		}

		if (this.options.mirrorPartnerName) {
			const mirrorSlot = createPropertyRow(grid, { icon: 'flip-horizontal', label: 'Synchronizacja' });
			const mirrorRow = mirrorSlot.createEl('label', { cls: 'ff-pg-create-modal-check' });
			const mirrorCb = mirrorRow.createEl('input', { attr: { type: 'checkbox' } });
			mirrorCb.checked = this.mirrorSyncToPartner;
			mirrorRow.createSpan({ text: `Zapisz „Lustro” także w: ${this.options.mirrorPartnerName}` });
			mirrorCb.addEventListener('change', () => { this.mirrorSyncToPartner = mirrorCb.checked; });
		}

		this.addNarrativeSection(bodyEl, 'tekst', 'DEFINICJA', 4, 'Opisz znaczenie tego aspektu w łuku postaci…');
		this.addNarrativeSection(bodyEl, 'uwagi', 'UWAGI / DO WYMYŚLENIA [?]', 3, 'Otwarte pytania lub uwagi robocze…');
		this.addNarrativeSection(bodyEl, 'lustro', 'ODBICIE W ŁUKU LUSTRA', 3, 'Jak ten aspekt odbija się w lustrzanym łuku?');

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Anuluj', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());

		if (!isCreate && this.options.onDelete) {
			const deleteBtn = footerActionsEl.createEl('button', {
				cls: 'ff-modal-btn mod-warning',
				text: 'Usuń',
				attr: { type: 'button' },
			});
			deleteBtn.addEventListener('click', () => {
				new ConfirmModal(this.app, {
					title: 'Usuń definicję',
					message: `Usunąć definicję „${this.options.sub}"? Przed zmianą powstanie kopia zapasowa pliku łuku.`,
					confirmLabel: 'Usuń',
					onConfirm: () => {
						void this.options.onDelete!()
							.then(() => this.close())
							.catch(error => new Notice(`Nie udało się usunąć: ${String(error)}`));
					},
				}).open();
			});
		}

		this.saveBtn = footerActionsEl.createEl('button', {
			cls: 'ff-modal-btn mod-cta',
			text: `${isCreate ? 'Stwórz' : 'Zapisz'} (Shift+Enter)`,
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
			new Notice('Podaj nazwę definicji.');
			return;
		}
		if (
			this.options.mode === 'create'
			&& this.options.existingNames?.some(n => n.toLowerCase() === name.toLowerCase())
		) {
			new Notice(`Definicja „${name}" już istnieje w tym łuku.`);
			return;
		}

		this.saveBtn.disabled = true;
		try {
			const payload: ArcDefinitionSubmitPayload = {
				name,
				tekst: this.values['tekst'] ?? '',
				uwagi: this.values['uwagi'] ?? '',
				lustro: this.values['lustro'] ?? '',
				addAsSubcolumn: this.addAsSubcolumn,
				mirrorSyncToPartner: this.mirrorSyncToPartner,
			};
			if (this.values['stan']) payload.stan = this.values['stan'];
			await this.options.onSubmit(payload);
			this.close();
		} catch (error) {
			new Notice(`Nie udało się zapisać definicji: ${error instanceof Error ? error.message : String(error)}`);
		} finally {
			this.saveBtn.disabled = false;
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
