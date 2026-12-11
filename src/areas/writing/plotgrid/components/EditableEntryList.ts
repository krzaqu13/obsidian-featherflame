import { Notice, setIcon } from 'obsidian';
import {
	DEFAULT_ENTRY_CONFIDENCE,
	ENTRY_CONFIDENCE_LABELS,
	ENTRY_CONFIDENCE_ORDER,
	ENTRY_CONFIDENCE_SHORT,
	type EntryConfidence,
} from '../../../../models/EntryConfidence';
import { renderCellEntriesInteractive } from './CellEntryRenderer';

export interface EntryEditCallbacks {
	onAddEntry?: (beatFilePath: string, key: string, value: string) => Promise<void>;
	onEditEntry?: (beatFilePath: string, key: string, index: number, value: string) => Promise<void>;
	onDeleteEntry?: (beatFilePath: string, key: string, index: number) => Promise<void>;
	onSetStatus?: (beatFilePath: string, key: string, index: number, status: EntryConfidence) => Promise<void>;
}

export interface EntryListOptions {
	emptyText?: string;
	/** Cel dodania wpisu, gdy nie ma jeszcze żadnych wpisów do wyświetlenia. */
	addTarget?: { filePath: string; key: string };
	/** Grupy można zwijać (domyślnie tak, gdy jest ich więcej niż jedna). */
	collapsible?: boolean;
	/** Poziomy pewności wpisów — dodają klikalną etykietę przy każdym wpisie. */
	statuses?: EntryConfidence[];
	/** Element nagłówka, w którym ma się znaleźć przycisk zwiń/rozwiń wszystkie. */
	headerEl?: HTMLElement;
	/** Maksymalna liczba linii tekstu do wyświetlenia przed ucięciem (domyślnie bez limitu). */
	maxLines?: number;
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
		statuses?: EntryConfidence[];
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
			let status: EntryConfidence = options.statuses?.[idx] ?? DEFAULT_ENTRY_CONFIDENCE;
			const item = list.createDiv(`ff-pg-drawer-entry-item is-${status}`);
			const statusEl = item.createDiv({
				cls: `ff-pg-entry-status is-${status}`,
				text: ENTRY_CONFIDENCE_SHORT[status],
			});
			statusEl.setAttribute('title', `Pewność: ${ENTRY_CONFIDENCE_LABELS[status]} — kliknij, aby zmienić`);
			if (callbacks.onSetStatus) {
				statusEl.addClass('is-clickable');
				statusEl.addEventListener('click', async (event) => {
					event.stopPropagation();
					const next = ENTRY_CONFIDENCE_ORDER[
						(ENTRY_CONFIDENCE_ORDER.indexOf(status) + 1) % ENTRY_CONFIDENCE_ORDER.length
					]!;
					try {
						await callbacks.onSetStatus?.(filePath, key, idx, next);
						status = next;
						statusEl.className = `ff-pg-entry-status is-${status} is-clickable`;
						statusEl.textContent = ENTRY_CONFIDENCE_SHORT[status];
						statusEl.setAttribute('title', `Pewność: ${ENTRY_CONFIDENCE_LABELS[status]} — kliknij, aby zmienić`);
					} catch (err) {
						console.error('FeatherFlame PlotGrid: nie udało się zmienić pewności wpisu', err);
						new Notice('Nie udało się zapisać pewności wpisu.');
					}
				});
			}

			const textEl = item.createDiv({ cls: 'ff-pg-entry-text', text: val });

