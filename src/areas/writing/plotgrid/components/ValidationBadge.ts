import type { ValidationResult } from '../../PlotGridValidator';

/**
 * Renderuje sekcję zielonych boksów potwierdzeń reguł walidacji
 * pod macierzą w widoku Secrets (np. "OK Każda odsłona pełna ma wcześniejszy zasiew").
 */
export function renderValidationBoxList(container: HTMLElement, validation: ValidationResult): HTMLElement {
	const wrap = container.createDiv('ff-pg-validations-section');
	wrap.createDiv({ cls: 'ff-pg-section-title', text: 'Walidacje' });

	const list = wrap.createDiv('ff-pg-validations-list');

	// Wyświetl ostrzeżenia jeśli istnieją
	for (const issue of validation.issues) {
		const row = list.createDiv('ff-pg-validation-row is-warn');
		row.createSpan({ cls: 'ff-pg-val-pill is-warn', text: 'WARN' });
		const content = row.createDiv('ff-pg-val-content');
		content.createDiv({ cls: 'ff-pg-val-title', text: issue.title });
		if (issue.detail) {
			content.createDiv({ cls: 'ff-pg-val-detail', text: issue.detail });
		}
	}

	// Wyświetl reguły spełnione (OK)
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
