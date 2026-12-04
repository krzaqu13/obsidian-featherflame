import { Notice, setIcon } from 'obsidian';

export interface EntryEditCallbacks {
	onAddEntry?: (beatFilePath: string, key: string, value: string) => Promise<void>;
	onEditEntry?: (beatFilePath: string, key: string, index: number, value: string) => Promise<void>;
	onDeleteEntry?: (beatFilePath: string, key: string, index: number) => Promise<void>;
}

export interface EntryListOptions {
	emptyText?: string;
	/** Cel dodania wpisu, gdy nie ma jeszcze żadnych wpisów do wyświetlenia. */
	addTarget?: { filePath: string; key: string };
}

/** Pojedyncza grupa wpisów (np. wiersz beatu lub zakres kolumny). */
export interface EntryGroupSpec {
	title: string;
	items: Array<{
		/** Opcjonalny podtytuł, np. nazwa podkolumny. */
		label?: string;
		filePath: string;
		/** Klucz frontmattera komórki (cellKey). */
		key: string;
		values: string[];
	}>;
}

/** Pusty stan z ikoną i przyciskiem dodania wpisu. */
function renderEmptyEntries(
	container: HTMLElement,
	text: string,
	target: { filePath: string; key: string } | undefined,
	callbacks: EntryEditCallbacks,
): void {
	const empty = container.createDiv('ff-pg-empty-entries');
	const row = empty.createDiv('ff-pg-empty-entries-row');
	const icon = row.createSpan('ff-pg-empty-entries-icon');
	setIcon(icon, 'inbox');
	row.createSpan({ text });

	if (target && callbacks.onAddEntry) {
		renderAddEntryUI(empty, target.filePath, target.key, callbacks);
	}
}

/** Przycisk „Dodaj wpis" + inline pole z autosave (bez przycisków Zapisz/Anuluj). */
function renderAddEntryUI(
	container: HTMLElement,
	filePath: string,
	key: string,
	callbacks: EntryEditCallbacks,
): void {
	const addContainer = container.createDiv('ff-pg-add-entry-container');
	const addEntryBtn = addContainer.createEl('button', {
		cls: 'ff-pg-btn-add-entry',
		text: '+ Dodaj wpis',
		attr: { type: 'button' },
	});
	const formBox = addContainer.createDiv('ff-pg-inline-add-box is-hidden');
	const textarea = formBox.createEl('textarea', {
		cls: 'ff-pg-inline-textarea',
		attr: { placeholder: 'Wpisz treść zdarzenia fabularnego…', rows: '2' },
	});

	const close = (): void => {
		formBox.addClass('is-hidden');
		addEntryBtn.removeClass('is-hidden');
		textarea.value = '';
	};

	addEntryBtn.addEventListener('click', (e) => {
		e.stopPropagation();
		addEntryBtn.addClass('is-hidden');
		formBox.removeClass('is-hidden');
		textarea.focus();
	});

	textarea.addEventListener('keydown', (e) => {
		e.stopPropagation();
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			textarea.blur();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			close();
		}
	});

	textarea.addEventListener('blur', async () => {
		const trimmed = textarea.value.trim();
		if (!trimmed) {
			close();
			return;
		}
		textarea.disabled = true;
		try {
			await callbacks.onAddEntry?.(filePath, key, trimmed);
			close();
		} catch (err) {
			console.error('FeatherFlame PlotGrid: nie udało się dodać wpisu', err);
			new Notice('Nie udało się dodać wpisu.');
		} finally {
			textarea.disabled = false;
		}
	});
}

/**
 * Edytowalna lista wpisów jednej komórki. Wpisów nie opatrywamy ikonkami —
 * kliknięcie tekstu otwiera edycję z autosave, a iks w rogu pola usuwa wpis.
 */
