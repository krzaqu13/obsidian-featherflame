import { Notice, setIcon } from 'obsidian';
import {
	DEFAULT_ENTRY_CONFIDENCE,
	ENTRY_CONFIDENCE_LABELS,
	ENTRY_CONFIDENCE_ORDER,
	type EntryConfidence,
} from '../../../../models/EntryConfidence';
import { renderConfidenceIcon } from '../../../../ui/confidenceIcon';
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

/** Button "+ Add entry" + inline field with autosave. */
function renderAddEntryUI(
	container: HTMLElement,
	filePath: string,
	key: string,
	callbacks: EntryEditCallbacks,
): void {
	const addContainer = container.createDiv('ff-pg-add-entry-container');
	const addEntryBtn = addContainer.createEl('button', {
		cls: 'ff-pg-btn-add-entry',
		text: '+ Add entry',
		attr: { type: 'button' },
	});
	const formBox = addContainer.createDiv('ff-pg-inline-add-box is-hidden');
	const textarea = formBox.createEl('textarea', {
		cls: 'ff-pg-inline-textarea',
		attr: { placeholder: 'Describe the story event…', rows: '2' },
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
			console.error('FeatherFlame PlotGrid: could not add entry', err);
			new Notice('Could not add entry.');
		} finally {
			textarea.disabled = false;
		}
	});
}

/**
 * Editable list of entries for a single cell.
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
		renderEmptyEntries(box, options.emptyText ?? 'No entries', { filePath, key }, callbacks);
	} else {
		const list = box.createDiv('ff-pg-drawer-entry-list');
		values.forEach((val, idx) => {
			let status: EntryConfidence = options.statuses?.[idx] ?? DEFAULT_ENTRY_CONFIDENCE;
			const item = list.createDiv(`ff-pg-drawer-entry-item is-${status}`);
			const statusEl = item.createDiv({
				cls: `ff-pg-entry-status is-${status}`,
			});
			renderConfidenceIcon(statusEl, status);
			statusEl.setAttribute('title', `Confidence: ${ENTRY_CONFIDENCE_LABELS[status]} — click to change`);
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
						renderConfidenceIcon(statusEl, status);
						statusEl.setAttribute('title', `Confidence: ${ENTRY_CONFIDENCE_LABELS[status]} — click to change`);
					} catch (err) {
						console.error('FeatherFlame PlotGrid: could not change entry confidence', err);
						new Notice('Could not save entry confidence.');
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
				textEl.setAttribute('title', 'Click to edit');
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
						attr: { type: 'button', 'aria-label': 'Delete entry' },
					});
					setIcon(removeBtn, 'x');
					// Blur must not save text we are about to delete.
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
							console.error('FeatherFlame PlotGrid: could not delete entry', err);
							new Notice('Could not delete entry.');
							renderPreview(current);
						}
					});
				}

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
						console.error('FeatherFlame PlotGrid: could not edit entry', err);
						new Notice('Could not save entry.');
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
		renderEmptyEntries(section, options.emptyText ?? 'No entries', options.addTarget, callbacks);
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
		button.setAttribute('aria-label', anyOpen ? 'Collapse all' : 'Expand all');
		button.setAttribute('title', anyOpen ? 'Collapse all' : 'Expand all');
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
			attr: { type: 'button', 'aria-label': 'Collapse all' },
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
