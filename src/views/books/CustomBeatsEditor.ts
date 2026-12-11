import { setIcon } from 'obsidian';
import type { BeatDefinition } from '../../models/StoryBeats';

/**
 * Kreator i edytor własnych beatów dla trybu Custom.
 * Startuje pusty (bez przypisanych plików beatów) — użytkownik sam dodaje beaty,
 * ustawia ich nazwy, akty, opisy oraz kolejność (drag & drop lub przyciski góra/dół).
 */
export class CustomBeatsEditor {
	private beats: BeatDefinition[];
	private modelName: string;
	private onChange: (beats: BeatDefinition[], modelName: string) => void;
	private onSaveGlobal?: (modelName: string, beats: BeatDefinition[]) => Promise<void>;
	private containerEl: HTMLElement | null = null;
	private draggedIndex: number | null = null;

	constructor(
		beats: BeatDefinition[],
		modelName: string = 'Custom',
		onChange: (beats: BeatDefinition[], modelName: string) => void,
		onSaveGlobal?: (modelName: string, beats: BeatDefinition[]) => Promise<void>,
	) {
		this.beats = beats.map(beat => ({ ...beat }));
		this.modelName = modelName.trim() || 'Custom';
		this.onChange = onChange;
		this.onSaveGlobal = onSaveGlobal;
	}

	getBeats(): BeatDefinition[] {
		return this.beats;
	}

	getModelName(): string {
		return this.modelName;
	}

	private emitChange(): void {
		this.onChange(this.beats.map(beat => ({ ...beat })), this.modelName);
	}

	private moveBeat(fromIndex: number, toIndex: number): void {
		if (toIndex < 0 || toIndex >= this.beats.length || fromIndex === toIndex) return;
		const moved = this.beats.splice(fromIndex, 1)[0];
		if (!moved) return;
		this.beats.splice(toIndex, 0, moved);
		this.emitChange();
		if (this.containerEl) this.render(this.containerEl);
	}

