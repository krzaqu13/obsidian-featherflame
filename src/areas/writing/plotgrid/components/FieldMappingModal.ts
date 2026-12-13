import { Modal, Notice, setIcon } from 'obsidian';
import type { App } from 'obsidian';
import type {
	PlotGridColumnType,
	PlotGridFieldMapping,
	PlotGridMappingType,
	PlotGridTextMode,
} from '../../../../models/PlotGridMapping';
import type { SecretEventKind } from '../../../../models/Secret';
import { suggestBeatMappings } from '../../../../services/plotGridMappingLogic';
import {
	buildModalShell,
	createPropertyGrid,
	createPropertyRow,
	type ModalHeaderButton,
	type ModalShellRefs,
} from './ModalShell';

export interface FieldMappingColumnOption {
	id: string;
	label: string;
	kind: PlotGridColumnType;
	subs: string[];
}

export interface FieldMappingSecretOption {
	id: string;
	label: string;
}

export interface FieldMappingModalOptions {
	mappings: PlotGridFieldMapping[];
	/** Niezmapowane klucze frontmattera wykryte w plikach beatu. */
	detectedFields: string[];
	columns: FieldMappingColumnOption[];
	secrets: FieldMappingSecretOption[];
	onSubmit: (mappings: PlotGridFieldMapping[]) => Promise<void>;
}

const TYPES: Array<{ value: PlotGridMappingType; label: string }> = [
	{ value: 'cell', label: 'Komórka siatki' },
	{ value: 'attribute', label: 'Atrybut beatu (tabela Beats i inspektor)' },
	{ value: 'secret', label: 'Zdarzenie sekretu' },
	{ value: 'ignore', label: 'Ignoruj' },
];

const EVENTS: Array<{ value: SecretEventKind; label: string }> = [
	{ value: 'zasiew', label: 'Zasiew' },
	{ value: 'czesciowo', label: 'Odsłona częściowa' },
	{ value: 'pelne', label: 'Odsłona pełna' },
	{ value: 'podwazenie', label: 'Podważenie' },
];

const TEXT_MODES: Array<{ value: PlotGridTextMode; label: string }> = [
	{ value: 'lines', label: 'Rozbij linie na osobne wpisy' },
	{ value: 'block', label: 'Zachowaj jako jeden blok tekstu' },
];

/** Edytor mapowań zapisywanych w pliku książki jako `plotgrid_field_map` (styl managera ze zrzutu 3). */
export class FieldMappingModal extends Modal {
	private readonly options: FieldMappingModalOptions;
	private draft: PlotGridFieldMapping[];
	private listEl!: HTMLElement;
	private statsEl!: HTMLElement;
	private saveBtn!: HTMLButtonElement;
	private shell!: ModalShellRefs;

	constructor(app: App, options: FieldMappingModalOptions) {
		super(app);
		this.options = options;
		this.draft = options.mappings.map(mapping => ({ ...mapping }));
	}

