import { setIcon, type Modal } from 'obsidian';

export interface ModalHeaderButton {
	icon: string;
	label: string;
	onClick: (event: MouseEvent, btn: HTMLButtonElement) => void;
	active?: boolean;
	disabled?: boolean;
	cls?: string;
}

export interface ModalSegmentItem {
	id: string;
	label: string;
	icon?: string;
	color?: string;
	active?: boolean;
	onClick: () => void;
}

export interface ModalShellOptions {
	/** Szerokość modalu (np. 'min(920px, 94vw)' lub 'min(680px, 92vw)'). */
	width?: string;
	/** Dodatkowa klasa CSS na `modalEl`. */
	modalClass?: string;
	/** Ikona Lucide lub kropka koloru po lewej stronie breadcrumbs. */
	icon?: string;
	accentColor?: string;
	/** Krótka etykieta kontekstu (lewa strona breadcrumbs). */
	contextLabel: string;
	/** Opcjonalny drugi segment breadcrumbs (np. ID, podkolumna, Akt). */
	subLabel?: string;
	/** Styl managerowy (ikona-badge + mały eyebrow + większy tytuł, jak na zrzucie 3). */
	managerHeader?: {
		eyebrow: string;
		title: string;
	};
	/** Przełącznik segmentowy na środku/prawej stronie paska nagłówka. */
	segments?: ModalSegmentItem[];
	/** Dodatkowe przyciski ikonowe w nagłówku (przed przyciskiem zamknij). */
	headerActions?: ModalHeaderButton[];
	/** Ścieżka pliku do wyświetlenia w lewej części stopki (klikalna). */
	footerPath?: string;
	onOpenFooterPath?: () => void;
	/** Dodatkowy badge w lewej części stopki (np. „Zapisano automatycznie”). */
	footerStatus?: string;
	/** Obsługa skrótu Shift+Enter / Ctrl+Enter w całym oknie. */
	onPrimaryShortcut?: () => void;
}

export interface ModalShellRefs {
	headerEl: HTMLElement;
	bodyEl: HTMLElement;
	footerEl: HTMLElement;
	footerLeftEl: HTMLElement;
	footerActionsEl: HTMLElement;
	setFooterStatus: (text: string) => void;
	setSubLabel: (text: string) => void;
}

/**
 * Wspólna powłoka wyskakujących okien FeatherFlame:
 * - górny pasek z breadcrumbs / przyciskami ikonowymi i własnym X,
 * - przewijane ciało formularza / inspektora,
 * - przypięta stopka ze ścieżką pliku i akcjami.
 */