	render(container: HTMLElement): void {
		this.containerEl = container;
		container.empty();
		container.addClass('feather-flame-custom-beats-editor');

		// 1. Nazwa modelu Beatów
		const nameSection = container.createDiv('feather-flame-custom-model-name-row');
		const nameLabel = nameSection.createEl('label', { cls: 'feather-flame-model-name-label' });
		setIcon(nameLabel.createSpan('feather-flame-icon-span'), 'tag');
		nameLabel.createSpan({ text: 'Nazwa Beat Modelu:' });

		const nameInput = nameSection.createEl('input', {
			type: 'text',
			cls: 'feather-flame-model-name-input',
			value: this.modelName,
			placeholder: 'Wpisz nazwę Beat Modelu (np. Moja struktura)...',
		});
		nameInput.oninput = () => {
			this.modelName = nameInput.value.trim() || 'Custom';
			this.emitChange();
		};

		// 2. Header listy z przyciskami
		const header = container.createDiv('feather-flame-custom-beats-header');
		const headerLeft = header.createDiv('feather-flame-custom-beats-title-wrap');
		setIcon(headerLeft.createSpan('feather-flame-custom-beats-icon'), 'list-ordered');
		headerLeft.createEl('strong', { text: `Własne beaty (${this.beats.length})` });

		const headerActions = header.createDiv('feather-flame-custom-beats-header-actions');

		if (this.onSaveGlobal) {
			const saveGlobalBtn = headerActions.createEl('button', {
				cls: 'feather-flame-btn-save-global',
				text: 'Zapisz Beat Model w wtyczce',
				attr: {
					type: 'button',
					title: 'Zapisuje ten model do ustawień wtyczki — będzie dostępny we wszystkich książkach',
				},
			});
			saveGlobalBtn.disabled = this.beats.length === 0;
			setIcon(saveGlobalBtn.createSpan('feather-flame-icon-span-btn'), 'bookmark');
			saveGlobalBtn.onclick = async () => {
				if (this.beats.length === 0) return;
				saveGlobalBtn.disabled = true;
				try {
					await this.onSaveGlobal!(this.modelName, this.beats);
				} finally {
					saveGlobalBtn.disabled = this.beats.length === 0;
				}
			};
		}

		const addBtn = headerActions.createEl('button', {
			cls: 'mod-cta feather-flame-btn-add-beat',
			text: '+ Dodaj beat',
			attr: { type: 'button' },
		});
		addBtn.onclick = () => {
			const lastAct = this.beats.length > 0 ? this.beats[this.beats.length - 1]!.act : 1;
			this.beats.push({
				name: `Nowy beat ${this.beats.length + 1}`,
				act: lastAct,
				purpose: '',
			});
			this.emitChange();
			this.render(container);
		};

		if (this.beats.length === 0) {
			const empty = container.createDiv('feather-flame-empty-state');
			empty.createEl('p', {
				text: 'Brak zdefiniowanych beatów — opcja Custom nie narzuca żadnych plików. Kliknij „+ Dodaj beat”, aby utworzyć własną strukturę (lub zostaw pustą i dodaj pliki później).',
			});
			return;
		}

		// 3. Lista beatów z Drag & Drop oraz przyciskami góra/dół
		const list = container.createDiv('feather-flame-custom-beats-list');

		this.beats.forEach((beat, index) => {
			const itemEl = list.createDiv('feather-flame-custom-beat-item');
			itemEl.setAttribute('draggable', 'true');

			itemEl.ondragstart = (e) => {
				this.draggedIndex = index;
				itemEl.addClass('is-dragging');
				if (e.dataTransfer) {
					e.dataTransfer.effectAllowed = 'move';
					e.dataTransfer.setData('text/plain', String(index));
				}
			};

			itemEl.ondragend = () => {
				this.draggedIndex = null;
				itemEl.removeClass('is-dragging');
				list.querySelectorAll('.feather-flame-custom-beat-item').forEach(el => el.removeClass('drag-over'));
			};

			itemEl.ondragover = (e) => {
				e.preventDefault();
				if (this.draggedIndex !== null && this.draggedIndex !== index) {
					itemEl.addClass('drag-over');
				}
			};

			itemEl.ondragleave = () => {
				itemEl.removeClass('drag-over');
			};

			itemEl.ondrop = (e) => {
				e.preventDefault();
				itemEl.removeClass('drag-over');
				if (this.draggedIndex !== null && this.draggedIndex !== index) {
					const from = this.draggedIndex;
					this.draggedIndex = null;
					this.moveBeat(from, index);
				}
			};

			const leftControls = itemEl.createDiv('feather-flame-beat-left-controls');
			const dragHandle = leftControls.createSpan('feather-flame-drag-handle');
			setIcon(dragHandle, 'grip-vertical');
			dragHandle.setAttribute('title', 'Przeciągnij, aby zmienić kolejność');

			leftControls.createSpan({ cls: 'feather-flame-beat-num-badge', text: `#${index + 1}` });

			const actSelect = leftControls.createEl('select', { cls: 'feather-flame-beat-act-select' });
			const maxAct = Math.max(5, beat.act || 1);
			for (let a = 1; a <= maxAct; a++) {
				const opt = actSelect.createEl('option', { value: String(a), text: `Akt ${a}` });
				if (beat.act === a) opt.selected = true;
			}
			actSelect.onchange = () => {
				beat.act = parseInt(actSelect.value, 10) || 1;
				this.emitChange();
			};

			const bodyEl = itemEl.createDiv('feather-flame-beat-item-body');
			const nameInput = bodyEl.createEl('input', {
				type: 'text',
				cls: 'feather-flame-beat-name-input',
				value: beat.name,
				placeholder: 'Nazwa beatu...',
			});
			nameInput.oninput = () => {
				beat.name = nameInput.value;
				this.emitChange();
			};

			const purposeInput = bodyEl.createEl('input', {
				type: 'text',
				cls: 'feather-flame-beat-purpose-input',
				value: beat.purpose || '',
				placeholder: 'Cel / funkcja beatu w fabule (opcjonalnie)...',
			});
			purposeInput.oninput = () => {
				beat.purpose = purposeInput.value;
				this.emitChange();
			};

			const rightActions = itemEl.createDiv('feather-flame-beat-right-actions');

			const upBtn = rightActions.createEl('button', {
				cls: 'feather-flame-icon-btn',
				attr: { type: 'button', title: 'Przesuń wyżej' },
			});
			upBtn.disabled = index === 0;
			setIcon(upBtn, 'arrow-up');
			upBtn.onclick = () => this.moveBeat(index, index - 1);

			const downBtn = rightActions.createEl('button', {
				cls: 'feather-flame-icon-btn',
				attr: { type: 'button', title: 'Przesuń niżej' },
			});
			downBtn.disabled = index === this.beats.length - 1;
			setIcon(downBtn, 'arrow-down');
			downBtn.onclick = () => this.moveBeat(index, index + 1);

			const deleteBtn = rightActions.createEl('button', {
				cls: 'mod-warning feather-flame-icon-btn',
				attr: { type: 'button', title: 'Usuń beat' },
			});
			setIcon(deleteBtn, 'trash-2');
			deleteBtn.onclick = () => {
				this.beats.splice(index, 1);
				this.emitChange();
				this.render(container);
			};
		});
	}
}