	onOpen(): void {
		const headerActions: ModalHeaderButton[] = [];
		if (this.options.detectedFields.length > 0) {
			headerActions.push({
				icon: 'wand-2',
				label: 'Zaproponuj mapowania automatycznie',
				onClick: () => this.suggestMappings(),
			});
		}
		headerActions.push({
			icon: 'plus',
			label: 'Dodaj mapowanie',
			onClick: () => {
				this.draft.push({ pole: '', typ: 'cell', cel: '' });
				this.renderRows();
			},
		});

		this.shell = buildModalShell(this, {
			width: 'min(920px, 95vw)',
			icon: 'waypoints',
			contextLabel: 'Mapowanie pól książki',
			managerHeader: {
				eyebrow: 'PLOTGRID · KONFIGURACJA',
				title: 'Mapowanie pól książki',
			},
			headerActions,
			footerStatus: 'Zapisuje się w pliku książki (plotgrid_field_map)',
			onPrimaryShortcut: () => { void this.save(); },
		});

		const { bodyEl, footerActionsEl } = this.shell;

		bodyEl.createDiv({
			cls: 'ff-modal-hint-box',
			text: 'Pliki są źródłem prawdy. Wskaż pole z plików Beat i wybierz, czy ma trafić do komórki siatki, atrybutu wiersza (Beats/Inspektor) czy do sekretu.',
		});

		// Pasek podsumowania i akcji w stylu zrzutu 3
		const toolbar = bodyEl.createDiv('ff-mgr-toolbar');
		this.statsEl = toolbar.createDiv('ff-mgr-stats');

		const toolbarBtns = toolbar.createDiv('ff-mgr-toolbar-actions');
		if (this.options.detectedFields.length > 0) {
			const suggestBtn = toolbarBtns.createEl('button', {
				cls: 'ff-modal-btn',
				text: 'Zaproponuj mapowania',
				attr: { type: 'button' },
			});
			suggestBtn.addEventListener('click', () => this.suggestMappings());
		}
		const addBtn = toolbarBtns.createEl('button', {
			cls: 'ff-modal-btn',
			text: '+ Dodaj mapowanie',
			attr: { type: 'button' },
		});
		addBtn.addEventListener('click', () => {
			this.draft.push({ pole: '', typ: 'cell', cel: '' });
			this.renderRows();
		});

		const datalist = bodyEl.createEl('datalist', { attr: { id: 'ff-pg-map-fields' } });
		for (const name of this.options.detectedFields) {
			datalist.createEl('option', { attr: { value: name } });
		}

		this.listEl = bodyEl.createDiv('ff-mgr-card-list');
		this.renderRows();

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Anuluj', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());

		this.saveBtn = footerActionsEl.createEl('button', {
			cls: 'ff-modal-btn mod-cta',
			text: 'Zapisz (Shift+Enter)',
			attr: { type: 'button' },
		});
		this.saveBtn.addEventListener('click', () => { void this.save(); });
	}

	private suggestMappings(): void {
		const suggestions = suggestBeatMappings(
			this.options.detectedFields,
			this.options.columns,
			this.draft,
		);
		if (suggestions.length === 0) {
			new Notice('Wszystkie wykryte pola są już ujęte w mapowaniu.');
			return;
		}
		this.draft.push(...suggestions);
		this.renderRows();
		new Notice(`Zaproponowano ${suggestions.length} mapowań. Sprawdź i kliknij „Zapisz”.`);
	}

	private renderStats(): void {
		this.statsEl.empty();
		const totalPill = this.statsEl.createSpan({ cls: 'ff-mgr-stat-pill' });
		totalPill.createSpan({ cls: 'ff-mgr-stat-label', text: 'Mapowania' });
		totalPill.createSpan({ cls: 'ff-mgr-stat-val', text: String(this.draft.length) });

		const detPill = this.statsEl.createSpan({
			cls: `ff-mgr-stat-pill${this.options.detectedFields.length > 0 ? ' is-accent' : ''}`,
		});
		detPill.createSpan({ cls: 'ff-mgr-stat-label', text: 'Wykryte w beatach' });
		detPill.createSpan({ cls: 'ff-mgr-stat-val', text: String(this.options.detectedFields.length) });
	}

