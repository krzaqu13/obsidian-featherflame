export type ButtonKind = 'modal' | 'pg-action';
export type ButtonVariant = 'default' | 'cta' | 'warning';

export interface ButtonOptions {
	text: string;
	variant?: ButtonVariant;
	disabled?: boolean;
	onClick?: (event: MouseEvent) => void;
	cls?: string;
}

/**
 * Tworzy przycisk z jednolitymi klasami FeatherFlame.
 *
 * - 'modal'  → klasa `ff-modal-btn` (opcjonalnie ` mod-cta`, ` mod-warning`)
 * - 'pg-action' → klasa `ff-pg-action-btn` (opcjonalnie ` mod-cta`)
 *
 * Zawsze ustawia `type="button"`. Obsługę kliknięcia podpina przez
 * `addEventListener('click', …)`. Nie dodaje ikon ani elementów potomnych.
 */
export function createButton(
	parent: HTMLElement,
	kind: ButtonKind,
	options: ButtonOptions,
): HTMLButtonElement {
	const baseCls = kind === 'pg-action' ? 'ff-pg-action-btn' : 'ff-modal-btn';
	let cls = baseCls;
	if (options.variant === 'cta') cls += ' mod-cta';
	else if (options.variant === 'warning') cls += ' mod-warning';
	if (options.cls) cls += ` ${options.cls}`;

	const btn = parent.createEl('button', {
		cls,
		text: options.text,
		attr: {
			type: 'button',
			...(options.disabled ? { disabled: 'true' } : {}),
		},
	});

	if (options.onClick) {
		btn.addEventListener('click', options.onClick);
	}

	return btn;
}
