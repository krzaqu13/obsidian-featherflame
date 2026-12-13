import { App, TFile } from 'obsidian';
import type { PlotGridState, PlotGridTabId } from '../state/PlotGridState';
import type { ValidationIssue } from '../../PlotGridValidator';
import { frontmatterValue } from '../../../../services/frontmatterKeys';
import { computeConfidenceCounts, renderConfidenceCounters } from './ConfidenceCounters';
import {
	collectOpenQuestions,
	computeLegendSummary,
	type OpenQuestionKind,
} from '../../../../services/openQuestionsLogic';

export interface PlotGridOverviewCallbacks {
	/** Otwiera plik wskazany w ostrzeżeniu lub kolejce pytań. */
	onOpenSource?: (source: string) => void;
	/** Zaznacza beat w siatce. */
	onShowBeat?: (filePath: string) => void;
	/** Otwiera edytor mapowania pól książki. */
	onMapFields?: () => void;
	/** Otwiera narzędzie migracji „Napraw strukturę". */
	onFixStructure?: () => void;
	/** Otwiera podgląd normalizacji kluczy frontmattera. */
	onNormalizeFrontmatterKeys?: (source: string) => void;
	/** Przełącza na wskazaną zakładkę PlotGridu. */
	onOpenTab?: (tabId: PlotGridTabId) => void;
	/** Odświeża zawartość sidebara po zmianie filtra lokalnego. */
	onRefreshOverview?: () => void;
}

const QUESTION_KIND_LABELS: Record<'all' | OpenQuestionKind, string> = {
	all: 'Wszystkie',
	beat: 'Beaty',
	arc: 'Arcy',
	character: 'Obsada',
	secret: 'Sekrety',
	decision: 'Decyzje',
};

