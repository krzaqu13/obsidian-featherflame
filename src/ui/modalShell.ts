import { setIcon, type Modal } from 'obsidian';
import { closeActiveSelectMenus } from './select';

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

/** Usuwa/ukrywa wbudowane przyciski zamykania Obsidiana (`.modal-close-button`, `.modal-header-button`). */
function stripNativeModalChrome(modalEl: HTMLElement): void {
	const nativeEls = modalEl.querySelectorAll('.modal-close-button, .modal-header-button, .modal-header');
	nativeEls.forEach((el) => {
		if (!el.closest('.ff-modal-root')) {
			(el as HTMLElement).style.display = 'none';
		}
	});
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

	const origClose = modal.close.bind(modal);
	modal.close = () => {
		closeActiveSelectMenus();
		origClose();
	};

	stripNativeModalChrome(modalEl);
	requestAnimationFrame(() => stripNativeModalChrome(modalEl));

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
		attr: { type: 'button', 'aria-label': 'Close modal', title: 'Close (Esc)' },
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
			attr: { type: 'button', title: `Open file: ${options.footerPath}` },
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
