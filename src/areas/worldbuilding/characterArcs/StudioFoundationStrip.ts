import type { Arc } from '../../../models/Arc';
import {
	ARC_FOUNDATION_FIELDS,
	computeArcFoundationCompleteness,
	getArcFoundationFieldText,
	type ArcFoundationFieldMeta,
} from '../../../services/arcAxisLogic';

export interface StudioFoundationStripOptions {
	arc: Arc;
	onEditField: (field: ArcFoundationFieldMeta) => void;
}

export function renderStudioFoundationStrip(
	container: HTMLElement,
	opts: StudioFoundationStripOptions,
): HTMLElement {
	const section = container.createEl('section', { cls: 'ff-arc-panel' });
	const completeness = computeArcFoundationCompleteness(opts.arc);

	const head = section.createDiv('ff-arc-foundation-head');
	head.createEl('h2', { cls: 'ff-arc-foundation-title', text: 'Definicja łuku' });
	head.createSpan({
		cls: `ff-arc-pill-badge ${completeness.filled === completeness.total ? 'is-ok' : 'is-warning'}`,
		text: `${completeness.filled} z ${completeness.total} pól`,
	});

	const grid = section.createDiv('ff-arc-foundation-grid');
	for (const field of ARC_FOUNDATION_FIELDS) {
		const value = getArcFoundationFieldText(opts.arc, field);
		const isEmpty = !value;
		const firstLine = value.split(/\r?\n/)[0]?.trim() ?? '';

		const chip = grid.createEl('button', {
			cls: `ff-arc-foundation-chip${isEmpty ? ' is-empty' : ''}`,
			attr: {
				type: 'button',
				title: isEmpty ? `${field.label} — kliknij, aby dodać` : `${field.label}: ${value}`,
			},
		});
		chip.createSpan({ cls: 'ff-arc-foundation-chip-label', text: field.label });
		chip.createSpan({
			cls: 'ff-arc-foundation-chip-val',
			text: isEmpty ? 'Dodaj' : firstLine,
		});
		chip.addEventListener('click', () => opts.onEditField(field));
	}

	return section;
}
