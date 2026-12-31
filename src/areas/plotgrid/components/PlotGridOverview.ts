import { App, TFile } from 'obsidian';
import { plural } from '../../../i18n';
import { ENTRY_CONFIDENCE_ORDER } from '../../../models/EntryConfidence';
import { createButton } from '../../../ui/button';
import { renderConfidenceIcon } from '../../../ui/confidenceIcon';
import type { PlotGridState, PlotGridTabId } from '../state/PlotGridState';
import { frontmatterValue } from '../../../services/frontmatterKeys';
import { computeConfidenceCounts, renderConfidenceCounters } from './ConfidenceCounters';
import {
	collectOpenQuestions,
	computeLegendSummary,
	type OpenQuestionKind,
} from '../../../services/openQuestionsLogic';

export interface PlotGridOverviewCallbacks {
	/** Opens the file referenced in a warning or question item. */
	onOpenSource?: (source: string) => void;
	/** Selects a beat in the grid. */
	onShowBeat?: (filePath: string) => void;
	/** Opens the book field mapping editor. */
	onMapFields?: () => void;
	/** Switches to the specified PlotGrid tab. */
	onOpenTab?: (tabId: PlotGridTabId) => void;
	/** Refreshes the sidebar content after a local filter change. */
	onRefreshOverview?: () => void;
}

const QUESTION_KIND_LABELS: Record<'all' | OpenQuestionKind, string> = {
	all: 'All',
	beat: 'Beats',
	arc: 'Arcs',
	character: 'Cast',
	secret: 'Secrets',
	decision: 'Decisions',
};

