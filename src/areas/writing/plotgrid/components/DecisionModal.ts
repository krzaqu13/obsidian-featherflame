import { App, Modal, Notice } from 'obsidian';
import {
	DECISION_STATUS_LABELS,
	DECISION_STATUS_ORDER,
	type DecisionForm,
} from '../../../../models/Decision';

/** Kreator i edytor pojedynczej decyzji fabularnej. */
export class DecisionModal extends Modal {
	private readonly initial: DecisionForm;
	private readonly onSubmit: (form: DecisionForm) => Promise<void>;

	constructor(app: App, initial: DecisionForm, onSubmit: (form: DecisionForm) => Promise<void>) {
		super(app);
		this.initial = initial;
		this.onSubmit = onSubmit;
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('ff-pg-create-modal');
		contentEl.createEl('h2', { text: this.initial.id ? `Decyzja ${this.initial.id}` : 'Nowa decyzja' });

		const form = contentEl.createDiv('ff-pg-create-modal-form');
		const inputs = new Map<string, HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>();

		const addText = (key: string, label: string, value: string, required = false): void => {
			const row = form.createDiv('ff-pg-create-modal-field');
			row.createEl('label', { text: label });
			const input = row.createEl('input', { cls: 'ff-pg-create-modal-input', attr: { type: 'text' } });
			input.value = value;
			inputs.set(key, input);
			if (required) input.setAttribute('aria-required', 'true');
		};
		const addArea = (key: string, label: string, value: string): void => {
			const row = form.createDiv('ff-pg-create-modal-field');
			row.createEl('label', { text: label });
			const area = row.createEl('textarea', {
				cls: 'ff-pg-create-modal-input',
				attr: { rows: '3' },
			});
			area.value = value;
			inputs.set(key, area);
		};
		const addList = (key: string, label: string, values: string[]): void => {
			addText(key, label, values.join(', '));
		};

		addText('id', 'Id', this.initial.id, true);
		addArea('pytanie', 'Pytanie', this.initial.pytanie);
		addArea('opcje', 'Opcje / uwagi', this.initial.opcje ?? '');
		addList('zalezyOd', 'Zależy od (id po przecinku)', this.initial.zalezyOd);
		addList('odblokowuje', 'Odblokowuje (id decyzji, np. 12, D13)', this.initial.odblokowuje);
		addArea('odblokowujeOpis', 'Odblokowuje — opis', this.initial.odblokowujeOpis ?? '');
		addList('dotyczyBeatow', 'Dotyczy beatów (nazwy po przecinku)', this.initial.dotyczyBeatow ?? []);

		const statusRow = form.createDiv('ff-pg-create-modal-field');
		statusRow.createEl('label', { text: 'Status' });
		const status = statusRow.createEl('select', { cls: 'ff-pg-create-modal-input' });
		for (const key of DECISION_STATUS_ORDER) {
			status.createEl('option', { value: key, text: DECISION_STATUS_LABELS[key] });
		}
		status.value = this.initial.status;
		inputs.set('status', status);

		addArea('rozstrzygniecie', 'Twoja decyzja', this.initial.rozstrzygniecie ?? '');
		addText('data', 'Data (RRRR-MM-DD)', this.initial.data ?? '');
		addList('zastepuje', 'Zastępuje (id po przecinku)', this.initial.zastepuje);

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		actions.createEl('button', { text: 'Anuluj' }).addEventListener('click', () => this.close());
		const save = actions.createEl('button', { text: 'Zapisz', cls: 'mod-cta' });
		save.addEventListener('click', async () => {
			const value = (key: string): string => String(inputs.get(key)?.value ?? '').trim();
			const id = value('id');
			const pytanie = value('pytanie');
			if (!id || !pytanie) {
				new Notice('Uzupełnij Id i pytanie decyzji.');
				return;
			}
			const split = (key: string): string[] => value(key)
				.split(',').map(item => item.trim()).filter(Boolean);
			save.setAttribute('disabled', 'true');
			try {
				await this.onSubmit({
					id,
					pytanie,
					opcje: value('opcje') || undefined,
					zalezyOd: split('zalezyOd'),
					odblokowuje: split('odblokowuje'),
					odblokowujeOpis: value('odblokowujeOpis') || undefined,
					dotyczyBeatow: split('dotyczyBeatow'),
					status: inputs.get('status')!.value as DecisionForm['status'],
					rozstrzygniecie: value('rozstrzygniecie') || undefined,
					data: value('data') || undefined,
					zastepuje: split('zastepuje'),
				});
				this.close();
			} catch (error) {
				new Notice(`Nie udało się zapisać decyzji: ${error instanceof Error ? error.message : String(error)}`);
			} finally {
				save.removeAttribute('disabled');
			}
		});
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
