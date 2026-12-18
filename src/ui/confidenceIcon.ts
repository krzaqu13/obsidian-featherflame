import { setIcon } from 'obsidian';
import {
	ENTRY_CONFIDENCE_ICONS,
	ENTRY_CONFIDENCE_LABELS,
	type EntryConfidence,
} from '../models/EntryConfidence';

/** Renders a Lucide confidence icon with tooltip and aria-label. */
export function renderConfidenceIcon(el: HTMLElement, value: EntryConfidence): void {
	el.empty();
	el.classList.add('ff-confidence-icon', `is-${value}`);
	setIcon(el, ENTRY_CONFIDENCE_ICONS[value]);
	const label = ENTRY_CONFIDENCE_LABELS[value];
	el.setAttribute('aria-label', label);
	el.setAttribute('title', label);
}