	private renderRows(): void {
		this.renderStats();
		this.listEl.empty();
		if (this.draft.length === 0) {
			this.listEl.createDiv({
				cls: 'ff-pg-map-empty',
				text: this.options.detectedFields.length > 0
					? `Wykryto ${this.options.detectedFields.length} niezmapowanych pól w beatach. Użyj „Zaproponuj mapowania” albo dodaj mapowanie ręcznie.`
					: 'Brak mapowań. Dodaj pierwsze, aby połączyć pola swoich plików z siatką.',
			});
			return;
		}

		this.draft.forEach((mapping, index) => {
			const card = this.listEl.createDiv('ff-mgr-card');
			const header = card.createDiv('ff-mgr-card-head');
			const headLeft = header.createDiv('ff-mgr-card-head-left');
			headLeft.createSpan({ cls: 'ff-pg-map-index', text: `#${index + 1}` });

			const statusEl = headLeft.createSpan({ cls: 'ff-pg-map-status' });
			const refreshStatus = (): void => {
				const field = mapping.pole.trim();
				const detected = this.options.detectedFields.includes(field);
				const known = this.options.mappings.some(m => m.pole === field);
				statusEl.textContent = detected
					? 'Wykryte w plikach'
					: known
						? 'Istniejące'
						: field
							? 'Nowe pole'
							: 'Uzupełnij pole';
				statusEl.className = `ff-pg-map-status${detected ? ' is-detected' : known ? ' is-known' : ' is-new'}`;
			};
			refreshStatus();

			const remove = header.createEl('button', {
				cls: 'ff-modal-icon-btn is-danger',
				attr: { type: 'button', 'aria-label': 'Usuń mapowanie', title: 'Usuń mapowanie' },
			});
			setIcon(remove, 'trash-2');
			remove.addEventListener('click', () => {
				this.draft.splice(index, 1);
				this.renderRows();
			});

			const grid = createPropertyGrid(card);

			const poleSlot = createPropertyRow(grid, { icon: 'tag', label: 'Pole w beacie' });
			const pole = poleSlot.createEl('input', {
				cls: 'ff-modal-grid-input',
				attr: { type: 'text', list: 'ff-pg-map-fields', placeholder: 'np. WplywLukMerharina' },
			});
			pole.value = mapping.pole;
			pole.addEventListener('input', () => {
				mapping.pole = pole.value.trim();
				refreshStatus();
				if (mapping.typ === 'attribute' && !mapping.cel) {
					mapping.cel = mapping.pole;
				}
			});

			const typeSlot = createPropertyRow(grid, { icon: 'layers', label: 'Typ mapowania' });
			const type = typeSlot.createEl('select', { cls: 'ff-prop-select' });
			for (const item of TYPES) {
				type.createEl('option', { text: item.label, attr: { value: item.value } });
			}
			type.value = mapping.typ;
			type.addEventListener('change', () => {
				mapping.typ = type.value as PlotGridMappingType;
				if (mapping.typ === 'secret' && !mapping.zdarzenie) mapping.zdarzenie = 'zasiew';
				if (mapping.typ === 'attribute') {
					if (!mapping.cel && mapping.pole) mapping.cel = mapping.pole;
					if (mapping.pokazWTabeli === undefined) mapping.pokazWTabeli = true;
				}
				this.renderRows();
			});

			if (mapping.typ === 'cell') {
				const targetSlot = createPropertyRow(grid, { icon: 'columns', label: 'Kolumna / cel' });
				const target = targetSlot.createEl('select', { cls: 'ff-prop-select' });
				const current = mapping.cel;
				const groups = new Map<string, HTMLOptGroupElement>();
				const addTarget = (groupName: string, text: string, value: string): void => {
					let group = groups.get(groupName);
					if (!group) {
						group = target.createEl('optgroup', { attr: { label: groupName } });
						groups.set(groupName, group);
					}
					group.createEl('option', { text, attr: { value } });
				};
				const groupForKind = (kind: string): string =>
					kind === 'arc' ? 'Łuki' : kind === 'subplot' ? 'Wątki' : 'Mechaniki';
				for (const col of this.options.columns) {
					const groupName = groupForKind(col.kind);
					addTarget(groupName, col.label, `${col.kind}_${col.id}`);
					for (const sub of col.subs) {
						addTarget(groupName, `${col.label} → ${sub}`, `${col.kind}_${col.id}_${sub}`);
					}
				}
				if (current && !Array.from(target.options).some(option => option.value === current)) {
					addTarget('Inne', current, current);
				}
				for (const name of this.options.detectedFields) {
					if (!name || this.options.columns.some(col => col.id === name)) continue;
					const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pole';
					const optionVal = `mechanic_${id}`;
					if (!Array.from(target.options).some(option => option.value === optionVal)) {
						addTarget('Nowe kolumny', `Nowa kolumna: ${name}`, optionVal);
					}
				}
				target.value = current || (target.options[0]?.value ?? '');
				mapping.cel = target.value;
				target.addEventListener('change', () => { mapping.cel = target.value; });

				const subSlot = createPropertyRow(grid, { icon: 'corner-down-right', label: 'Podkolumna' });
				const sub = subSlot.createEl('input', {
					cls: 'ff-modal-grid-input',
					attr: {
						type: 'text',
						placeholder: 'opcjonalnie, np. Izolacja',
						title: 'Zostaw puste, jeśli cel powyżej już wskazuje „kolumna → podkolumna".',
					},
				});
				sub.value = mapping.podkolumna ?? '';
				sub.addEventListener('input', () => {
					mapping.podkolumna = sub.value.trim() || undefined;
				});

				const modeSlot = createPropertyRow(grid, { icon: 'align-left', label: 'Tryb tekstu' });
				const modeSel = modeSlot.createEl('select', { cls: 'ff-prop-select' });
				for (const item of TEXT_MODES) {
					modeSel.createEl('option', { text: item.label, attr: { value: item.value } });
				}
				modeSel.value = mapping.trybTekstu ?? 'lines';
				modeSel.addEventListener('change', () => {
					mapping.trybTekstu = modeSel.value as PlotGridTextMode;
				});
			} else if (mapping.typ === 'attribute') {
				const labelSlot = createPropertyRow(grid, { icon: 'type', label: 'Etykieta' });
				const labelInput = labelSlot.createEl('input', {
					cls: 'ff-modal-grid-input',
					attr: { type: 'text', placeholder: 'np. Faza / lokacja' },
				});
				labelInput.value = mapping.etykieta ?? mapping.pole;
				labelInput.addEventListener('input', () => {
					mapping.etykieta = labelInput.value.trim() || undefined;
				});

				const showSlot = createPropertyRow(grid, { icon: 'table', label: 'Tabela Beats' });
				const showCheck = showSlot.createEl('label', { cls: 'ff-pg-create-modal-check' });
				const cb = showCheck.createEl('input', { attr: { type: 'checkbox' } });
				cb.checked = mapping.pokazWTabeli !== false;
				showCheck.createSpan({ text: 'Pokaż jako kolumnę w tabeli' });
				cb.addEventListener('change', () => {
					mapping.pokazWTabeli = cb.checked;
				});
			} else if (mapping.typ === 'secret') {
				const targetSlot = createPropertyRow(grid, { icon: 'key', label: 'Sekret' });
				const target = targetSlot.createEl('select', { cls: 'ff-prop-select' });
				for (const secret of this.options.secrets) {
					target.createEl('option', { text: secret.label, attr: { value: secret.id } });
				}
				if (mapping.cel && !Array.from(target.options).some(option => option.value === mapping.cel)) {
					target.createEl('option', { text: mapping.cel, attr: { value: mapping.cel } });
				}
				target.value = mapping.cel || (target.options[0]?.value ?? '');
				mapping.cel = target.value;
				target.addEventListener('change', () => { mapping.cel = target.value; });

				const eventSlot = createPropertyRow(grid, { icon: 'sparkles', label: 'Zdarzenie' });
				const event = eventSlot.createEl('select', { cls: 'ff-prop-select' });
				for (const item of EVENTS) {
					event.createEl('option', { text: item.label, attr: { value: item.value } });
				}
				event.value = mapping.zdarzenie ?? 'zasiew';
				mapping.zdarzenie = event.value as SecretEventKind;
				event.addEventListener('change', () => { mapping.zdarzenie = event.value as SecretEventKind; });
			}
		});
	}

	private async save(): Promise<void> {
		for (const mapping of this.draft) {
			if (mapping.typ === 'attribute' && !mapping.cel.trim()) {
				mapping.cel = mapping.pole.trim();
			}
			const needsTarget = mapping.typ === 'cell' || mapping.typ === 'secret';
			if (!mapping.pole.trim() || (needsTarget && !mapping.cel.trim())) {
				new Notice('Każde mapowanie potrzebuje pola i celu (albo typu „Atrybut” / „Ignoruj").');
				return;
			}
		}
		this.saveBtn.disabled = true;
		try {
			await this.options.onSubmit(this.draft);
			this.close();
		} catch (error) {
			new Notice(`Nie udało się zapisać mapowań: ${error instanceof Error ? error.message : String(error)}`);
		} finally {
			this.saveBtn.disabled = false;
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
