import { App, Modal, Notice } from 'obsidian';
import { slugifyAreaName } from '../tabRegistry';
import { buildModalShell } from '../../../../ui/modalShell';
import { createPropertyGrid, createPropertyRow } from '../../../../ui/propertyGrid';

export { slugifyAreaName };

export interface CreateAreaOptions {
	existingNames: string[];
	onSubmit: (name: string, color: string) => void;
}

/** Custom tab creator — name and color, folder is created automatically. */
export class CreateAreaModal extends Modal {
	private readonly options: CreateAreaOptions;

	constructor(app: App, options: CreateAreaOptions) {
		super(app);
		this.options = options;
	}

	onOpen(): void {
		let submit = (): void => {};
		const shell = buildModalShell(this, {
			width: 'min(540px, 92vw)',
			icon: 'folder-plus',
			contextLabel: 'New tab',
			subLabel: 'Custom area',
			onPrimaryShortcut: () => submit(),
		});

		const { bodyEl, footerActionsEl } = shell;

		const hero = bodyEl.createDiv('ff-qe-hero');
		const nameInput = hero.createEl('input', {
			cls: 'ff-qe-hero-title-input is-create-hero',
			attr: { type: 'text', placeholder: 'Tab name (e.g. World)…', 'aria-label': 'Tab name' },
		});

		const grid = createPropertyGrid(bodyEl);
		const colorSlot = createPropertyRow(grid, { icon: 'palette', label: 'Tab color' });
		const colorWrap = colorSlot.createDiv('ff-prop-color-wrap');
		const colorInput = colorWrap.createEl('input', {
			cls: 'ff-prop-color-input',
			attr: { type: 'color', value: '#6366f1' },
		});
		colorInput.value = '#6366f1';
		const hexSpan = colorWrap.createSpan({ cls: 'ff-prop-color-hex', text: '#6366f1' });
		colorInput.addEventListener('input', () => {
			hexSpan.textContent = colorInput.value;
		});

		const slugPreview = createPropertyRow(grid, { icon: 'folder', label: 'Folder' });
		const slugText = slugPreview.createSpan({ cls: 'ff-prop-value is-readonly is-mono', text: 'new-area' });
		nameInput.addEventListener('input', () => {
			slugText.textContent = nameInput.value.trim() ? slugifyAreaName(nameInput.value.trim()) : 'new-area';
		});

		bodyEl.createDiv({
			cls: 'ff-modal-hint-box',
			text: 'The tab gets its own folder in the book. You can add column owners (Class: Arc) with “+ New owner”.',
		});

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Cancel', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());
		const createBtn = footerActionsEl.createEl('button', {
			text: 'Create (Shift+Enter)',
			cls: 'ff-modal-btn mod-cta',
			attr: { type: 'button' },
		});

		submit = (): void => {
			const name = nameInput.value.trim();
			if (!name) {
				new Notice('Enter a tab name.');
				nameInput.focus();
				return;
			}
			if (/[\\/:*?"<>|]/.test(name) || name.length > 40) {
				new Notice('Name cannot contain characters disallowed in folder names (max 40 characters).');
				return;
			}
			if (this.options.existingNames.some(existing => existing.toLowerCase() === name.toLowerCase())) {
				new Notice(`Tab “${name}” already exists.`);
				return;
			}
			this.options.onSubmit(name, colorInput.value);
			this.close();
		};
		nameInput.addEventListener('keydown', event => {
			if (event.key === 'Enter' && !event.shiftKey) {
				event.preventDefault();
				submit();
			}
		});
		createBtn.addEventListener('click', submit);
		nameInput.focus();
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
