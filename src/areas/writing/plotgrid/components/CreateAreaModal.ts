import { App, Modal, Notice } from 'obsidian';
import { slugifyAreaName } from '../tabRegistry';

export { slugifyAreaName };

export interface CreateAreaOptions {
	existingNames: string[];
	onSubmit: (name: string, color: string) => void;
}

/** Etap 8.6: kreator własnej zakładki — nazwa i kolor, folder powstaje automatycznie. */
export class CreateAreaModal extends Modal {
	private readonly options: CreateAreaOptions;

	constructor(app: App, options: CreateAreaOptions) {
		super(app);
		this.options = options;
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('ff-pg-create-modal');
		contentEl.createEl('h2', { text: 'Nowa zakładka' });
		contentEl.createDiv({
			cls: 'ff-pg-create-modal-desc',
			text: 'Zakładka dostaje własny folder w książce. Właścicieli (Class: Arc) dodasz przyciskiem „+ Nowy właściciel".',
		});

		const nameRow = contentEl.createDiv('ff-pg-create-modal-field');
		nameRow.createEl('label', { text: 'Nazwa zakładki' });
		const nameInput = nameRow.createEl('input', {
			cls: 'ff-pg-create-modal-input',
			attr: { type: 'text', placeholder: 'np. Świat' },
		});
		nameInput.value = '';
		nameInput.addEventListener('keydown', event => {
			if (event.key === 'Enter') submit();
		});

		const colorRow = contentEl.createDiv('ff-pg-create-modal-field');
		colorRow.createEl('label', { text: 'Kolor' });
		const colorInput = colorRow.createEl('input', {
			cls: 'ff-pg-create-modal-input',
			attr: { type: 'color', value: '#6366f1' },
		});
		colorInput.value = '#6366f1';

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		actions.createEl('button', { text: 'Anuluj' })
			.addEventListener('click', () => this.close());
		const createBtn = actions.createEl('button', { text: 'Utwórz', cls: 'mod-cta' });

		const submit = (): void => {
			const name = nameInput.value.trim();
			if (!name) {
				new Notice('Podaj nazwę zakładki.');
				return;
			}
			if (/[\\/:*?"<>|]/.test(name) || name.length > 40) {
				new Notice('Nazwa nie może zawierać znaków niedozwolonych w nazwie folderu (max 40 znaków).');
				return;
			}
			if (this.options.existingNames.some(existing => existing.toLowerCase() === name.toLowerCase())) {
				new Notice(`Zakładka „${name}" już istnieje.`);
				return;
			}
			this.options.onSubmit(name, colorInput.value);
			this.close();
		};
		createBtn.addEventListener('click', submit);
		nameInput.focus();
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