			const renderPreview = (next: string): void => {
				textEl.removeClass('is-editing');
				textEl.removeClass('is-expanded');
				textEl.toggleClass('is-clickable', !!callbacks.onEditEntry);

				renderCellEntriesInteractive(
					textEl,
					[next],
					'',
					options.maxLines ?? Number.MAX_SAFE_INTEGER,
					false,
					[status],
					callbacks.onEditEntry ? () => startEdit(next) : undefined,
				);

				if (!callbacks.onEditEntry) return;
				textEl.setAttribute('title', 'Kliknij, aby edytować');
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

	const visibleGroups = groups
		.map(group => ({ group, items: group.items.filter(item => item.values.length > 0) }))
		.filter(entry => entry.items.length > 0);

	if (visibleGroups.length === 0) {
		renderEmptyEntries(section, options.emptyText ?? 'Brak wpisów', options.addTarget, callbacks);
		return section;
	}

	interface GroupView {
		el: HTMLElement;
		body: HTMLElement;
		chevron: HTMLElement;
		collapsed: boolean;
	}

	const groupViews: GroupView[] = [];
	const refreshAllButton = (button: HTMLButtonElement): void => {
		const anyOpen = groupViews.some(view => !view.collapsed);
		setIcon(button, anyOpen ? 'chevrons-up' : 'chevrons-down');
		button.setAttribute('aria-label', anyOpen ? 'Zwiń wszystkie' : 'Rozwiń wszystkie');
		button.setAttribute('title', anyOpen ? 'Zwiń wszystkie' : 'Rozwiń wszystkie');
	};

	const setCollapsed = (view: GroupView, collapsed: boolean, button: HTMLButtonElement | null): void => {
		view.collapsed = collapsed;
		view.el.toggleClass('is-collapsed', collapsed);
		setIcon(view.chevron, collapsed ? 'chevron-right' : 'chevron-down');
		if (button) refreshAllButton(button);
	};

	if (options.collapsible !== false && visibleGroups.length > 1) {
		const header = options.headerEl ?? section.createDiv('ff-pg-entry-groups-toolbar');
		if (options.headerEl) options.headerEl.addClass('ff-pg-drawer-section-title-with-action');
		const toggleAll = header.createEl('button', {
			cls: 'ff-pg-btn-collapse-all',
			attr: { type: 'button', 'aria-label': 'Zwiń wszystkie' },
		});
		toggleAll.addEventListener('click', (event: MouseEvent) => {
			event.stopPropagation();
			const collapse = groupViews.some(view => !view.collapsed);
			for (const view of groupViews) setCollapsed(view, collapse, toggleAll);
		});
		refreshAllButton(toggleAll);

		visibleGroups.forEach((entry) => {
			const groupEl = section.createDiv('ff-pg-entry-group');
			const header = groupEl.createDiv({ cls: 'ff-pg-entry-group-header' });
			const chevron = header.createSpan({ cls: 'ff-pg-entry-group-chevron' });
			header.createSpan({ cls: 'ff-pg-entry-group-title', text: entry.group.title });
			const body = groupEl.createDiv('ff-pg-entry-group-body');

			for (const item of entry.items) {
				if (item.label) {
					body.createDiv({ cls: 'ff-pg-entry-sublabel', text: item.label });
				}
				renderEditableEntryList(body, item.filePath, item.key, item.values, callbacks, {
					statuses: item.statuses,
					maxLines: options.maxLines,
				});
			}

			const view: GroupView = { el: groupEl, body, chevron, collapsed: false };
			groupViews.push(view);
			header.addEventListener('click', () => setCollapsed(view, !view.collapsed, toggleAll));
			// Domyślnie zwinięte są wszystkie grupy.
			setCollapsed(view, true, toggleAll);
		});
	} else {
		for (const entry of visibleGroups) {
			const groupEl = section.createDiv('ff-pg-entry-group');
			groupEl.createDiv({ cls: 'ff-pg-entry-group-title', text: entry.group.title });
			for (const item of entry.items) {
				if (item.label) {
					groupEl.createDiv({ cls: 'ff-pg-entry-sublabel', text: item.label });
				}
				renderEditableEntryList(groupEl, item.filePath, item.key, item.values, callbacks, {
					statuses: item.statuses,
					maxLines: options.maxLines,
				});
			}
		}
	}

	return section;
}
