import { App, TFile } from 'obsidian';
import type { PlotGridState } from '../state/PlotGridState';
import { computeConfidenceCounts, renderConfidenceCounters } from './ConfidenceCounters';

export interface PlotGridOverviewCallbacks {
	/** Otwiera plik wskazany w ostrzeżeniu. */
	onOpenSource?: (source: string) => void;
	/** Zaznacza beat w siatce. */
	onShowBeat?: (filePath: string) => void;
	/** Otwiera edytor mapowania pól książki. */
	onMapFields?: () => void;
}

/** Widok ogólny w prawym sidebarze — wyświetlany, gdy nic nie jest zaznaczone. */
export function renderPlotGridOverview(
	container: HTMLElement,
	app: App,
	state: PlotGridState,
	callbacks: PlotGridOverviewCallbacks,
): void {
	const wrap = container.createDiv('ff-pg-overview');
	wrap.createEl('h2', { cls: 'ff-pg-overview-title', text: 'PlotGrid — przegląd' });
	wrap.createEl('p', {
		cls: 'ff-pg-overview-hint',
		text: 'Kliknij komórkę, kolumnę, beat, scenę lub sekret, aby zobaczyć szczegóły.',
	});

	const stats = wrap.createDiv('ff-pg-overview-stats');
	stats.createSpan({ cls: 'ff-pg-badge', text: `${state.data.cols.length} kolumn` });
	stats.createSpan({ cls: 'ff-pg-badge', text: `${state.data.secrets.length} sekretów` });
	renderConfidenceCounters(stats, computeConfidenceCounts(state));

	if (state.detectedBeatFields.length > 0) {
		const alert = wrap.createDiv('ff-pg-detected-banner');
		const preview = state.detectedBeatFields.slice(0, 4).join(', ');
		const rest = state.detectedBeatFields.length > 4
			? ` (+${state.detectedBeatFields.length - 4})`
			: '';
		alert.createSpan({
			cls: 'ff-pg-detected-banner-text',
			text: `Wykryto ${state.detectedBeatFields.length} niezmapowanych pól w beatach: ${preview}${rest}.`,
		});
		if (callbacks.onMapFields) {
			const mapBtn = alert.createEl('button', {
				cls: 'ff-pg-action-btn',
				text: 'Mapuj pola…',
				attr: { type: 'button' },
			});
			mapBtn.addEventListener('click', () => callbacks.onMapFields!());
		}
	}

	const validation = state.data.validation;
	const warns = validation.issues.filter(issue => issue.severity === 'warn').length;
	const infos = validation.issues.length - warns;
	wrap.createDiv({
		cls: 'ff-pg-overview-summary',
		text: `Walidacja: ${warns} ostrzeżeń · ${infos} informacji · ${validation.ok.length} reguł bez zarzutu`,
	});

	const list = wrap.createDiv('ff-pg-validations-list');
	for (const issue of validation.issues) {
		const row = list.createDiv(`ff-pg-validation-row is-${issue.severity}`);
		const content = row.createDiv('ff-pg-val-content');
		content.createDiv({ cls: 'ff-pg-val-title', text: issue.title });
		if (issue.detail) content.createDiv({ cls: 'ff-pg-val-detail', text: issue.detail });
		if (issue.source) content.createDiv({ cls: 'ff-pg-val-source', text: issue.source });

		const right = row.createDiv('ff-pg-val-right');
		right.createSpan({
			cls: `ff-pg-val-pill is-${issue.severity}`,
			text: issue.severity === 'warn' ? 'WARN' : 'INFO',
		});
		appendIssueActions(right, app, issue.source, callbacks);
	}

	for (const ok of validation.ok) {
		const row = list.createDiv('ff-pg-validation-row is-ok');
		const content = row.createDiv('ff-pg-val-content');
		content.createDiv({ cls: 'ff-pg-val-title', text: ok.title });
		if (ok.detail) content.createDiv({ cls: 'ff-pg-val-detail', text: ok.detail });
		const right = row.createDiv('ff-pg-val-right');
		right.createSpan({ cls: 'ff-pg-val-pill is-ok', text: 'OK' });
	}
}

function appendIssueActions(
	row: HTMLElement,
	app: App,
	source: string,
	callbacks: PlotGridOverviewCallbacks,
): void {
	const file = app.vault.getAbstractFileByPath(source);
	if (!(file instanceof TFile)) return;

	const actions = row.createDiv('ff-pg-val-actions');
	actions.createEl('button', { text: 'Otwórz plik' })
		.addEventListener('click', () => callbacks.onOpenSource?.(source));

	const fm = app.metadataCache.getFileCache(file)?.frontmatter;
	const cls = fm?.['Class'] ?? fm?.['class'];
	if (typeof cls === 'string' && cls.toLowerCase().trim() === 'beat') {
		actions.createEl('button', { text: 'Pokaż w siatce' })
			.addEventListener('click', () => callbacks.onShowBeat?.(source));
	}
}
