import { setIcon } from 'obsidian';

export type ButtonKind = 'modal' | 'modal-sec' | 'pg-action' | 'base';
export type ButtonVariant = 'default' | 'cta' | 'warning';

export interface ButtonOptions {
	text?: string;
	/** Ikona Lucide przed tekstem, w osobnym <span>. */
	icon?: string;
	iconCls?: string;
	title?: string;
	variant?: ButtonVariant;
	disabled?: boolean;
	onClick?: (event: MouseEvent) => void;
	cls?: string;
	/** Dodatkowe atrybuty, np. aria-label albo data-*. */
	attr?: Record<string, string>;
}

const BASE_CLS: Record<ButtonKind, string> = {
	modal: 'ff-modal-btn',
	'modal-sec': 'ff-modal-sec-btn',
	'pg-action': 'ff-pg-action-btn',
	base: '',
};

/**
 * Tworzy przycisk FeatherFlame (zawsze `type="button"`).
 *
 * - 'modal' → `ff-modal-btn`, 'modal-sec' → `ff-modal-sec-btn`, 'pg-action' → `ff-pg-action-btn`
 * - 'base'  → bez klasy bazowej: wygląd daje `cls` z pliku CSS widoku (przyciski jednorazowe)
 * - `variant` dodaje `mod-cta` / `mod-warning`
 * - z `icon` tekst trafia do osobnego <span> za ikoną
 */
export function createButton(
	parent: HTMLElement,
	kind: ButtonKind,
	options: ButtonOptions,
): HTMLButtonElement {
	const variantCls = options.variant && options.variant !== 'default' ? `mod-${options.variant}` : '';
	const cls = [BASE_CLS[kind], variantCls, options.cls].filter(Boolean).join(' ');

	const btn = parent.createEl('button', {
		cls,
		text: options.icon ? undefined : options.text,
		attr: {
			type: 'button',
			...(options.title ? { title: options.title } : {}),
			...(options.disabled ? { disabled: 'true' } : {}),
			...options.attr,
		},
	});

	if (options.icon) {
		setIcon(btn.createSpan(options.iconCls), options.icon);
		if (options.text) btn.createSpan({ text: options.text });
	}

	if (options.onClick) {
		btn.addEventListener('click', options.onClick);
	}

	return btn;
}
