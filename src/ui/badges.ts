import { setIcon } from 'obsidian';

export type StatusBadgeKind = 'open' | 'partial' | 'resolved' | 'blocked';
export type TypeLabelKind = 'arc' | 'subplot' | 'mechanic' | 'secret';
export type CounterKind = 'neutral' | 'highlighted';

const STATUS_META: Record<StatusBadgeKind, { icon: string; label: string }> = {
	open: { icon: 'circle', label: 'Open' },
	partial: { icon: 'contrast', label: 'Partial' },
	resolved: { icon: 'check-circle-2', label: 'Resolved' },
	blocked: { icon: 'ban', label: 'Blocked' },
};

const TYPE_META: Record<TypeLabelKind, { label: string }> = {
	arc: { label: 'Arc' },
	subplot: { label: 'Subplot' },
	mechanic: { label: 'Mechanic' },
	secret: { label: 'Secret' },
};

/**
 * Znacznik statusu z ikoną (Figma 105:768 Status badge: Open / Partial / Resolved / Blocked).
 */
export function renderStatusBadge(
	parent: HTMLElement,
	status: StatusBadgeKind,
	label?: string,
): HTMLElement {
	const meta = STATUS_META[status];
	const badge = parent.createSpan({
		cls: `ff-status-badge is-${status}`,
	});
	const iconEl = badge.createSpan({ cls: 'ff-status-badge-icon' });
	setIcon(iconEl, meta.icon);
	badge.createSpan({ text: label ?? meta.label });
	return badge;
}

/**
 * Etykieta rodzaju elementu z kropką koloru (Figma 105:768 Type label).
 */
export function renderTypeLabel(
	parent: HTMLElement,
	type: TypeLabelKind,
	label?: string,
): HTMLElement {
	const chip = parent.createSpan({
		cls: `ff-type-label is-${type}`,
	});
	chip.createSpan({ cls: 'ff-type-label-dot' });
	chip.createSpan({ text: label ?? TYPE_META[type].label });
	return chip;
}

/**
 * Kompaktowy licznik w pigułce (Figma 105:768 Counter: neutral / highlighted).
 */
export function renderCounter(
	parent: HTMLElement,
	count: number | string,
	kind: CounterKind = 'neutral',
): HTMLElement {
	return parent.createSpan({
		cls: `ff-counter is-${kind}`,
		text: String(count),
	});
}
