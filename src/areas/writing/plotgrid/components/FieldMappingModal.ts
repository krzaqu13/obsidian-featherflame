import { Modal, Notice } from 'obsidian';
import type { App } from 'obsidian';
import type {
	PlotGridColumnType,
	PlotGridFieldMapping,
	PlotGridMappingType,
	PlotGridTextMode,
} from '../../../../models/PlotGridMapping';
import type { SecretEventKind } from '../../../../models/Secret';
import { suggestBeatMappings } from '../../../../services/plotGridMappingLogic';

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

/** Edytor mapowań zapisywanych w pliku książki jako `plotgrid_field_map`. */
export class FieldMappingModal extends Modal {
	private readonly options: FieldMappingModalOptions;
	private draft: PlotGridFieldMapping[];
	private listEl!: HTMLElement;
	private saveBtn!: HTMLButtonElement;

	constructor(app: App, options: FieldMappingModalOptions) {
		super(app);
		this.options = options;
		this.draft = options.mappings.map(mapping => ({ ...mapping }));
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('ff-pg-create-modal');

		contentEl.createEl('h2', { text: 'Mapowanie pól książki' });
		contentEl.createDiv({
			cls: 'ff-pg-create-modal-desc',
			text: 'Pliki są źródłem prawdy. Wskaż pole z plików Beat i wybierz, czy ma trafić do komórki siatki, atrybutu wiersza (Beats/Inspektor) czy do sekretu. Mapowanie zapisuje się w pliku książki.',
		});

		const datalist = contentEl.createEl('datalist', { attr: { id: 'ff-pg-map-fields' } });
		for (const name of this.options.detectedFields) {
			datalist.createEl('option', { attr: { value: name } });
		}

		this.listEl = contentEl.createDiv('ff-pg-map-list');
		this.renderRows();

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');

		if (this.options.detectedFields.length > 0) {
			const suggestBtn = actions.createEl('button', {
				cls: 'ff-pg-action-btn',
				text: 'Zaproponuj mapowania',
				attr: { type: 'button', title: 'Automatycznie dopasuj wykryte pola z plików Beat' },
			});
			suggestBtn.addEventListener('click', () => {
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
			});
		}

		const addBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn',
			text: '+ Dodaj mapowanie',
			attr: { type: 'button' },
		});
		addBtn.addEventListener('click', () => {
			this.draft.push({ pole: '', typ: 'cell', cel: '' });
			this.renderRows();
		});

		const cancelBtn = actions.createEl('button', { text: 'Anuluj', attr: { type: 'button' } });
		cancelBtn.addEventListener('click', () => this.close());

		this.saveBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn mod-cta',
			text: 'Zapisz',
			attr: { type: 'button' },
		});
		this.saveBtn.addEventListener('click', () => void this.save());
	}

	private renderRows(): void {
		this.listEl.empty();
		if (this.draft.length === 0) {
			this.listEl.createDiv({
				cls: 'ff-pg-map-empty',
				text: this.options.detectedFields.length > 0
					? `Wykryto ${this.options.detectedFields.length} niezmapowanych pól w beatach. Użyj „Zaproponuj mapowania” albo dodaj mapowanie ręcznie.`
					: 'Brak mapowań. Dodaj pierwsze, aby połączyć pola swoich plików z siatką.',
			});
		}

		this.draft.forEach((mapping, index) => {
			const row = this.listEl.createDiv('ff-pg-map-row');
			const header = row.createDiv('ff-pg-map-row-head');
			header.createSpan({ cls: 'ff-pg-map-index', text: String(index + 1) });

			// Status pola: czy klucz istnieje w plikach, czy to stare mapowanie, czy nowy wpis.
			const statusEl = header.createSpan({ cls: 'ff-pg-map-status' });
			const refreshStatus = (): void => {
				const field = mapping.pole.trim();
				const detected = this.options.detectedFields.includes(field);
				const known = this.options.mappings.some(m => m.pole === field);
				statusEl.textContent = detected
					? 'Wykryte w plikach'
					: known
						? 'Istniejące mapowanie'
						: field
							? 'Nowe pole'
							: 'Uzupełnij pole';
				statusEl.className = `ff-pg-map-status${detected ? ' is-detected' : known ? ' is-known' : ' is-new'}`;
			};
			refreshStatus();

			const remove = header.createEl('button', {
				cls: 'ff-pg-map-remove',
				text: 'Usuń',
				attr: { type: 'button', 'aria-label': 'Usuń mapowanie' },
			});
			remove.addEventListener('click', () => {
				this.draft.splice(index, 1);
				this.renderRows();
			});

			// Źródło — lista wykrytych pól jako podpowiedź, ale dowolny tekst jest dozwolony.
			const fieldLabel = row.createEl('label', { cls: 'ff-pg-create-modal-field' });
			fieldLabel.createSpan({ text: 'Pole w pliku beatu' });
			const pole = fieldLabel.createEl('input', {
				cls: 'ff-pg-create-modal-input',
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

			// Typ mapowania
			const typeLabel = row.createEl('label', { cls: 'ff-pg-create-modal-field' });
			typeLabel.createSpan({ text: 'Typ' });
			const type = typeLabel.createEl('select', { cls: 'ff-pg-create-modal-input' });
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
				const targetLabel = row.createEl('label', { cls: 'ff-pg-create-modal-field' });
				targetLabel.createSpan({ text: 'Kolumna / komórka' });
				const target = targetLabel.createEl('select', { cls: 'ff-pg-create-modal-input' });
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

				const subLabel = row.createEl('label', { cls: 'ff-pg-create-modal-field' });
				subLabel.createSpan({ text: 'Podkolumna (opcjonalnie)' });
				const sub = subLabel.createEl('input', {
					cls: 'ff-pg-create-modal-input',
					attr: {
						type: 'text',
						placeholder: 'np. Izolacja',
						title: 'Zostaw puste, jeśli cel powyżej już wskazuje „kolumna → podkolumna".',
					},
				});
				sub.value = mapping.podkolumna ?? '';
				sub.addEventListener('input', () => {
					mapping.podkolumna = sub.value.trim() || undefined;
				});

				const modeLabel = row.createEl('label', { cls: 'ff-pg-create-modal-field' });
				modeLabel.createSpan({ text: 'Podział wieloliniowy' });
				const modeSel = modeLabel.createEl('select', { cls: 'ff-pg-create-modal-input' });
				for (const item of TEXT_MODES) {
					modeSel.createEl('option', { text: item.label, attr: { value: item.value } });
				}
				modeSel.value = mapping.trybTekstu ?? 'lines';
				modeSel.addEventListener('change', () => {
					mapping.trybTekstu = modeSel.value as PlotGridTextMode;
				});
			} else if (mapping.typ === 'attribute') {
				const labelField = row.createEl('label', { cls: 'ff-pg-create-modal-field' });
				labelField.createSpan({ text: 'Etykieta w tabeli Beats i inspektorze' });
				const labelInput = labelField.createEl('input', {
					cls: 'ff-pg-create-modal-input',
					attr: { type: 'text', placeholder: 'np. Faza / lokacja' },
				});
				labelInput.value = mapping.etykieta ?? mapping.pole;
				labelInput.addEventListener('input', () => {
					mapping.etykieta = labelInput.value.trim() || undefined;
				});

				const showCheck = row.createEl('label', { cls: 'ff-pg-create-modal-check' });
				const cb = showCheck.createEl('input', { attr: { type: 'checkbox' } });
				cb.checked = mapping.pokazWTabeli !== false;
				showCheck.createSpan({ text: 'Pokaż jako kolumnę w tabeli Beats' });
				cb.addEventListener('change', () => {
					mapping.pokazWTabeli = cb.checked;
				});
			} else if (mapping.typ === 'secret') {
				const targetLabel = row.createEl('label', { cls: 'ff-pg-create-modal-field' });
				targetLabel.createSpan({ text: 'Sekret' });
				const target = targetLabel.createEl('select', { cls: 'ff-pg-create-modal-input' });
				for (const secret of this.options.secrets) {
					target.createEl('option', { text: secret.label, attr: { value: secret.id } });
				}
				if (mapping.cel && !Array.from(target.options).some(option => option.value === mapping.cel)) {
					target.createEl('option', { text: mapping.cel, attr: { value: mapping.cel } });
				}
				target.value = mapping.cel || (target.options[0]?.value ?? '');
				mapping.cel = target.value;
				target.addEventListener('change', () => { mapping.cel = target.value; });

				const eventLabel = row.createEl('label', { cls: 'ff-pg-create-modal-field' });
				eventLabel.createSpan({ text: 'Rodzaj zdarzenia' });
				const event = eventLabel.createEl('select', { cls: 'ff-pg-create-modal-input' });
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