export function buildModalShell(modal: Modal, options: ModalShellOptions): ModalShellRefs {
	const { modalEl, contentEl } = modal;
	modalEl.addClass('ff-modal-container');
	if (options.modalClass) modalEl.addClass(options.modalClass);
	if (options.width) modalEl.style.width = options.width;

	contentEl.empty();
	contentEl.addClass('ff-modal-root');

	// 1. Nagłówek
	const headerEl = contentEl.createDiv(`ff-modal-header${options.managerHeader ? ' is-manager' : ''}`);
	const headerLeft = headerEl.createDiv('ff-modal-header-left');

	if (options.managerHeader) {
		const badge = headerLeft.createDiv('ff-modal-manager-badge');
		if (options.accentColor) badge.style.setProperty('--ff-modal-accent', options.accentColor);
		setIcon(badge, options.icon ?? 'layout-grid');
		const titles = headerLeft.createDiv('ff-modal-manager-titles');
		titles.createDiv({ cls: 'ff-modal-manager-eyebrow', text: options.managerHeader.eyebrow });
		titles.createDiv({ cls: 'ff-modal-manager-title', text: options.managerHeader.title });
	} else {
		const crumb = headerLeft.createDiv('ff-modal-crumb');
		if (options.accentColor) {
			const dot = crumb.createSpan('ff-modal-crumb-dot');
			dot.style.background = options.accentColor;
		} else if (options.icon) {
			const iconEl = crumb.createSpan('ff-modal-crumb-icon');
			setIcon(iconEl, options.icon);
		}
		crumb.createSpan({ cls: 'ff-modal-crumb-main', text: options.contextLabel });
		const sepEl = crumb.createSpan({ cls: 'ff-modal-crumb-sep', text: '›' });
		const subEl = crumb.createSpan({ cls: 'ff-modal-crumb-sub', text: options.subLabel ?? '' });
		if (!options.subLabel) {
			sepEl.addClass('is-hidden');
			subEl.addClass('is-hidden');
		}
		headerEl.dataset['hasSubEl'] = '1';
		(headerEl as HTMLElement & { __subRefs?: { sepEl: HTMLElement; subEl: HTMLElement } }).__subRefs = {
			sepEl,
			subEl,
		};
	}

	if (options.segments && options.segments.length > 0) {
		const segGroup = headerEl.createDiv('ff-modal-segments');
		for (const seg of options.segments) {
			const btn = segGroup.createEl('button', {
				cls: `ff-modal-seg-btn${seg.active ? ' is-active' : ''}`,
				attr: { type: 'button' },
			});
			if (seg.color) {
				const dot = btn.createSpan('ff-modal-seg-dot');
				dot.style.background = seg.color;
			} else if (seg.icon) {
				setIcon(btn.createSpan('ff-modal-seg-icon'), seg.icon);
			}
			btn.createSpan({ text: seg.label });
			btn.addEventListener('click', () => seg.onClick());
		}
	}

	const headerRight = headerEl.createDiv('ff-modal-header-right');
	if (options.headerActions) {
		for (const action of options.headerActions) {
			const btn = headerRight.createEl('button', {
				cls: `ff-modal-icon-btn${action.active ? ' is-active' : ''}${action.cls ? ` ${action.cls}` : ''}`,
				attr: {
					type: 'button',
					'aria-label': action.label,
					title: action.label,
				},
			});
			if (action.disabled) btn.disabled = true;
			setIcon(btn, action.icon);
			btn.addEventListener('click', (event) => action.onClick(event, btn));
		}
	}

	const closeBtn = headerRight.createEl('button', {
		cls: 'ff-modal-icon-btn is-close',
		attr: { type: 'button', 'aria-label': 'Zamknij okno', title: 'Zamknij (Esc)' },
	});
	setIcon(closeBtn, 'x');
	closeBtn.addEventListener('click', () => modal.close());

	// 2. Ciało
	const bodyEl = contentEl.createDiv('ff-modal-body');

	// 3. Stopka
	const footerEl = contentEl.createDiv('ff-modal-footer');
	const footerLeftEl = footerEl.createDiv('ff-modal-footer-left');

	if (options.footerPath) {
		const pathBtn = footerLeftEl.createEl('button', {
			cls: 'ff-modal-footer-path',
			attr: { type: 'button', title: `Otwórz plik: ${options.footerPath}` },
		});
		setIcon(pathBtn.createSpan('ff-modal-footer-path-icon'), 'file-text');
		pathBtn.createSpan({ cls: 'ff-modal-footer-path-text', text: options.footerPath });
		if (options.onOpenFooterPath) {
			pathBtn.addEventListener('click', () => options.onOpenFooterPath?.());
		} else {
			pathBtn.disabled = true;
		}
	}

	const statusBadge = footerLeftEl.createSpan({
		cls: `ff-modal-footer-status${options.footerStatus ? '' : ' is-hidden'}`,
		text: options.footerStatus ?? '',
	});

	const footerActionsEl = footerEl.createDiv('ff-modal-footer-actions');

	if (options.onPrimaryShortcut) {
		contentEl.addEventListener('keydown', (event: KeyboardEvent) => {
			if (event.key === 'Enter' && (event.shiftKey || event.ctrlKey || event.metaKey)) {
				event.preventDefault();
				event.stopPropagation();
				options.onPrimaryShortcut?.();
			}
		});
	}

	return {
		headerEl,
		bodyEl,
		footerEl,
		footerLeftEl,
		footerActionsEl,
		setFooterStatus: (text: string) => {
			statusBadge.textContent = text;
			statusBadge.toggleClass('is-hidden', !text);
		},
		setSubLabel: (text: string) => {
			const refs = (headerEl as HTMLElement & { __subRefs?: { sepEl: HTMLElement; subEl: HTMLElement } }).__subRefs;
			if (!refs) return;
			refs.subEl.textContent = text;
			refs.sepEl.toggleClass('is-hidden', !text);
			refs.subEl.toggleClass('is-hidden', !text);
		},
	};
}

