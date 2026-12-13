import { App, Modal, Notice } from 'obsidian';
import { formatPodkolumnaEntry, parsePodkolumnyList } from '../../../../services/beatSectionsLogic';
import {
	buildModalShell,
	createModalSection,
	createPropertyGrid,
	createPropertyRow,
} from './ModalShell';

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

const HERO_KEYS = new Set(['title', 'nazwa', 'name', 'tytul']);

function iconForField(key: string): string {
	const k = key.toLowerCase();
	if (k === 'id') return 'fingerprint';
	if (k === 'act') return 'layers';
	if (k === 'order' || k === 'chapter' || k === 'column_order') return 'hash';
	if (k === 'kolor') return 'palette';
	if (k === 'stan' || k === 'status' || k === 'statuszrodla') return 'circle-dot';
	if (k === 'owner' || k === 'pov') return 'user';
	if (k === 'podkolumny' || k === 'subplot') return 'columns';
	if (k === 'storytension') return 'activity';
	if (k === 'storypacing') return 'gauge';
	if (k === 'range') return 'percent';
	if (k === 'etap') return 'flag';
	if (k === 'reveal_target' || k === 'beat') return 'milestone';
	if (k === 'kto_wie') return 'users';
	if (k === 'data') return 'calendar';
	return 'sliders-horizontal';
}

/** Kreator pliku — pola odpowiadają frontmatterowi wybranej klasy (styl zrzutu „Nowe zadanie"). */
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
		const inputs = new Map<string, HTMLInputElement | HTMLTextAreaElement>();
		let heroInput: HTMLInputElement | null = null;
		let submitFn: () => Promise<void> = async () => {};

		const shell = buildModalShell(this, {
			width: 'min(760px, 94vw)',
			modalClass: 'ff-pg-create-modal-shell',
			icon: 'file-plus-2',
			contextLabel: `Nowy ${this.options.className}`,
			subLabel: 'Kreator pliku',
			footerStatus: 'Nowy plik Markdown w projekcie',
			onPrimaryShortcut: () => { void submitFn(); },
		});

		const { bodyEl, footerActionsEl } = shell;

		const heroField = this.options.fields.find(f => HERO_KEYS.has(f.key.toLowerCase()) && f.type !== 'textarea');
		const gridFields = this.options.fields.filter(f => f !== heroField && f.type !== 'textarea');
		const areaFields = this.options.fields.filter(f => f !== heroField && f.type === 'textarea');

		if (heroField) {
			const heroWrap = bodyEl.createDiv('ff-qe-hero');
			heroInput = heroWrap.createEl('input', {
				cls: 'ff-qe-hero-title-input is-create-hero',
				attr: {
					type: 'text',
					placeholder: heroField.placeholder ?? heroField.label,
					'aria-label': heroField.label,
				},
			});
			heroInput.value = heroField.default === undefined || heroField.default === null ? '' : String(heroField.default);
			inputs.set(heroField.key, heroInput);
		}

		if (gridFields.length > 0) {
			const grid = createPropertyGrid(bodyEl);
			for (const field of gridFields) {
				const slot = createPropertyRow(grid, {
					icon: iconForField(field.key),
					label: field.label,
					hint: field.hint,
				});
				if (field.key === 'kolor') {
					const colorWrap = slot.createDiv('ff-prop-color-wrap');
					const colorInput = colorWrap.createEl('input', {
						cls: 'ff-prop-color-input',
						attr: { type: 'color' },
					});
					const defVal = field.default ? String(field.default) : '#6366f1';
					colorInput.value = /^#[0-9a-fA-F]{6}$/.test(defVal) ? defVal : '#6366f1';
					const hexSpan = colorWrap.createSpan({ cls: 'ff-prop-color-hex', text: colorInput.value });
					colorInput.addEventListener('input', () => {
						hexSpan.textContent = colorInput.value;
					});
					inputs.set(field.key, colorInput);
				} else {
					const input = slot.createEl('input', {
						cls: 'ff-modal-grid-input',
						attr: {
							type: field.type === 'number' ? 'number' : 'text',
							placeholder: field.placeholder ?? field.hint ?? (field.type === 'list' ? 'po przecinku' : 'Ustaw…'),
						},
					});
					input.value = field.default === undefined || field.default === null ? '' : String(field.default);
					inputs.set(field.key, input);
					if (!heroInput) heroInput = input;
				}
			}
		}

		for (const field of areaFields) {
			const sec = createModalSection(bodyEl, field.label.toUpperCase());
			const area = sec.sectionEl.createEl('textarea', {
				cls: 'ff-modal-narrative-area',
				attr: {
					rows: '3',
					placeholder: field.placeholder ?? field.hint ?? `Uzupełnij: ${field.label.toLowerCase()}…`,
				},
			});
			area.value = field.default === undefined || field.default === null ? '' : String(field.default);
			inputs.set(field.key, area);
		}

		const cancelBtn = footerActionsEl.createEl('button', {
			cls: 'ff-modal-btn',
			text: 'Anuluj',
			attr: { type: 'button' },
		});
		cancelBtn.addEventListener('click', () => this.close());

		const createBtn = footerActionsEl.createEl('button', {
			cls: 'ff-modal-btn mod-cta',
			text: 'Stwórz (Shift+Enter)',
			attr: { type: 'button' },
		});

		submitFn = async () => {
			const values: Record<string, string> = {};
			for (const field of this.options.fields) {
				const value = (inputs.get(field.key)?.value ?? '').trim();
				if (field.required && !value) {
					new Notice(`Uzupełnij pole „${field.label}".`);
					inputs.get(field.key)?.focus();
					return;
				}
				if (field.type === 'number' && value && !Number.isFinite(Number(value))) {
					new Notice(`Pole „${field.label}" musi być liczbą.`);
					inputs.get(field.key)?.focus();
					return;
				}
				values[field.key] = value;
			}

			createBtn.disabled = true;
			try {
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

				await this.app.vault.create(filePath, lines.join('\n'));
				new Notice(`Utworzono ${this.options.className}.`);
				this.options.onCreated(filePath);
				this.close();
			} catch (err) {
				new Notice(`Nie udało się utworzyć pliku: ${err instanceof Error ? err.message : String(err)}`);
				createBtn.disabled = false;
			}
		};

		createBtn.addEventListener('click', () => { void submitFn(); });
		if (heroInput) {
			heroInput.focus();
			heroInput.select();
		}
	}

	private quote(value: string): string {
		if (/^[\w\-. ]+$/.test(value)) return value;
		return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