/** Overview view in the right sidebar — shown when nothing is selected. */
export function renderPlotGridOverview(
	container: HTMLElement,
	app: App,
	state: PlotGridState,
	callbacks: PlotGridOverviewCallbacks,
): void {
	const wrap = container.createDiv('ff-pg-overview');
	const headRow = wrap.createDiv('ff-pg-overview-header-row');
	headRow.createEl('h2', { cls: 'ff-pg-overview-title', text: 'PlotGrid — overview' });
	const legendFilePath = state.readOverview().legendFilePath;
	if (legendFilePath && callbacks.onOpenSource) {
		createButton(headRow, 'pg-action', {
			text: 'Open legend',
			title: legendFilePath,
			onClick: () => callbacks.onOpenSource!(legendFilePath),
		});
	}

	wrap.createEl('p', {
		cls: 'ff-pg-overview-hint',
		text: 'Click a cell, column, beat, scene, secret or character to see details.',
	});

	const stats = wrap.createDiv('ff-pg-overview-stats');
	stats.createSpan({ cls: 'ff-pg-badge', text: plural(state.readGridView().data.cols.length, 'column') });
	stats.createSpan({ cls: 'ff-pg-badge', text: plural(state.readGridView().data.secrets.length, 'secret') });
	stats.createSpan({ cls: 'ff-pg-badge', text: plural(state.readGridView().data.characters.length, 'character') });
	renderConfidenceCounters(stats, computeConfidenceCounts(state));

	// Aggregate confidence overview
	const legend = computeLegendSummary({
		arcs: state.readGridView().data.arcs,
		beats: state.readGridView().data.beats,
		characters: state.readGridView().data.characters,
		secrets: state.readGridView().data.secrets,
		decisions: state.readGridView().data.decisions,
	});
	const legendSection = wrap.createDiv('ff-pg-legend-section');
	legendSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'CONFIDENCE OVERVIEW (LEGEND)' });
	const legendTable = legendSection.createEl('table', { cls: 'ff-pg-legend-table' });
	const lHead = legendTable.createEl('thead').createEl('tr');
	lHead.createEl('th', { text: 'Area' });
	for (const level of ENTRY_CONFIDENCE_ORDER) {
		const th = lHead.createEl('th');
		renderConfidenceIcon(th.createSpan(), level);
	}
	const lBody = legendTable.createEl('tbody');
	const legendRows: Array<{ label: string; tab: PlotGridTabId; counts: typeof legend.arcs }> = [
		{ label: 'Arcs (aspects)', tab: 'arcs', counts: legend.arcs },
		{ label: 'Beat axis', tab: 'beats', counts: legend.beats },
		{ label: 'Cast', tab: 'characters', counts: legend.characters },
		{ label: 'Reveals / Secrets', tab: 'secrets', counts: legend.secrets },
	];
	for (const rowSpec of legendRows) {
		const tr = lBody.createEl('tr', {
			cls: callbacks.onOpenTab ? 'is-clickable' : '',
			attr: callbacks.onOpenTab ? { title: `Go to the ${rowSpec.label} tab` } : {},
		});
		tr.createEl('td', { cls: 'ff-pg-legend-label', text: rowSpec.label });
		tr.createEl('td', { cls: 'ff-pg-legend-num is-approved', text: String(rowSpec.counts.approved) });
		tr.createEl('td', { cls: 'ff-pg-legend-num is-partial', text: String(rowSpec.counts.partial) });
		tr.createEl('td', { cls: 'ff-pg-legend-num is-proposed', text: String(rowSpec.counts.proposed) });
		tr.createEl('td', { cls: 'ff-pg-legend-num is-open', text: String(rowSpec.counts.open) });
		if (callbacks.onOpenTab) {
			tr.addEventListener('click', () => callbacks.onOpenTab!(rowSpec.tab));
		}
	}

	if (legend.decisions.total > 0) {
		const decBar = legendSection.createDiv('ff-pg-legend-decisions-bar');
		decBar.createSpan({
			text: `Decisions: ${legend.decisions.open} open (${legend.decisions.readyToDecide} ready, ${legend.decisions.blocked} blocked) · ${legend.decisions.resolved} resolved`,
		});
		if (callbacks.onOpenTab) {
			createButton(decBar, 'pg-action', {
				text: 'Journal',
				onClick: () => callbacks.onOpenTab!('decisions'),
			});
		}
	}

	if (state.readBeatView().detectedBeatFields.length > 0) {
		const alert = wrap.createDiv('ff-pg-detected-banner');
		const preview = state.readBeatView().detectedBeatFields.slice(0, 4).join(', ');
		const rest = state.readBeatView().detectedBeatFields.length > 4
			? ` (+${state.readBeatView().detectedBeatFields.length - 4})`
			: '';
		alert.createSpan({
			cls: 'ff-pg-detected-banner-text',
			text: `Found ${plural(state.readBeatView().detectedBeatFields.length, 'unmapped field')} in beats: ${preview}${rest}.`,
		});
		if (callbacks.onMapFields) {
			createButton(alert, 'pg-action', {
				text: 'Map fields…',
				onClick: () => callbacks.onMapFields!(),
			});
		}
	}

	// Open questions queue [?]
	const allQuestions = collectOpenQuestions({
		arcs: state.readGridView().data.arcs,
		beats: state.readGridView().data.beats,
		characters: state.readGridView().data.characters,
		secrets: state.readGridView().data.secrets,
		decisions: state.readGridView().data.decisions,
	});
	if (allQuestions.length > 0) {
		const qSection = wrap.createDiv('ff-pg-questions-section');
		qSection.createDiv({
			cls: 'ff-pg-drawer-section-title',
			text: `TO BE INVENTED (? / [?]) (${allQuestions.length})`,
		});
		const qFilters = qSection.createDiv('ff-pg-arc-defs-filters');
		for (const kind of ['all', 'beat', 'arc', 'character', 'secret', 'decision'] as const) {
			const count = kind === 'all'
				? allQuestions.length
				: allQuestions.filter(item => item.kind === kind).length;
			if (kind !== 'all' && count === 0) continue;
			createButton(qFilters, 'base', {
				cls: `ff-pg-pill-btn${state.readOverview().overviewQuestionsFilter === kind ? ' is-active' : ''}`,
				text: `${QUESTION_KIND_LABELS[kind]} (${count})`,
				onClick: () => {
					state.setOverviewQuestionsFilter(kind);
					callbacks.onRefreshOverview?.();
				},
			});
		}

		const visibleQuestions = state.readOverview().overviewQuestionsFilter === 'all'
			? allQuestions
			: allQuestions.filter(item => item.kind === state.readOverview().overviewQuestionsFilter);
		const qList = qSection.createDiv('ff-pg-questions-list');
		for (const item of visibleQuestions.slice(0, 25)) {
			const qRow = qList.createDiv('ff-pg-question-row');
			const qHead = qRow.createDiv('ff-pg-question-head');
			qHead.createSpan({ cls: 'ff-pg-q-badge', text: QUESTION_KIND_LABELS[item.kind] });
			qHead.createSpan({ cls: 'ff-pg-question-title', text: item.title });
			if (item.blocked) {
				qHead.createSpan({ cls: 'ff-pg-decision-blocked', text: 'blocked' });
			}
			const preview = item.detail.length > 140 ? `${item.detail.slice(0, 137)}…` : item.detail;
			qRow.createDiv({
				cls: 'ff-pg-question-detail',
				text: preview,
				attr: { title: item.detail },
			});
			qRow.addEventListener('click', () => {
				if (item.kind === 'beat' && callbacks.onShowBeat) {
					callbacks.onShowBeat(item.filePath);
				} else if (callbacks.onOpenSource) {
					callbacks.onOpenSource(item.filePath);
				}
			});
		}
		if (visibleQuestions.length > 25) {
			qList.createDiv({
				cls: 'ff-pg-arc-defs-hint',
				text: `Showing 25 of ${visibleQuestions.length} items. Narrow the filter above.`,
			});
		}
	}

	const validation = state.readGridView().data.validation;
	const warns = validation.issues.filter(issue => issue.severity === 'warn').length;
	const infos = validation.issues.length - warns;
	wrap.createDiv({
		cls: 'ff-pg-overview-summary',
		text: `Validation: ${plural(warns, 'warning')} · ${infos} info · ${plural(validation.ok.length, 'rule')} passing`,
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
	createButton(actions, 'base', {
		text: 'Open file',
		onClick: () => callbacks.onOpenSource?.(source),
	});

	const fm = app.metadataCache.getFileCache(file)?.frontmatter;
	const cls = fm ? frontmatterValue(fm, ['Class']) : undefined;
	if (typeof cls === 'string' && cls.toLowerCase().trim() === 'beat') {
		createButton(actions, 'base', {
			text: 'Show in grid',
			onClick: () => callbacks.onShowBeat?.(source),
		});
	}
}
