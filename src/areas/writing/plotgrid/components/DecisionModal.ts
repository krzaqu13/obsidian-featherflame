import { App, Modal, Notice } from 'obsidian';
import {
	DECISION_STATUS_LABELS,
	DECISION_STATUS_ORDER,
	type DecisionForm,
} from '../../../../models/Decision';
import {
	buildModalShell,
	createModalSection,
	createPropertyGrid,
	createPropertyRow,
} from './ModalShell';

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
		let submitFn = async (): Promise<void> => {};
		const isEdit = Boolean(this.initial.id);
		const shell = buildModalShell(this, {
			width: 'min(780px, 94vw)',
			icon: 'git-branch',
			contextLabel: isEdit ? `Decyzja ${this.initial.id}` : 'Nowa decyzja',
			subLabel: DECISION_STATUS_LABELS[this.initial.status],
			footerStatus: 'Dziennik decyzji',
			onPrimaryShortcut: () => { void submitFn(); },
		});

		const { bodyEl, footerActionsEl } = shell;
		const inputs = new Map<string, HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>();

		// Hero pytanie decyzji
		const hero = bodyEl.createDiv('ff-qe-hero');
		const qArea = hero.createEl('textarea', {
			cls: 'ff-qe-hero-title-input is-create-hero is-multiline',
			attr: { rows: '2', placeholder: 'Pytanie decyzji fabularnej…', 'aria-label': 'Pytanie' },
		});
		qArea.value = this.initial.pytanie;
		inputs.set('pytanie', qArea);

		// 2-kolumnowa siatka właściwości
		const grid = createPropertyGrid(bodyEl);

		const idSlot = createPropertyRow(grid, { icon: 'fingerprint', label: 'Identyfikator' });
		const idInput = idSlot.createEl('input', {
			cls: 'ff-modal-grid-input is-mono',
			attr: { type: 'text', placeholder: 'np. D1, 12', 'aria-required': 'true' },
		});
		idInput.value = this.initial.id;
		inputs.set('id', idInput);

		const statusSlot = createPropertyRow(grid, { icon: 'circle-dot', label: 'Status' });
		const statusSelect = statusSlot.createEl('select', { cls: 'ff-prop-select' });
		for (const key of DECISION_STATUS_ORDER) {
			statusSelect.createEl('option', { value: key, text: DECISION_STATUS_LABELS[key] });
		}
		statusSelect.value = this.initial.status;
		inputs.set('status', statusSelect);

		const addGridList = (key: string, icon: string, label: string, values: string[], placeholder: string): void => {
			const slot = createPropertyRow(grid, { icon, label });
			const input = slot.createEl('input', {
				cls: 'ff-modal-grid-input',
				attr: { type: 'text', placeholder },
			});
			input.value = values.join(', ');
			inputs.set(key, input);
		};

		addGridList('zalezyOd', 'arrow-left', 'Zależy od', this.initial.zalezyOd, 'id po przecinku');
		addGridList('odblokowuje', 'unlock', 'Odblokowuje', this.initial.odblokowuje, 'np. 12, D13');
		addGridList('dotyczyBeatow', 'milestone', 'Dotyczy beatów', this.initial.dotyczyBeatow ?? [], 'nazwy beatów po przecinku');
		addGridList('zastepuje', 'replace', 'Zastępuje', this.initial.zastepuje, 'id po przecinku');

		const dateSlot = createPropertyRow(grid, { icon: 'calendar', label: 'Data' });
		const dateInput = dateSlot.createEl('input', {
			cls: 'ff-modal-grid-input',
			attr: { type: 'text', placeholder: 'RRRR-MM-DD' },
		});
		dateInput.value = this.initial.data ?? '';
		inputs.set('data', dateInput);

		const addAreaSection = (key: string, title: string, value: string, placeholder: string): void => {
			const sec = createModalSection(bodyEl, title);
			const area = sec.sectionEl.createEl('textarea', {
				cls: 'ff-modal-narrative-area',
				attr: { rows: '3', placeholder },
			});
			area.value = value;
			inputs.set(key, area);
		};

		addAreaSection('opcje', 'OPCJE / UWAGI', this.initial.opcje ?? '', 'Możliwe kierunki lub rozważania…');
		addAreaSection('odblokowujeOpis', 'ODBLOKOWUJE — OPIS', this.initial.odblokowujeOpis ?? '', 'Co odblokuje rozstrzygnięcie tej decyzji?');
		addAreaSection('rozstrzygniecie', 'TWOJA DECYZJA', this.initial.rozstrzygniecie ?? '', 'Ostateczne postanowienie…');

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Anuluj', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());
		const save = footerActionsEl.createEl('button', {
			text: 'Zapisz (Shift+Enter)',
			cls: 'ff-modal-btn mod-cta',
			attr: { type: 'button' },
		});

		submitFn = async () => {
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
		};

		save.addEventListener('click', () => { void submitFn(); });
		qArea.focus();
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
