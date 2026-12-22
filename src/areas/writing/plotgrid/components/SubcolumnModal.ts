import { App, Modal, Notice } from 'obsidian';
import { buildModalShell } from '../../../../ui/modalShell';
import { createPropertyGrid, createPropertyRow } from '../../../../ui/propertyGrid';
import { renderStyledSelect } from '../../../../ui/select';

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

/** Modal for naming a subcolumn (adding or renaming). */
export class SubcolumnModal extends Modal {
	private readonly options: SubcolumnModalOptions;

	constructor(app: App, options: SubcolumnModalOptions) {
		super(app);
		this.options = options;
	}

	onOpen(): void {
		let submitFn = (): void => {};
		const shell = buildModalShell(this, {
			width: 'min(540px, 92vw)',
			icon: 'columns',
			contextLabel: this.options.title,
			subLabel: 'Subcolumn',
			onPrimaryShortcut: () => submitFn(),
		});

		const { bodyEl, footerActionsEl } = shell;

		const hero = bodyEl.createDiv('ff-qe-hero');
		const input = hero.createEl('input', {
			cls: 'ff-qe-hero-title-input is-create-hero',
			attr: { type: 'text', placeholder: 'Subcolumn name…', 'aria-label': this.options.label },
		});
		input.value = this.options.initialValue ?? '';

		let chosen: string | undefined;
		if (this.options.choices?.length) {
			const grid = createPropertyGrid(bodyEl);
			const slot = createPropertyRow(grid, {
				icon: 'folder-tree',
				label: this.options.choiceLabel ?? 'Owner',
			});
			chosen = this.options.choices[0]?.value;
			renderStyledSelect(slot, {
				value: chosen ?? '',
				fullWidth: true,
				choices: this.options.choices.map(c => ({ value: c.value, label: c.label })),
				onChange: (next) => { chosen = next; },
			});
		}

		if (this.options.hint) {
			bodyEl.createDiv({ cls: 'ff-modal-hint-box', text: this.options.hint });
		}

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Cancel', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());
		const createBtn = footerActionsEl.createEl('button', {
			text: `${this.options.submitLabel ?? 'Save'} (Shift+Enter)`,
			cls: 'ff-modal-btn mod-cta',
			attr: { type: 'button' },
		});

		submitFn = (): void => {
			const value = input.value.trim();
			if (!value) {
				new Notice('Subcolumn name cannot be empty.');
				return;
			}
			if (/[|:\n\r]/.test(value) || value.length > 80) {
				new Notice('Name cannot contain "|", ":" or line breaks (max 80 characters).');
				return;
			}
			this.options.onSubmit(value, chosen);
			this.close();
		};
		input.addEventListener('keydown', event => {
			if (event.key === 'Enter' && !event.shiftKey) {
				event.preventDefault();
				submitFn();
			}
		});
		createBtn.addEventListener('click', submitFn);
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

/** Modal for selecting a target subcolumn (e.g. merging subcolumns). */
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
		let submitFn = (): void => {};
		const shell = buildModalShell(this, {
			width: 'min(540px, 92vw)',
			icon: 'merge',
			contextLabel: this.options.title,
			subLabel: 'Choose target',
			onPrimaryShortcut: () => submitFn(),
		});

		const { bodyEl, footerActionsEl } = shell;
		bodyEl.createDiv({ cls: 'ff-modal-hint-box', text: this.options.description });

		const grid = createPropertyGrid(bodyEl);
		const slot = createPropertyRow(grid, { icon: 'columns', label: this.options.label });
		const select = renderStyledSelect(slot, {
			value: this.options.choices[0]?.value ?? '',
			fullWidth: true,
			choices: this.options.choices.map(c => ({ value: c.value, label: c.label })),
		});

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Cancel', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());
		const submitBtn = footerActionsEl.createEl('button', {
			text: `${this.options.submitLabel} (Shift+Enter)`,
			cls: 'ff-modal-btn mod-cta',
			attr: { type: 'button' },
		});
		submitFn = (): void => {
			const val = select.getValue();
			this.close();
			if (val) this.options.onSubmit(val);
		};
		submitBtn.addEventListener('click', submitFn);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

/** Modal for choosing one of several actions (e.g. when adding the first subcolumn). */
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
		const shell = buildModalShell(this, {
			width: 'min(560px, 92vw)',
			icon: 'git-fork',
			contextLabel: this.options.title,
			subLabel: 'Choose action',
		});

		shell.bodyEl.createDiv({ cls: 'ff-modal-hint-box', text: this.options.message });

		for (const ch of this.options.choices) {
			const btn = shell.footerActionsEl.createEl('button', {
				text: ch.label,
				cls: ch.primary ? 'ff-modal-btn mod-cta' : 'ff-modal-btn',
				attr: { type: 'button', ...(ch.hint ? { title: ch.hint } : {}) },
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
