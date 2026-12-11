import { App, Modal, Notice } from 'obsidian';
import { formatPodkolumnaEntry, parsePodkolumnyList } from '../../../../services/beatSectionsLogic';

export interface CreateEntityField {
	/** Klucz w frontmatterze. */
	key: string;
	/** Etykieta w kreatorze. */
	label: string;
	type?: 'text' | 'number' | 'textarea' | 'list';
	required?: boolean;
	default?: string | number;
	placeholder?: string;
	hint?: string;
}

export interface CreateEntityOptions {
	className: string;
	fields: CreateEntityField[];
	/** Nazwa pliku na podstawie wartości z formularza. */
	buildFilePath: (values: Record<string, string>) => string;
	/** Przygotowanie folderu docelowego przed zapisem. */
	prepare?: () => Promise<void>;
	onCreated: (filePath: string) => void;
}

/** Kreator pliku — pola odpowiadają frontmatterowi wybranej klasy. */
export class CreateEntityModal extends Modal {
	private readonly options: CreateEntityOptions;

	constructor(app: App, options: CreateEntityOptions) {
		super(app);
		this.options = options;
	}

	onOpen(): void {
		this.render();
	}

	private render(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('ff-pg-create-modal');

		contentEl.createEl('h2', { text: `Nowy ${this.options.className}` });
		contentEl.createEl('p', {
			cls: 'ff-pg-create-modal-desc',
			text: 'Uzupełnij pola frontmattera. Plik zostanie utworzony po zatwierdzeniu.',
		});

		const form = contentEl.createDiv('ff-pg-create-modal-form');
		const inputs = new Map<string, HTMLInputElement | HTMLTextAreaElement>();
		let firstInput: HTMLInputElement | null = null;

		for (const field of this.options.fields) {
			const row = form.createDiv('ff-pg-create-modal-field');
			const label = row.createEl('label', { text: field.label });
			let control: HTMLInputElement | HTMLTextAreaElement;
			if (field.type === 'textarea') {
				control = row.createEl('textarea', {
					cls: 'ff-pg-create-modal-input',
					attr: { rows: '3', placeholder: field.placeholder ?? field.hint ?? '' },
				});
			} else {
				const input = row.createEl('input', {
					cls: 'ff-pg-create-modal-input',
					attr: {
						type: field.type === 'number' ? 'number' : 'text',
						placeholder: field.placeholder ?? (field.type === 'list' ? 'po przecinku' : ''),
					},
				});
				control = input;
				if (!firstInput) firstInput = input;
			}
			control.value = field.default === undefined || field.default === null ? '' : String(field.default);
			if (field.hint) label.setAttribute('title', field.hint);
			inputs.set(field.key, control);
		}

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		const cancelBtn = actions.createEl('button', { text: 'Anuluj' });
		cancelBtn.addEventListener('click', () => this.close());

		const createBtn = actions.createEl('button', { text: 'Utwórz plik', cls: 'mod-cta' });
		createBtn.addEventListener('click', async () => {
			const values: Record<string, string> = {};
			for (const field of this.options.fields) {
				const value = (inputs.get(field.key)?.value ?? '').trim();
				if (field.required && !value) {
					new Notice(`Uzupełnij pole „${field.label}".`);
					return;
				}
				if (field.type === 'number' && value && !Number.isFinite(Number(value))) {
					new Notice(`Pole „${field.label}" musi być liczbą.`);
					return;
				}
				values[field.key] = value;
			}

			await this.options.prepare?.();
			let filePath = this.options.buildFilePath(values);
			let suffix = 1;
			while (this.app.vault.getAbstractFileByPath(filePath)) {
				suffix++;
				const dot = filePath.lastIndexOf('.');
				const base = dot >= 0 ? filePath.slice(0, dot) : filePath;
				const ext = dot >= 0 ? filePath.slice(dot) : '';
				filePath = `${base} ${suffix}${ext}`;
			}

			const lines = ['---', `Class: ${this.options.className}`];
			for (const field of this.options.fields) {
				const value = values[field.key];
				if (!value) continue;
				if (field.type === 'list') {
					lines.push(`${field.key}:`);
					const items = value.split(',').map(item => item.trim()).filter(Boolean);
					const formatted = field.key === 'podkolumny'
						? parsePodkolumnyList(items).subcolumns.map(formatPodkolumnaEntry)
						: items;
					for (const item of formatted) {
						lines.push(`  - ${this.quote(item)}`);
					}
				} else {
					lines.push(`${field.key}: ${field.type === 'number' ? Number(value) : this.quote(value)}`);
				}
			}
			lines.push('---', '', '');

			void this.app.vault.create(filePath, lines.join('\n')).then(() => {
				new Notice(`Utworzono ${this.options.className}.`);
				this.options.onCreated(filePath);
				this.close();
			});
		});

		firstInput?.focus();
	}

	private quote(value: string): string {
		if (/^[\w\-. ]+$/.test(value)) return value;
		return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