/** Widok ogólny w prawym sidebarze — wyświetlany, gdy nic nie jest zaznaczone. */
export function renderPlotGridOverview(
	container: HTMLElement,
	app: App,
	state: PlotGridState,
	callbacks: PlotGridOverviewCallbacks,
): void {
	const wrap = container.createDiv('ff-pg-overview');
	const headRow = wrap.createDiv('ff-pg-overview-header-row');
	headRow.createEl('h2', { cls: 'ff-pg-overview-title', text: 'PlotGrid — przegląd' });
	if (state.legendFilePath && callbacks.onOpenSource) {
		const legendBtn = headRow.createEl('button', {
			cls: 'ff-pg-action-btn',
			text: 'Otwórz Legendę',
			attr: { type: 'button', title: state.legendFilePath },
		});
		legendBtn.addEventListener('click', () => callbacks.onOpenSource!(state.legendFilePath!));
	}

	wrap.createEl('p', {
		cls: 'ff-pg-overview-hint',
		text: 'Kliknij komórkę, kolumnę, beat, scenę, sekret lub postać, aby zobaczyć szczegóły.',
	});

	const stats = wrap.createDiv('ff-pg-overview-stats');
	stats.createSpan({ cls: 'ff-pg-badge', text: `${state.data.cols.length} kolumn` });
	stats.createSpan({ cls: 'ff-pg-badge', text: `${state.data.secrets.length} sekretów` });
	stats.createSpan({ cls: 'ff-pg-badge', text: `${state.data.characters.length} postaci` });
	renderConfidenceCounters(stats, computeConfidenceCounts(state));

	// Zbiorczy przegląd statusów z arkusza Legenda
	const legend = computeLegendSummary({
		arcs: state.data.arcs,
		beats: state.data.beats,
		characters: state.data.characters,
		secrets: state.data.secrets,
		decisions: state.data.decisions,
	});
	const legendSection = wrap.createDiv('ff-pg-legend-section');
	legendSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'PRZEGLĄD PEWNOŚCI (LEGENDA)' });
	const legendTable = legendSection.createEl('table', { cls: 'ff-pg-legend-table' });
	const lHead = legendTable.createEl('thead').createEl('tr');
	for (const label of ['Obszar', 'P', 'CZ', 'R', '?']) {
		lHead.createEl('th', { text: label });
	}
	const lBody = legendTable.createEl('tbody');
	const legendRows: Array<{ label: string; tab: PlotGridTabId; counts: typeof legend.arcs }> = [
		{ label: 'Łuki (aspekty)', tab: 'arcs', counts: legend.arcs },
		{ label: 'Oś beatów', tab: 'beats', counts: legend.beats },
		{ label: 'Obsada', tab: 'characters', counts: legend.characters },
		{ label: 'Odsłony / Sekrety', tab: 'secrets', counts: legend.secrets },
	];
	for (const rowSpec of legendRows) {
		const tr = lBody.createEl('tr', {
			cls: callbacks.onOpenTab ? 'is-clickable' : '',
			attr: callbacks.onOpenTab ? { title: `Przejdź do zakładki ${rowSpec.label}` } : {},
		});
		tr.createEl('td', { cls: 'ff-pg-legend-label', text: rowSpec.label });
		tr.createEl('td', { cls: 'ff-pg-legend-num is-pewne', text: String(rowSpec.counts.pewne) });
		tr.createEl('td', { cls: 'ff-pg-legend-num is-czesciowo', text: String(rowSpec.counts.czesciowo) });
		tr.createEl('td', { cls: 'ff-pg-legend-num is-robocze', text: String(rowSpec.counts.robocze) });
		tr.createEl('td', { cls: 'ff-pg-legend-num is-puste', text: String(rowSpec.counts.puste) });
		if (callbacks.onOpenTab) {
			tr.addEventListener('click', () => callbacks.onOpenTab!(rowSpec.tab));
		}
	}

	if (legend.decisions.total > 0) {
		const decBar = legendSection.createDiv('ff-pg-legend-decisions-bar');
		decBar.createSpan({
			text: `Decyzje: ${legend.decisions.otwarte} otwartych (${legend.decisions.readyToDecide} gotowych, ${legend.decisions.blocked} zablok.) · ${legend.decisions.rozstrzygniete} rozstrzygniętych`,
		});
		if (callbacks.onOpenTab) {
			const openDecBtn = decBar.createEl('button', {
				cls: 'ff-pg-action-btn',
				text: 'Dziennik',
				attr: { type: 'button' },
			});
			openDecBtn.addEventListener('click', () => callbacks.onOpenTab!('decisions'));
		}
	}

	const legacyBeatsCount = state.data.beats.filter(b => (b.legacyCellKeys?.length ?? 0) > 0).length;
	if (legacyBeatsCount > 0) {
		const legacyAlert = wrap.createDiv('ff-pg-detected-banner');
		legacyAlert.createSpan({
			cls: 'ff-pg-detected-banner-text',
			text: `${legacyBeatsCount} beatów nadal przechowuje komórki we frontmatterze.`,
		});
		if (callbacks.onFixStructure) {
			const fixBtn = legacyAlert.createEl('button', {
				cls: 'ff-pg-action-btn',
				text: 'Napraw strukturę…',
				attr: { type: 'button' },
			});
			fixBtn.addEventListener('click', () => callbacks.onFixStructure!());
		}
	}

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

	// Kolejka robocza [?] Do wymyślenia
	const allQuestions = collectOpenQuestions({
		arcs: state.data.arcs,
		beats: state.data.beats,
		characters: state.data.characters,
		secrets: state.data.secrets,
		decisions: state.data.decisions,
	});
	if (allQuestions.length > 0) {
		const qSection = wrap.createDiv('ff-pg-questions-section');
		qSection.createDiv({
			cls: 'ff-pg-drawer-section-title',
			text: `DO WYMYŚLENIA (? / [?]) (${allQuestions.length})`,
		});
		const qFilters = qSection.createDiv('ff-pg-arc-defs-filters');
		for (const kind of ['all', 'beat', 'arc', 'character', 'secret', 'decision'] as const) {
			const count = kind === 'all'
				? allQuestions.length
				: allQuestions.filter(item => item.kind === kind).length;
			if (kind !== 'all' && count === 0) continue;
			const btn = qFilters.createEl('button', {
				cls: `ff-pg-pill-btn${state.overviewQuestionsFilter === kind ? ' is-active' : ''}`,
				text: `${QUESTION_KIND_LABELS[kind]} (${count})`,
				attr: { type: 'button' },
			});
			btn.addEventListener('click', () => {
				state.overviewQuestionsFilter = kind;
				callbacks.onRefreshOverview?.();
			});
		}

		const visibleQuestions = state.overviewQuestionsFilter === 'all'
			? allQuestions
			: allQuestions.filter(item => item.kind === state.overviewQuestionsFilter);
		const qList = qSection.createDiv('ff-pg-questions-list');
		for (const item of visibleQuestions.slice(0, 25)) {
			const qRow = qList.createDiv('ff-pg-question-row');
			const qHead = qRow.createDiv('ff-pg-question-head');
			qHead.createSpan({ cls: 'ff-pg-q-badge', text: QUESTION_KIND_LABELS[item.kind] });
			qHead.createSpan({ cls: 'ff-pg-question-title', text: item.title });
			if (item.blocked) {
				qHead.createSpan({ cls: 'ff-pg-decision-blocked', text: 'zablok.' });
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
				text: `Wyświetlono 25 z ${visibleQuestions.length} pozycji. Zawęź filtr powyżej.`,
			});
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
		appendIssueActions(right, app, issue.source, callbacks, issue.action);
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
	action?: ValidationIssue['action'],
): void {
	const file = app.vault.getAbstractFileByPath(source);
	if (!(file instanceof TFile)) return;

	const actions = row.createDiv('ff-pg-val-actions');
	if (action === 'normalize-frontmatter' && callbacks.onNormalizeFrontmatterKeys) {
		actions.createEl('button', { text: 'Ujednolić klucze' })
			.addEventListener('click', () => callbacks.onNormalizeFrontmatterKeys!(source));
	}
	actions.createEl('button', { text: 'Otwórz plik' })
		.addEventListener('click', () => callbacks.onOpenSource?.(source));

	const fm = app.metadataCache.getFileCache(file)?.frontmatter;
	const cls = fm ? frontmatterValue(fm, ['Class']) : undefined;
	if (typeof cls === 'string' && cls.toLowerCase().trim() === 'beat') {
		actions.createEl('button', { text: 'Pokaż w siatce' })
			.addEventListener('click', () => callbacks.onShowBeat?.(source));
	}
}
