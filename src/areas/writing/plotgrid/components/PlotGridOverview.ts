import type { PlotGridState } from '../state/PlotGridState';
import { computeConfidenceCounts, renderConfidenceCounters } from './ConfidenceCounters';
import { renderValidationBadge } from './ValidationBadge';

export interface PlotGridOverviewCallbacks {
	onValidationClick?: () => void;
}

/** Widok ogólny w prawym sidebarze — wyświetlany, gdy nic nie jest zaznaczone. */
export function renderPlotGridOverview(
	container: HTMLElement,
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
	renderValidationBadge(stats, {
		validation: state.data.validation,
		onClick: callbacks.onValidationClick,
	});

	const issues = state.data.validation.issues;
	const validation = wrap.createDiv('ff-pg-overview-validation');
	validation.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'WALIDACJA' });
	if (issues.length === 0) {
		validation.createDiv({
			cls: 'ff-pg-overview-ok',
			text: 'Brak ostrzeżeń i informacji.',
		});
	} else {
		const list = validation.createDiv('ff-pg-validations-list');
		for (const issue of issues) {
			const row = list.createDiv(`ff-pg-validation-row is-${issue.severity}`);
			row.createSpan({
				cls: `ff-pg-val-pill is-${issue.severity}`,
				text: issue.severity === 'warn' ? 'WARN' : 'INFO',
			});
			const content = row.createDiv('ff-pg-val-content');
			content.createDiv({ cls: 'ff-pg-val-title', text: issue.title });
			if (issue.detail) content.createDiv({ cls: 'ff-pg-val-detail', text: issue.detail });
			if (issue.source) content.createDiv({ cls: 'ff-pg-val-source', text: issue.source });
		}
	}

	const okCount = state.data.validation.ok.length;
	if (okCount > 0) {
		validation.createDiv({
			cls: 'ff-pg-overview-ok',
			text: `${okCount} reguł bez zarzutu — kliknij odznakę walidacji, aby zobaczyć listę.`,
		});
	}
}
