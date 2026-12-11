import { App, Modal, Notice } from 'obsidian';

export interface SubcolumnModalChoice {
	value: string;
	label: string;
}

export interface SubcolumnModalOptions {
	title: string;
	label: string;
	initialValue?: string;
	submitLabel?: string;
	hint?: string;
	/** Opcjonalny wybór właściciela (np. kolumny, do której dodajemy podkolumnę). */
	choices?: SubcolumnModalChoice[];
	choiceLabel?: string;
	onSubmit: (value: string, choice?: string) => void;
}

/** Proste okno do nadania nazwy podkolumny (dodanie lub zmiana nazwy). */
export class SubcolumnModal extends Modal {
	private readonly options: SubcolumnModalOptions;

	constructor(app: App, options: SubcolumnModalOptions) {
		super(app);
		this.options = options;
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: this.options.title });
		if (this.options.hint) {
			contentEl.createEl('p', { cls: 'ff-pg-create-modal-desc', text: this.options.hint });
		}

		let chosen: string | undefined;
		if (this.options.choices?.length) {
			const choiceRow = contentEl.createDiv('ff-pg-create-modal-field');
			choiceRow.createEl('label', { text: this.options.choiceLabel ?? 'Właściciel' });
			const select = choiceRow.createEl('select', { cls: 'ff-pg-create-modal-input' });
			for (const choice of this.options.choices) {
				select.createEl('option', { text: choice.label, value: choice.value });
			}
			chosen = select.value;
			select.addEventListener('change', () => { chosen = select.value; });
		}

		const row = contentEl.createDiv('ff-pg-create-modal-field');
		row.createEl('label', { text: this.options.label });
		const input = row.createEl('input', {
			cls: 'ff-pg-create-modal-input',
			attr: { type: 'text', placeholder: 'Nazwa podkolumny' },
		});
		input.value = this.options.initialValue ?? '';
		input.addEventListener('keydown', event => {
			if (event.key === 'Enter') submit();
		});

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		actions.createEl('button', { text: 'Anuluj' })
			.addEventListener('click', () => this.close());
		const createBtn = actions.createEl('button', {
			text: this.options.submitLabel ?? 'Zapisz',
			cls: 'mod-cta',
		});

		const submit = (): void => {
			const value = input.value.trim();
			if (!value) {
				new Notice('Nazwa podkolumny nie może być pusta.');
				return;
			}
			if (/[|:\n\r]/.test(value) || value.length > 80) {
				new Notice('Nazwa nie może zawierać „|", „:" ani nowej linii (max 80 znaków).');
				return;
			}
			this.options.onSubmit(value, chosen);
			this.close();
		};
		createBtn.addEventListener('click', submit);
		input.focus();
		input.select();
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

export interface SubcolumnActionChoice {
	label: string;
	hint?: string;
	primary?: boolean;
	onSelect: () => void;
}

/** Okno wyboru docelowej podkolumny (np. scalanie podkolumn). */
export class SubcolumnPickerModal extends Modal {
	constructor(
		app: App,
		private readonly options: {
			title: string;
			description: string;
			label: string;
			choices: SubcolumnModalChoice[];
			submitLabel: string;
			onSubmit: (selectedValue: string) => void;
		},
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: this.options.title });
		contentEl.createEl('p', { cls: 'ff-pg-create-modal-desc', text: this.options.description });

		const row = contentEl.createDiv('ff-pg-create-modal-field');
		row.createEl('label', { text: this.options.label });
		const select = row.createEl('select', { cls: 'ff-pg-create-modal-input' });
		for (const choice of this.options.choices) {
			select.createEl('option', { text: choice.label, value: choice.value });
		}

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		actions.createEl('button', { text: 'Anuluj' })
			.addEventListener('click', () => this.close());
		const submitBtn = actions.createEl('button', {
			text: this.options.submitLabel,
			cls: 'mod-cta',
		});
		submitBtn.addEventListener('click', () => {
			const val = select.value;
			this.close();
			if (val) this.options.onSubmit(val);
		});
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

/** Okno wyboru jednej z kilku akcji (np. przy dodaniu pierwszej podkolumny). */
export class SubcolumnChoiceModal extends Modal {
	constructor(
		app: App,
		private readonly options: {
			title: string;
			message: string;
			choices: SubcolumnActionChoice[];
		},
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: this.options.title });
		contentEl.createEl('p', { cls: 'ff-pg-create-modal-desc', text: this.options.message });

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		for (const ch of this.options.choices) {
			const btn = actions.createEl('button', {
				text: ch.label,
				cls: ch.primary ? 'mod-cta' : '',
				attr: ch.hint ? { title: ch.hint } : {},
			});
			btn.addEventListener('click', () => {
				this.close();
				ch.onSelect();
			});
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
