import { setIcon } from 'obsidian';
import { createButton } from './button';

export interface PropSelectOption {
	value: string;
	label: string;
	dotColor?: string;
	group?: string;
}

export interface StyledSelectHandle {
	el: HTMLElement;
	getValue: () => string;
	setValue: (value: string) => void;
}

/** Zamyka ewentualnie otwarte menu rozwijane w dokumencie. */
export function closeActiveSelectMenus(): void {
	document.querySelectorAll('.ff-select-menu').forEach((menu) => menu.remove());
	document.querySelectorAll('.ff-select-trigger.is-open').forEach((btn) =>
		btn.classList.remove('is-open'),
	);
}

/**
 * Niestandardowa, estetyczna lista rozwijana (wzorowana na zrzutach 1 i 3):
 * - zgrabna pigułka/pole z kropką koloru i ikonką `chevron-down`,
 * - pływające menu na `document.body` (nie ucina się wewnątrz modalu),
 * - opcjonalna wyszukiwarka przy > 8 opcjach oraz obsługa grup (`group`).
 */
export function renderStyledSelect(
	slot: HTMLElement,
	options: {
		value: string;
		choices: PropSelectOption[];
		emptyLabel?: string;
		allowEmpty?: boolean;
		fullWidth?: boolean;
		cls?: string;
		searchable?: boolean;
		onChange?: (value: string) => Promise<void> | void;
	},
): StyledSelectHandle {
	let currentValue = options.value;
	const allChoices: PropSelectOption[] = [
		...(options.allowEmpty ? [{ value: '', label: options.emptyLabel ?? '— brak —' }] : []),
		...options.choices,
	];
	if (currentValue && !allChoices.some((c) => c.value === currentValue)) {
		allChoices.push({ value: currentValue, label: currentValue });
	}

	const wrap = slot.createDiv(
		`ff-prop-select-wrap${options.fullWidth ? ' is-full' : ''}${options.cls ? ` ${options.cls}` : ''}`,
	);
	const trigger = createButton(wrap, 'base', {
		cls: 'ff-select-trigger',
		attr: { 'aria-haspopup': 'listbox' },
	});
	const dotEl = trigger.createSpan('ff-prop-select-dot');
	const labelEl = trigger.createSpan('ff-select-label');
	const chevronEl = trigger.createSpan('ff-select-chevron');
	setIcon(chevronEl, 'chevron-down');

	const syncTrigger = (): void => {
		const selected = allChoices.find((c) => c.value === currentValue);
		const display = selected?.label ?? (currentValue || options.emptyLabel || 'Select…');
		labelEl.textContent = display;
		labelEl.toggleClass('is-empty', !currentValue);
		if (selected?.dotColor) {
			dotEl.style.background = selected.dotColor;
			dotEl.removeClass('is-hidden');
		} else {
			dotEl.addClass('is-hidden');
		}
	};
	syncTrigger();

	const openMenu = (event: MouseEvent): void => {
		event.stopPropagation();
		const wasOpen = trigger.hasClass('is-open');
		closeActiveSelectMenus();
		if (wasOpen) return;

		trigger.addClass('is-open');
		const menu = document.body.createDiv('ff-select-menu');
		const rect = trigger.getBoundingClientRect();
		const minWidth = Math.max(rect.width, 190);
		menu.style.minWidth = `${minWidth}px`;
		menu.style.maxWidth = `${Math.min(360, window.innerWidth - 20)}px`;
		menu.style.left = `${Math.min(rect.left, window.innerWidth - minWidth - 10)}px`;

		const showSearch = options.searchable ?? allChoices.length > 8;
		let query = '';

		const listWrap = menu.createDiv('ff-select-menu-list');

		const renderOptions = (): void => {
			listWrap.empty();
			const q = query.trim().toLowerCase();
			const filtered = q
				? allChoices.filter(
						(c) =>
							c.label.toLowerCase().includes(q) ||
							(c.group?.toLowerCase().includes(q) ?? false),
				  )
				: allChoices;

			if (filtered.length === 0) {
				listWrap.createDiv({ cls: 'ff-select-empty', text: 'No matching options' });
				return;
			}

			let lastGroup: string | undefined;
			for (const choice of filtered) {
				if (choice.group && choice.group !== lastGroup) {
					lastGroup = choice.group;
					listWrap.createDiv({ cls: 'ff-select-group-label', text: choice.group });
				}
				const isSelected = choice.value === currentValue;
				const item = createButton(listWrap, 'base', {
					cls: `ff-select-option${isSelected ? ' is-selected' : ''}${!choice.value ? ' is-empty-opt' : ''}`,
					attr: { role: 'option', 'aria-selected': String(isSelected) },
				});
				if (choice.dotColor) {
					const dot = item.createSpan('ff-prop-select-dot');
					dot.style.background = choice.dotColor;
				}
				item.createSpan({ cls: 'ff-select-option-label', text: choice.label });
				if (isSelected) {
					const check = item.createSpan('ff-select-option-check');
					setIcon(check, 'check');
				}
				item.addEventListener('click', (e) => {
					e.stopPropagation();
					const changed = choice.value !== currentValue;
					currentValue = choice.value;
					syncTrigger();
					cleanup();
					if (changed) void options.onChange?.(currentValue);
				});
			}
		};

		if (showSearch) {
			const searchBox = menu.createDiv('ff-select-search-wrap');
			const searchInput = searchBox.createEl('input', {
				cls: 'ff-select-search-input',
				attr: { type: 'search', placeholder: 'Filter options…' },
			});
			// Wstaw wyszukiwarkę przed listą
			menu.insertBefore(searchBox, listWrap);
			searchInput.addEventListener('input', () => {
				query = searchInput.value;
				renderOptions();
			});
			searchInput.addEventListener('keydown', (e) => {
				e.stopPropagation();
				if (e.key === 'Escape') cleanup();
			});
			requestAnimationFrame(() => searchInput.focus());
		}

		renderOptions();

		// Ustawienie w pionie (w dół lub w górę, jeśli brakuje miejsca)
		const menuHeight = Math.min(280, menu.offsetHeight || 220);
		const spaceBelow = window.innerHeight - rect.bottom - 10;
		if (spaceBelow < menuHeight && rect.top > spaceBelow) {
			menu.style.bottom = `${window.innerHeight - rect.top + 4}px`;
			menu.style.top = 'auto';
		} else {
			menu.style.top = `${rect.bottom + 4}px`;
			menu.style.bottom = 'auto';
		}

		const onDocClick = (e: MouseEvent): void => {
			if (!menu.contains(e.target as Node) && !trigger.contains(e.target as Node)) {
				cleanup();
			}
		};
		const onDocKey = (e: KeyboardEvent): void => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				cleanup();
			}
		};
		const cleanup = (): void => {
			menu.remove();
			trigger.removeClass('is-open');
			document.removeEventListener('mousedown', onDocClick);
			document.removeEventListener('keydown', onDocKey, true);
		};
		document.addEventListener('mousedown', onDocClick);
		document.addEventListener('keydown', onDocKey, true);
	};

	trigger.addEventListener('click', openMenu);

	return {
		el: wrap,
		getValue: () => currentValue,
		setValue: (val: string) => {
			currentValue = val;
			syncTrigger();
		},
	};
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
	return renderStyledSelect(slot, options).el;
}
