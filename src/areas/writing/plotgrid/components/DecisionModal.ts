import { App, Modal, Notice } from 'obsidian';
import {
	DECISION_STATUS_LABELS,
	DECISION_STATUS_ORDER,
	type DecisionForm,
} from '../../../../models/Decision';
import { buildModalShell, createModalSection } from '../../../../ui/modalShell';
import { createPropertyGrid, createPropertyRow } from '../../../../ui/propertyGrid';
import { renderStyledSelect } from '../../../../ui/select';

/** Creator and editor for a single plot decision. */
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
			contextLabel: isEdit ? `Decision ${this.initial.id}` : 'New decision',
			subLabel: DECISION_STATUS_LABELS[this.initial.status],
			footerStatus: 'Decision journal',
			onPrimaryShortcut: () => { void submitFn(); },
		});

		const { bodyEl, footerActionsEl } = shell;
		const inputs = new Map<string, HTMLInputElement | HTMLTextAreaElement>();
		let statusValue = this.initial.status;

		// Hero decision question
		const hero = bodyEl.createDiv('ff-qe-hero');
		const qArea = hero.createEl('textarea', {
			cls: 'ff-qe-hero-title-input is-create-hero is-multiline',
			attr: { rows: '2', placeholder: 'Plot decision question…', 'aria-label': 'Question' },
		});
		qArea.value = this.initial.question;
		inputs.set('question', qArea);

		// 2-column property grid
		const grid = createPropertyGrid(bodyEl);

		const idSlot = createPropertyRow(grid, { icon: 'fingerprint', label: 'Id' });
		const idInput = idSlot.createEl('input', {
			cls: 'ff-modal-grid-input is-mono',
			attr: { type: 'text', placeholder: 'e.g. D1, 12', 'aria-required': 'true' },
		});
		idInput.value = this.initial.id;
		inputs.set('id', idInput);

		const STATUS_COLORS: Record<string, string> = {
			open: '#6b7280',
			partial: '#f59e0b',
			resolved: '#10b981',
		};
		const statusSlot = createPropertyRow(grid, { icon: 'circle-dot', label: 'Status' });
		renderStyledSelect(statusSlot, {
			value: statusValue,
			choices: DECISION_STATUS_ORDER.map(key => ({
				value: key,
				label: DECISION_STATUS_LABELS[key],
				dotColor: STATUS_COLORS[key],
			})),
			onChange: (next) => { statusValue = next as DecisionForm['status']; },
		});

		const addGridList = (key: string, icon: string, label: string, values: string[], placeholder: string): void => {
			const slot = createPropertyRow(grid, { icon, label });
			const input = slot.createEl('input', {
				cls: 'ff-modal-grid-input',
				attr: { type: 'text', placeholder },
			});
			input.value = values.join(', ');
			inputs.set(key, input);
		};

		addGridList('dependsOn', 'arrow-left', 'Depends on', this.initial.dependsOn, 'comma-separated ids');
		addGridList('unlocks', 'unlock', 'Unlocks', this.initial.unlocks, 'e.g. 12, D13');
		addGridList('relatedBeats', 'milestone', 'Related beats', this.initial.relatedBeats ?? [], 'beat names, comma-separated');
		addGridList('supersedes', 'replace', 'Supersedes', this.initial.supersedes, 'comma-separated ids');

		const dateSlot = createPropertyRow(grid, { icon: 'calendar', label: 'Date' });
		const dateInput = dateSlot.createEl('input', {
			cls: 'ff-modal-grid-input',
			attr: { type: 'text', placeholder: 'YYYY-MM-DD' },
		});
		dateInput.value = this.initial.date ?? '';
		inputs.set('date', dateInput);

		const addAreaSection = (key: string, title: string, value: string, placeholder: string): void => {
			const sec = createModalSection(bodyEl, title);
			const area = sec.sectionEl.createEl('textarea', {
				cls: 'ff-modal-narrative-area',
				attr: { rows: '3', placeholder },
			});
			area.value = value;
			inputs.set(key, area);
		};

		addAreaSection('options', 'OPTIONS / NOTES', this.initial.options ?? '', 'Possible directions or considerations…');
		addAreaSection('unlocksNote', 'UNLOCKS — NOTE', this.initial.unlocksNote ?? '', 'What will resolving this decision unlock?');
		addAreaSection('resolution', 'YOUR DECISION', this.initial.resolution ?? '', 'Final resolution…');

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Cancel', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());
		const save = footerActionsEl.createEl('button', {
			text: 'Save (Shift+Enter)',
			cls: 'ff-modal-btn mod-cta',
			attr: { type: 'button' },
		});

		submitFn = async () => {
			const value = (key: string): string => String(inputs.get(key)?.value ?? '').trim();
			const id = value('id');
			const question = value('question');
			if (!id || !question) {
				new Notice('Fill in the Id and question of the decision.');
				return;
			}
			const split = (key: string): string[] => value(key)
				.split(',').map(item => item.trim()).filter(Boolean);
			save.setAttribute('disabled', 'true');
			try {
				await this.onSubmit({
					id,
					question,
					options: value('options') || undefined,
					dependsOn: split('dependsOn'),
					unlocks: split('unlocks'),
					unlocksNote: value('unlocksNote') || undefined,
					relatedBeats: split('relatedBeats'),
					status: statusValue,
					resolution: value('resolution') || undefined,
					date: value('date') || undefined,
					supersedes: split('supersedes'),
				});
				this.close();
			} catch (error) {
				new Notice(`Could not save decision: ${error instanceof Error ? error.message : String(error)}`);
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
