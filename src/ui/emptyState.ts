import { setIcon } from 'obsidian';

export interface EmptyStateOptions {
	icon?: string;
	title?: string;
	subtitle: string;
	/** Zwarta wersja jednoliniowa kursywą (np. pusta lista w panelu bocznym). */
	compact?: boolean;
	cls?: string;
}

/**
 * Jednolity stan pusty / placeholder FeatherFlame (Figma 105:768 Empty state).
 * Używany zarówno dla pustych list w panelach, jak i zakładek w przygotowaniu.
 */
export function renderEmptyState(
	parent: HTMLElement,
	options: EmptyStateOptions,
): HTMLElement {
	const root = parent.createDiv({
		cls: [
			'ff-empty-state',
			options.compact ? 'is-compact' : 'is-panel',
			options.cls,
		]
			.filter(Boolean)
			.join(' '),
	});

	if (options.compact) {
		root.createSpan({ cls: 'ff-empty-state-subtitle', text: options.subtitle });
		return root;
	}

	if (options.icon) {
		const iconEl = root.createDiv({ cls: 'ff-empty-state-icon' });
		setIcon(iconEl, options.icon);
	}
	if (options.title) {
		root.createEl('h2', { cls: 'ff-empty-state-title', text: options.title });
	}
	root.createEl('p', { cls: 'ff-empty-state-subtitle', text: options.subtitle });
	return root;
}
