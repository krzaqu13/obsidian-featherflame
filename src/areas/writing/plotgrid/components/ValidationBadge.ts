import type { ValidationResult } from '../../PlotGridValidator';

/**
 * Renders the validation rule confirmation boxes below the matrix in Secrets view
 * (e.g. "OK Every full reveal has an earlier seed").
 */
export function renderValidationBoxList(container: HTMLElement, validation: ValidationResult): HTMLElement {
	const wrap = container.createDiv('ff-pg-validations-section');
	wrap.createDiv({ cls: 'ff-pg-section-title', text: 'Validations' });

	const list = wrap.createDiv('ff-pg-validations-list');

	// Display warnings if any
	for (const issue of validation.issues) {
		const row = list.createDiv('ff-pg-validation-row is-warn');
		row.createSpan({ cls: 'ff-pg-val-pill is-warn', text: 'WARN' });
		const content = row.createDiv('ff-pg-val-content');
		content.createDiv({ cls: 'ff-pg-val-title', text: issue.title });
		if (issue.detail) {
			content.createDiv({ cls: 'ff-pg-val-detail', text: issue.detail });
		}
	}

	// Display passed rules (OK)
	for (const okItem of validation.ok) {
		const row = list.createDiv('ff-pg-validation-row is-ok');
		row.createSpan({ cls: 'ff-pg-val-pill is-ok', text: 'OK' });
		const content = row.createDiv('ff-pg-val-content');
		content.createDiv({ cls: 'ff-pg-val-title', text: okItem.title });
		if (okItem.detail) {
			content.createDiv({ cls: 'ff-pg-val-detail', text: okItem.detail });
		}
	}

	return wrap;
}