export interface PropRowSpec {
	icon: string;
	label: string;
	hint?: string;
}

/**
 * Tworzy siatkę 2-kolumnową dla właściwości (wzorzec ze zrzutów TaskNotes).
 */
export function createPropertyGrid(container: HTMLElement): HTMLElement {
	return container.createDiv('ff-prop-grid');
}

/**
 * Pojedynczy wiersz właściwości: [ikona + etykieta] | [slot wartości].
 */
export function createPropertyRow(grid: HTMLElement, spec: PropRowSpec): HTMLElement {
	const row = grid.createDiv('ff-prop-row');
	const keyEl = row.createDiv('ff-prop-key');
	if (spec.hint) keyEl.setAttribute('title', spec.hint);
	setIcon(keyEl.createSpan('ff-prop-key-icon'), spec.icon);
	keyEl.createSpan({ cls: 'ff-prop-key-label', text: spec.label });
	return row.createDiv('ff-prop-val-slot');
}

/**
 * Sekcja z poziomą linią oddzielającą i nagłówkiem wielkimi literami (np. OPIS, WPISY 3).
 */
export function createModalSection(
	container: HTMLElement,
	title: string,
	options: {
		counter?: string | number;
		noDivider?: boolean;
		cls?: string;
	} = {},
): { sectionEl: HTMLElement; headEl: HTMLElement; actionsEl: HTMLElement } {
	if (!options.noDivider) {
		container.createDiv('ff-modal-divider');
	}
	const sectionEl = container.createDiv(`ff-modal-section${options.cls ? ` ${options.cls}` : ''}`);
	const headEl = sectionEl.createDiv('ff-modal-sec-head');
	const titleWrap = headEl.createDiv('ff-modal-sec-title-wrap');
	titleWrap.createSpan({ cls: 'ff-modal-sec-title', text: title });
	if (options.counter !== undefined && options.counter !== '') {
		titleWrap.createSpan({ cls: 'ff-modal-sec-counter', text: String(options.counter) });
	}
	const actionsEl = headEl.createDiv('ff-modal-sec-actions');
	return { sectionEl, headEl, actionsEl };
}

export interface InlinePropSaveOptions {
	value?: string | number | null;
	placeholder?: string;
	type?: 'text' | 'number' | 'color';
	readOnly?: boolean;
	mono?: boolean;
	onSave: (nextValue: string) => Promise<void> | void;
}

/**
 * Klikalna wartość tekstowa/liczbowa/kolorowa w wierszu siatki właściwości.
 */
export function renderInlinePropValue(slot: HTMLElement, opts: InlinePropSaveOptions): HTMLElement {
	const type = opts.type ?? 'text';
	let current = opts.value === undefined || opts.value === null ? '' : String(opts.value);

	if (type === 'color') {
		const wrap = slot.createDiv('ff-prop-color-wrap');
		const swatch = wrap.createEl('input', {
			cls: 'ff-prop-color-input',
			attr: { type: 'color' },
		});
		swatch.value = /^#[0-9a-fA-F]{6}$/.test(current) ? current : '#6366f1';
		const label = wrap.createSpan({ cls: 'ff-prop-color-hex', text: swatch.value });
		swatch.addEventListener('change', async () => {
			label.textContent = swatch.value;
			await opts.onSave(swatch.value);
		});
		return wrap;
	}

	const pill = slot.createDiv(
		`ff-prop-value${!current ? ' is-empty' : ''}${opts.readOnly ? ' is-readonly' : ' is-editable'}${opts.mono ? ' is-mono' : ''}`,
	);

	const drawRead = (): void => {
		pill.empty();
		pill.className = `ff-prop-value${!current ? ' is-empty' : ''}${opts.readOnly ? ' is-readonly' : ' is-editable'}${opts.mono ? ' is-mono' : ''}`;
		pill.textContent = current || opts.placeholder || 'Ustaw…';
		if (opts.readOnly) return;
		pill.setAttribute('title', 'Kliknij, aby edytować');
		pill.onclick = (e) => {
			e.stopPropagation();
			drawEdit();
		};
	};

	const drawEdit = (): void => {
		pill.empty();
		pill.onclick = null;
		pill.className = 'ff-prop-value is-editing';
		const input = pill.createEl('input', {
			cls: 'ff-prop-inline-input',
			attr: {
				type: type === 'number' ? 'number' : 'text',
				placeholder: opts.placeholder ?? '',
			},
		});
		input.value = current;

		let done = false;
		const commit = async (): Promise<void> => {
			if (done) return;
			done = true;
			const next = input.value.trim();
			if (next !== current) {
				await opts.onSave(next);
				current = next;
			}
			drawRead();
		};
		const cancel = (): void => {
			if (done) return;
			done = true;
			drawRead();
		};

		input.addEventListener('keydown', (e) => {
			e.stopPropagation();
			if (e.key === 'Enter') {
				e.preventDefault();
				void commit();
			} else if (e.key === 'Escape') {
				e.preventDefault();
				cancel();
			}
		});
		input.addEventListener('blur', () => { void commit(); });
		input.focus();
		input.select();
	};

	drawRead();
	return pill;
}

