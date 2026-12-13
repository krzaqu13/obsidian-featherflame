import { App, Modal, Notice } from 'obsidian';
import { slugifyAreaName } from '../tabRegistry';
import {
	buildModalShell,
	createPropertyGrid,
	createPropertyRow,
} from './ModalShell';

export { slugifyAreaName };

export interface CreateAreaOptions {
	existingNames: string[];
	onSubmit: (name: string, color: string) => void;
}

/** Kreator własnej zakładki — nazwa i kolor, folder powstaje automatycznie. */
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
			contextLabel: 'Nowa zakładka',
			subLabel: 'Własny obszar',
			onPrimaryShortcut: () => submit(),
		});

		const { bodyEl, footerActionsEl } = shell;

		const hero = bodyEl.createDiv('ff-qe-hero');
		const nameInput = hero.createEl('input', {
			cls: 'ff-qe-hero-title-input is-create-hero',
			attr: { type: 'text', placeholder: 'Nazwa zakładki (np. Świat)…', 'aria-label': 'Nazwa zakładki' },
		});

		const grid = createPropertyGrid(bodyEl);
		const colorSlot = createPropertyRow(grid, { icon: 'palette', label: 'Kolor zakładki' });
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
		const slugText = slugPreview.createSpan({ cls: 'ff-prop-value is-readonly is-mono', text: 'nowy-obszar' });
		nameInput.addEventListener('input', () => {
			slugText.textContent = nameInput.value.trim() ? slugifyAreaName(nameInput.value.trim()) : 'nowy-obszar';
		});

		bodyEl.createDiv({
			cls: 'ff-modal-hint-box',
			text: 'Zakładka dostaje własny folder w książce. Właścicieli (Class: Arc) dodasz przyciskiem „+ Nowy właściciel".',
		});

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Anuluj', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());
		const createBtn = footerActionsEl.createEl('button', {
			text: 'Stwórz (Shift+Enter)',
			cls: 'ff-modal-btn mod-cta',
			attr: { type: 'button' },
		});

		submit = (): void => {
			const name = nameInput.value.trim();
			if (!name) {
				new Notice('Podaj nazwę zakładki.');
				nameInput.focus();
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