export function renderEditableEntryList(
	container: HTMLElement,
	filePath: string,
	key: string,
	values: string[],
	callbacks: EntryEditCallbacks,
	options: EntryListOptions = {},
): HTMLElement {
	const box = container.createDiv('ff-pg-entry-edit-list');

	if (values.length === 0) {
		renderEmptyEntries(box, options.emptyText ?? 'Brak wpisów', { filePath, key }, callbacks);
	} else {
		const list = box.createDiv('ff-pg-drawer-entry-list');
		values.forEach((val, idx) => {
			const item = list.createDiv('ff-pg-drawer-entry-item');
			const textEl = item.createDiv({ cls: 'ff-pg-entry-text', text: val });

			const renderPreview = (next: string): void => {
				textEl.empty();
				textEl.removeClass('is-editing');
				textEl.toggleClass('is-clickable', !!callbacks.onEditEntry);
				textEl.textContent = next;
				if (!callbacks.onEditEntry) return;
				textEl.setAttribute('title', 'Kliknij, aby edytować');
				textEl.addEventListener('click', (e) => {
					e.stopPropagation();
					startEdit(next);
				}, { once: true });
			};

			const startEdit = (current: string): void => {
				textEl.empty();
				textEl.addClass('is-editing');
				textEl.removeAttribute('title');
				let cancelled = false;
				let done = false;

				if (callbacks.onDeleteEntry) {
					const removeBtn = textEl.createEl('button', {
						cls: 'ff-pg-entry-remove-btn',
						attr: { type: 'button', 'aria-label': 'Usuń wpis' },
					});
					setIcon(removeBtn, 'x');
					// Blur wpisu nie może zapisać tekstu, który zaraz usuwamy.
					removeBtn.addEventListener('mousedown', (e) => {
						e.preventDefault();
						cancelled = true;
					});
					removeBtn.addEventListener('click', async (e) => {
						e.stopPropagation();
						e.preventDefault();
						cancelled = true;
						textEl.removeClass('is-editing');
						try {
							await callbacks.onDeleteEntry?.(filePath, key, idx);
							item.remove();
						} catch (err) {
							console.error('FeatherFlame PlotGrid: nie udało się usunąć wpisu', err);
							new Notice('Nie udało się usunąć wpisu.');
							renderPreview(current);
						}
					});
				}

				// Edycja w miejscu — ten sam wygląd i rozmiar wiersza co przy podglądzie.
				// Ramka rośnie wraz z tekstem, dokładnie jak przy edycji atrybutów.
				const editor = textEl.createDiv({
					cls: 'ff-pg-entry-editor',
					attr: { contenteditable: 'plaintext-only', spellcheck: 'false' },
				});
				editor.textContent = current;

				const commit = async (): Promise<void> => {
					if (cancelled || done) return;
					done = true;
					const next = (editor.textContent ?? '').trim();
					if (!next || next === current) {
						renderPreview(current);
						return;
					}
					editor.setAttribute('contenteditable', 'false');
					try {
						await callbacks.onEditEntry?.(filePath, key, idx, next);
						renderPreview(next);
					} catch (err) {
						console.error('FeatherFlame PlotGrid: nie udało się edytować wpisu', err);
						new Notice('Nie udało się zapisać wpisu.');
						renderPreview(current);
					}
				};

				editor.addEventListener('keydown', (e) => {
					e.stopPropagation();
					if (e.key === 'Enter' && !e.shiftKey) {
						e.preventDefault();
						editor.blur();
					} else if (e.key === 'Escape') {
						e.preventDefault();
						cancelled = true;
						done = true;
						editor.setAttribute('contenteditable', 'false');
						renderPreview(current);
					}
				});
				editor.addEventListener('blur', () => { void commit(); });
				editor.focus();
				const range = document.createRange();
				range.selectNodeContents(editor);
				const selection = window.getSelection();
				selection?.removeAllRanges();
				selection?.addRange(range);
			};

			renderPreview(val);
		});

		if (callbacks.onAddEntry) {
			renderAddEntryUI(box, filePath, key, callbacks);
		}
	}

	return box;
}

/**
 * Renderuje zestaw grup wpisów z nagłówkami — używane m.in. dla wpisów
 * w wierszu beatu oraz wpisów w zakresie kolumny/podkolumny.
 */
export function renderEntryGroups(
	container: HTMLElement,
	groups: EntryGroupSpec[],
	callbacks: EntryEditCallbacks,
	options: EntryListOptions = {},
): HTMLElement {
	const section = container.createDiv('ff-pg-entry-groups');

	const hasEntries = groups.some(g => g.items.some(i => i.values.length > 0));
	if (!hasEntries) {
		renderEmptyEntries(section, options.emptyText ?? 'Brak wpisów', options.addTarget, callbacks);
		return section;
	}

	for (const group of groups) {
		const visibleItems = group.items.filter(i => i.values.length > 0);
		if (visibleItems.length === 0) continue;

		const groupEl = section.createDiv('ff-pg-entry-group');
		groupEl.createDiv({ cls: 'ff-pg-entry-group-title', text: group.title });
		for (const item of visibleItems) {
			if (item.label) {
				groupEl.createDiv({ cls: 'ff-pg-entry-sublabel', text: item.label });
			}
			renderEditableEntryList(groupEl, item.filePath, item.key, item.values, callbacks);
		}
	}

	return section;
}
