import { App, Modal, Notice, setIcon } from 'obsidian';
import {
	DECISION_STATUS_LABELS,
	DECISION_STATUS_ORDER,
	type Decision,
	type DecisionForm,
} from '../../../models/Decision';
import { normalizeDecisionKey } from '../../../services/decisionImpact';
import { createButton } from '../../../ui/button';
import { buildModalShell, createModalSection } from '../../../ui/modalShell';
import { createPropertyGrid, createPropertyRow } from '../../../ui/propertyGrid';
import { renderStyledSelect } from '../../../ui/select';

/** Creator and editor for a single plot decision. */
export class DecisionModal extends Modal {
	private readonly initial: DecisionForm;
	private readonly onSubmit: (form: DecisionForm) => Promise<void>;
	private readonly allDecisions: Decision[];

	constructor(
		app: App,
		initial: DecisionForm,
		onSubmit: (form: DecisionForm) => Promise<void>,
		allDecisions: Decision[] = [],
	) {
		super(app);
		this.initial = initial;
		this.onSubmit = onSubmit;
		this.allDecisions = allDecisions;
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
		const listValues: Record<'dependsOn' | 'unlocks' | 'supersedes', string[]> = {
			dependsOn: [...this.initial.dependsOn],
			unlocks: [...this.initial.unlocks],
			supersedes: [...this.initial.supersedes],
		};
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
			open: 'var(--text-muted)',
			partial: 'var(--color-orange)',
			resolved: 'var(--color-green)',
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

		const renderDecisionPickerRow = (
			key: 'dependsOn' | 'unlocks' | 'supersedes',
			icon: string,
			label: string,
			placeholder: string,
			allowCustomText = false,
		): void => {
			const slot = createPropertyRow(grid, { icon, label });
			const wrap = slot.createDiv('ff-dm-picker');
			const chipsEl = wrap.createDiv('ff-dm-chips');
			const controlsEl = wrap.createDiv('ff-dm-controls');

			const rerender = (): void => {
				chipsEl.empty();
				controlsEl.empty();
				const values = listValues[key];
				const selectedKeys = new Set(values.map(normalizeDecisionKey));
				const selfKey = normalizeDecisionKey(idInput.value || this.initial.id);

				for (const item of values) {
					const found = this.allDecisions.find(d => normalizeDecisionKey(d.id) === normalizeDecisionKey(item));
					const chip = chipsEl.createSpan({ cls: 'ff-dm-chip' });
					chip.createSpan({
						text: found ? `#${found.id}` : item,
						attr: { title: found ? found.question : item },
					});
					const rm = createButton(chip, 'base', {
						cls: 'ff-dm-chip-rm',
						title: `Remove ${item}`,
						attr: { 'aria-label': `Remove ${item}` },
					});
					setIcon(rm, 'x');
					rm.addEventListener('click', () => {
						listValues[key] = listValues[key].filter(v => v !== item);
						rerender();
					});
				}

				const candidates = this.allDecisions
					.filter(d => {
						const k = normalizeDecisionKey(d.id);
						return k !== selfKey && !selectedKeys.has(k);
					})
					.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));

				if (candidates.length > 0) {
					renderStyledSelect(controlsEl, {
						value: '',
						emptyLabel: placeholder,
						allowEmpty: true,
						fullWidth: true,
						searchable: true,
						choices: candidates.map(d => ({
							value: d.id,
							label: `#${d.id} — ${d.question.slice(0, 50)}${d.question.length > 50 ? '…' : ''}`,
							dotColor: STATUS_COLORS[d.status],
						})),
						onChange: (val) => {
							if (!val) return;
							if (!listValues[key].some(v => normalizeDecisionKey(v) === normalizeDecisionKey(val))) {
								listValues[key] = [...listValues[key], val];
								rerender();
							}
						},
					});
				}

				if (allowCustomText || this.allDecisions.length === 0) {
					const textInput = controlsEl.createEl('input', {
						cls: 'ff-modal-grid-input',
						attr: {
							type: 'text',
							placeholder: allowCustomText ? 'Add custom target (Enter)…' : placeholder,
						},
					});
					textInput.addEventListener('keydown', (e) => {
						if (e.key !== 'Enter') return;
						e.preventDefault();
						const raw = textInput.value.trim();
						if (!raw) return;
						if (!listValues[key].includes(raw)) listValues[key] = [...listValues[key], raw];
						textInput.value = '';
						rerender();
					});
				}
			};
			rerender();
		};

		renderDecisionPickerRow('dependsOn', 'arrow-left', 'Depends on', '+ Add dependency…');
		renderDecisionPickerRow('unlocks', 'unlock', 'Unlocks', '+ Add decision…', true);

		const beatsSlot = createPropertyRow(grid, { icon: 'milestone', label: 'Related beats' });
		const beatsInput = beatsSlot.createEl('input', {
			cls: 'ff-modal-grid-input',
			attr: { type: 'text', placeholder: 'beat ids or names, comma-separated' },
		});
		beatsInput.value = (this.initial.relatedBeats ?? []).join(', ');
		inputs.set('relatedBeats', beatsInput);

		renderDecisionPickerRow('supersedes', 'replace', 'Supersedes', '+ Add superseded decision…');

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

		createButton(footerActionsEl, 'modal', {
			text: 'Cancel',
			onClick: () => this.close(),
		});
		const save = createButton(footerActionsEl, 'modal', {
			text: 'Save (Shift+Enter)',
			variant: 'cta',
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
					dependsOn: listValues.dependsOn,
					unlocks: listValues.unlocks,
					unlocksNote: value('unlocksNote') || undefined,
					relatedBeats: split('relatedBeats'),
					status: statusValue,
					resolution: value('resolution') || undefined,
					date: value('date') || undefined,
					supersedes: listValues.supersedes,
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
