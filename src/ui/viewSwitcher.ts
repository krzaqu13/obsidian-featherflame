import { setIcon } from 'obsidian';
import { createButton } from './button';

export interface ViewSwitcherItem {
	id: string;
	label: string;
	icon?: string;
	title?: string;
}

export interface ViewSwitcherOptions {
	items: ViewSwitcherItem[];
	activeId: string;
	onChange: (id: string) => void;
	ariaLabel?: string;
	cls?: string;
}

export interface ViewSwitcherHandle {
	el: HTMLElement;
	setActive: (id: string) => void;
}

/**
 * Segmentowy przełącznik widoków w pigułce (Figma 105:762 View switcher).
 */
export function renderViewSwitcher(
	parent: HTMLElement,
	options: ViewSwitcherOptions,
): ViewSwitcherHandle {
	const group = parent.createDiv({
		cls: ['ff-view-switcher', options.cls].filter(Boolean).join(' '),
		attr: {
			role: 'tablist',
			...(options.ariaLabel ? { 'aria-label': options.ariaLabel } : {}),
		},
	});

	const buttons = new Map<string, HTMLButtonElement>();
	let currentId = options.activeId;

	const syncActive = (nextId: string): void => {
		currentId = nextId;
		for (const [id, btn] of buttons.entries()) {
			const isActive = id === nextId;
			btn.toggleClass('is-active', isActive);
			btn.setAttribute('aria-selected', String(isActive));
		}
	};

	for (const item of options.items) {
		const isActive = item.id === currentId;
		const btn = createButton(group, 'base', {
			cls: `ff-view-switcher-btn${isActive ? ' is-active' : ''}`,
			title: item.title,
			attr: {
				role: 'tab',
				'aria-selected': String(isActive),
			},
			onClick: () => {
				if (item.id === currentId) return;
				syncActive(item.id);
				options.onChange(item.id);
			},
		});
		if (item.icon) {
			setIcon(btn.createSpan({ cls: 'ff-view-switcher-icon' }), item.icon);
		}
		btn.createSpan({ text: item.label });
		buttons.set(item.id, btn);
	}

	return {
		el: group,
		setActive: syncActive,
	};
}
