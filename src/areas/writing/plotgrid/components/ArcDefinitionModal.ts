import { Modal, Notice } from 'obsidian';
import type { App } from 'obsidian';
import { ConfirmModal } from '../../SceneDetails';
import type { ArcDefinitionUpdate } from '../../../../services/arcDefinitionWriter';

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
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('ff-pg-create-modal');

		const isCreate = this.options.mode === 'create';
		contentEl.createEl('h2', {
			text: isCreate ? 'Nowa definicja kolumny arcu' : `Definicja: ${this.options.sub}`,
		});
		contentEl.createDiv({
			cls: 'ff-pg-create-modal-desc',
			text: `Łuk: ${this.options.arcName}. Definicja zapisuje się w pliku łuku — w mapie \`definicje:\` albo w sekcji \`## Definicje\`, zależnie od tego, gdzie już jest.`,
		});

		if (isCreate) {
			this.addText('name', 'Nazwa definicji / aspektu', 'np. Motywacja zewnętrzna');
		}

		this.addArea('tekst', 'Definicja');
		this.addSelect('stan', 'Pewność', STANY, 'Bez zmiany');
		this.addArea('uwagi', 'Uwagi / do wymyślenia [?]');
		this.addArea('lustro', 'Odbicie w łuku lustra');

		if (isCreate || !this.options.isSubcolumn) {
			const subRow = contentEl.createEl('label', { cls: 'ff-pg-create-modal-check' });
			const subCb = subRow.createEl('input', { attr: { type: 'checkbox' } });
			subCb.checked = this.addAsSubcolumn;
			subRow.createSpan({
				text: isCreate
					? 'Dodaj także jako podkolumnę w siatce'
					: 'Dodaj ten aspekt do podkolumn w siatce',
			});
			subCb.addEventListener('change', () => {
				this.addAsSubcolumn = subCb.checked;
			});
		}

		if (this.options.mirrorPartnerName) {
			const mirrorRow = contentEl.createEl('label', { cls: 'ff-pg-create-modal-check' });
			const mirrorCb = mirrorRow.createEl('input', { attr: { type: 'checkbox' } });
			mirrorCb.checked = this.mirrorSyncToPartner;
			mirrorRow.createSpan({
				text: `Zapisz pole „Lustro” także w łuku: ${this.options.mirrorPartnerName}`,
			});
			mirrorCb.addEventListener('change', () => {
				this.mirrorSyncToPartner = mirrorCb.checked;
			});
		}

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		const cancelBtn = actions.createEl('button', { text: 'Anuluj', attr: { type: 'button' } });
		cancelBtn.addEventListener('click', () => this.close());

		if (!isCreate && this.options.onDelete) {
			const deleteBtn = actions.createEl('button', {
				cls: 'ff-pg-action-btn',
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

		this.saveBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn mod-cta',
			text: isCreate ? 'Dodaj' : 'Zapisz',
			attr: { type: 'button' },
		});
		this.saveBtn.addEventListener('click', () => void this.save());
	}

	private addText(key: string, label: string, placeholder: string): void {
		const wrap = this.contentEl.createEl('label', { cls: 'ff-pg-create-modal-field' });
		wrap.createSpan({ text: label });
		const input = wrap.createEl('input', {
			cls: 'ff-pg-create-modal-input',
			attr: { type: 'text', placeholder },
		});
		input.value = this.values[key] ?? '';
		input.addEventListener('input', () => { this.values[key] = input.value; });
	}

	private addArea(key: string, label: string): void {
		const wrap = this.contentEl.createEl('label', { cls: 'ff-pg-create-modal-field' });
		wrap.createSpan({ text: label });
		const area = wrap.createEl('textarea', {
			cls: 'ff-pg-create-modal-input',
			attr: { rows: key === 'tekst' ? 5 : 3 },
		});
		area.value = this.values[key] ?? '';
		area.addEventListener('input', () => { this.values[key] = area.value; });
	}

	private addSelect(key: string, label: string, options: string[], emptyLabel: string): void {
		const wrap = this.contentEl.createEl('label', { cls: 'ff-pg-create-modal-field' });
		wrap.createSpan({ text: label });
		const select = wrap.createEl('select', { cls: 'ff-pg-create-modal-input' });
		select.createEl('option', { text: emptyLabel, attr: { value: '' } });
		for (const option of options) {
			if (!option) continue;
			select.createEl('option', { text: option, attr: { value: option } });
		}
		select.value = this.values[key] ?? '';
		select.addEventListener('change', () => { this.values[key] = select.value; });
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
