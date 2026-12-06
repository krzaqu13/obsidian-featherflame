import { App, Modal, Notice, TFile } from 'obsidian';
import type { ValidationResult } from '../../PlotGridValidator';

export interface ValidationPanelOptions {
	validation: ValidationResult;
	/** Ścieżka pliku (lub wzorzec) z ostrzeżenia — obsługuje widok. */
	onOpenSource?: (source: string) => void;
	/** Beat wskazany w ostrzeżeniu — zaznaczenie go w siatce. */
	onShowBeat?: (filePath: string) => void;
}

/** Panel wyników walidacji — otwierany kliknięciem odznaki w topbarze. */
export class ValidationPanel extends Modal {
	private readonly options: ValidationPanelOptions;

	constructor(app: App, options: ValidationPanelOptions) {
		super(app);
		this.options = options;
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('ff-pg-validation-panel');

		const warns = this.options.validation.issues.filter(issue => issue.severity === 'warn').length;
		const infos = this.options.validation.issues.length - warns;
		contentEl.createEl('h2', { text: 'Walidacja PlotGridu' });
		contentEl.createDiv({
			cls: 'ff-pg-validation-summary',
			text: `${warns} ostrzeżeń · ${infos} informacji · ${this.options.validation.ok.length} reguł bez zarzutu`,
		});

		const list = contentEl.createDiv('ff-pg-validations-list');
		for (const issue of this.options.validation.issues) {
			const row = list.createDiv(`ff-pg-validation-row is-${issue.severity}`);
			row.createSpan({
				cls: `ff-pg-val-pill is-${issue.severity}`,
				text: issue.severity === 'warn' ? 'WARN' : 'INFO',
			});
			const content = row.createDiv('ff-pg-val-content');
			content.createDiv({ cls: 'ff-pg-val-title', text: issue.title });
			if (issue.detail) content.createDiv({ cls: 'ff-pg-val-detail', text: issue.detail });
			if (issue.source) content.createDiv({ cls: 'ff-pg-val-source', text: issue.source });

			const actions = row.createDiv('ff-pg-val-actions');
			const file = this.app.vault.getAbstractFileByPath(issue.source);
			if (file instanceof TFile) {
				actions.createEl('button', { text: 'Otwórz plik' })
					.addEventListener('click', () => {
						this.options.onOpenSource?.(issue.source);
						this.close();
					});
				if (this.options.onShowBeat && this.isBeatFile(issue.source)) {
					actions.createEl('button', { text: 'Pokaż w siatce' })
						.addEventListener('click', () => {
							this.options.onShowBeat?.(issue.source);
							this.close();
						});
				}
			}
		}

		for (const ok of this.options.validation.ok) {
			const row = list.createDiv('ff-pg-validation-row is-ok');
			row.createSpan({ cls: 'ff-pg-val-pill is-ok', text: 'OK' });
			const content = row.createDiv('ff-pg-val-content');
			content.createDiv({ cls: 'ff-pg-val-title', text: ok.title });
			if (ok.detail) content.createDiv({ cls: 'ff-pg-val-detail', text: ok.detail });
		}

		const footer = contentEl.createDiv('ff-pg-validation-panel-footer');
		footer.createEl('button', { text: 'Zamknij', cls: 'mod-cta' })
			.addEventListener('click', () => this.close());
	}

	private isBeatFile(path: string): boolean {
		const file = this.app.vault.getAbstractFileByPath(path);
		if (!(file instanceof TFile)) return false;
		const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
		const value = fm?.['Class'] ?? fm?.['class'];
		return typeof value === 'string' && value.toLowerCase().trim() === 'beat';
	}
}

/** Wygodny helper otwierający panel z poziomu topbaru. */
export function openValidationPanel(app: App, options: ValidationPanelOptions): void {
	if (options.validation.issues.length === 0 && options.validation.ok.length === 0) {
		new Notice('Brak wyników walidacji.');
		return;
	}
	new ValidationPanel(app, options).open();
}