export interface PropSelectOption {
	value: string;
	label: string;
	dotColor?: string;
}

/**
 * Pigułka wyboru (dropdown) w wierszu właściwości (np. Status, Właściciel, Domyślna podkolumna).
 */
export function renderPropSelect(
	slot: HTMLElement,
	options: {
		value: string;
		choices: PropSelectOption[];
		emptyLabel?: string;
		allowEmpty?: boolean;
		onChange: (value: string) => Promise<void> | void;
	},
): HTMLElement {
	const wrap = slot.createDiv('ff-prop-select-wrap');
	const selected = options.choices.find(c => c.value === options.value);
	if (selected?.dotColor) {
		const dot = wrap.createSpan('ff-prop-select-dot');
		dot.style.background = selected.dotColor;
	}
	const select = wrap.createEl('select', { cls: 'ff-prop-select' });
	if (options.allowEmpty) {
		select.createEl('option', { text: options.emptyLabel ?? '— brak —', attr: { value: '' } });
	}
	for (const ch of options.choices) {
		select.createEl('option', { text: ch.label, attr: { value: ch.value } });
	}
	if (options.value && !options.choices.some(c => c.value === options.value)) {
		select.createEl('option', { text: options.value, attr: { value: options.value } });
	}
	select.value = options.value;

	const dotEl = wrap.querySelector('.ff-prop-select-dot') as HTMLElement | null;
	select.addEventListener('change', async () => {
		const nextChoice = options.choices.find(c => c.value === select.value);
		if (dotEl) {
			dotEl.style.background = nextChoice?.dotColor ?? 'transparent';
			dotEl.toggleClass('is-hidden', !nextChoice?.dotColor);
		}
		await options.onChange(select.value);
	});
	return wrap;
}

/**
 * Edytor wielolinijkowy w stylu sekcji OPIS ze zrzutu 1 — bez zbędnej ramki w spoczynku,
 * wyraźny fokus i auto-zapis po opuszczeniu pola lub Ctrl/Cmd+Enter.
 */
export function renderNarrativeTextarea(
	container: HTMLElement,
	options: {
		value?: string;
		placeholder?: string;
		rows?: number;
		readOnly?: boolean;
		onSave: (nextValue: string) => Promise<void> | void;
	},
): HTMLTextAreaElement {
	const initial = options.value ?? '';
	let saved = initial;

	const area = container.createEl('textarea', {
		cls: `ff-modal-narrative-area${!initial ? ' is-empty' : ''}`,
		attr: {
			rows: String(options.rows ?? 3),
			placeholder: options.placeholder ?? 'Dodaj opis…',
		},
	});
	area.value = initial;
	if (options.readOnly) {
		area.readOnly = true;
		return area;
	}

	const autoSize = (): void => {
		area.style.height = 'auto';
		area.style.height = `${Math.max(area.scrollHeight, (options.rows ?? 3) * 20 + 12)}px`;
	};
	requestAnimationFrame(autoSize);

	const commit = async (): Promise<void> => {
		const next = area.value.trim();
		area.toggleClass('is-empty', !next);
		if (next === saved.trim()) return;
		await options.onSave(next);
		saved = next;
	};

	area.addEventListener('input', () => {
		autoSize();
		area.toggleClass('is-empty', !area.value.trim());
	});
	area.addEventListener('blur', () => { void commit(); });
	area.addEventListener('keydown', (e) => {
		if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
			e.preventDefault();
			area.blur();
		}
	});
	return area;
}
