import { setIcon } from 'obsidian';
import {
	computeDecisionImpact,
	type AsymmetryWarning,
	type DecisionImpactView,
	type DecisionRefItem,
	type DecisionWarning,
} from '../../../services/decisionImpact';
import { findDecisionById } from '../../../services/openQuestionsLogic';
import { DECISION_STATUS_LABELS } from '../../../models/Decision';
import { createButton } from '../../../ui/button';
import type { PlotGridState } from '../state/PlotGridState';
import type { PlotGridDrawerCallbacks } from './PlotGridDrawer';
import {
	renderArcsBlock,
	renderBeatRelatedDecisions,
	renderBeatsBlock,
	renderSecretsBlock,
} from './DecisionDrawerBeats';

export { renderBeatRelatedDecisions };
export type DecisionDrawerTab = 'depends' | 'direct' | 'further' | 'beats';

/** Renders the approved Variant D decision impact drawer using Obsidian variables. */
export function renderDecisionDrawerView(
	body: HTMLElement,
	state: PlotGridState,
	decisionId: string,
	callbacks: PlotGridDrawerCallbacks,
): void {
	const decision = findDecisionById(state.readGridView().data.decisions, decisionId);
	if (!decision) {
		body.createDiv({
			cls: 'ff-pg-drawer-empty',
			text: `No decision with id "#${decisionId}".`,
		});
		return;
	}

	const impact = computeDecisionImpact(decision, {
		decisions: state.readGridView().data.decisions,
		beats: state.readGridView().data.beats,
		secrets: state.readGridView().data.secrets,
		arcs: state.readGridView().data.arcs,
	});

	const root = body.createDiv('ff-dd-root');
	const activeTab: DecisionDrawerTab = state.readDecisionView().decisionDrawerTab;

	// Summary card
	const card = root.createDiv('ff-dd-summary-card');
	const top = card.createDiv('ff-dd-header-top');
	top.createSpan({ cls: 'ff-dd-id', text: `#${impact.decision.id}` });
	top.createSpan({
		cls: `ff-pg-decision-status is-${impact.decision.status}`,
		text: DECISION_STATUS_LABELS[impact.decision.status],
	});
	if (impact.isSuperseded) {
		top.createSpan({
			cls: 'ff-dd-sup-tag',
			text: `superseded by #${impact.supersededBy.join(', #')}`,
		});
	}

	const quick = top.createDiv('ff-dd-quick-icons');
	if (callbacks.onEditDecision) {
		const editBtn = createButton(quick, 'base', {
			cls: 'ff-pg-inline-action-btn is-icon-only',
			title: 'Edit decision',
			attr: { 'aria-label': 'Edit decision' },
		});
		setIcon(editBtn, 'pencil');
		editBtn.addEventListener('click', () => callbacks.onEditDecision!(impact.decision.filePath));
	}
	const openBtn = createButton(quick, 'base', {
		cls: 'ff-pg-inline-action-btn is-icon-only',
		title: 'Open decision file',
		attr: { 'aria-label': 'Open decision file' },
	});
	setIcon(openBtn, 'external-link');
	openBtn.addEventListener('click', () => callbacks.onOpenFile(impact.decision.filePath));
	const closeBtn = createButton(quick, 'base', {
		cls: 'ff-pg-inline-action-btn is-icon-only',
		title: 'Close drawer',
		attr: { 'aria-label': 'Close drawer' },
	});
	setIcon(closeBtn, 'x');
	closeBtn.addEventListener('click', () => callbacks.onClose());

	card.createEl('h2', { cls: 'ff-pg-drawer-title ff-dd-title', text: impact.decision.question });
	if (impact.decision.resolution) {
		card.createDiv({ cls: 'ff-dd-resolution', text: impact.decision.resolution });
	}

	// Clickable metric tiles acting as tabs
	const metrics = card.createDiv('ff-dd-metrics');
	const tabDefs: Array<{ key: DecisionDrawerTab; val: number; label: string }> = [
		{ key: 'depends', val: impact.dependsOn.length, label: '↑ Depends on' },
		{ key: 'direct', val: impact.directDependents.length, label: '↓ Direct' },
		{ key: 'further', val: impact.furtherDownstream.length, label: '↳ Further' },
		{ key: 'beats', val: impact.pinnedBeats.length, label: '◆ Beats' },
	];
	for (const item of tabDefs) {
		const isActive = activeTab === item.key;
		const tile = createButton(metrics, 'base', {
			cls: `ff-dd-metric${isActive ? ' is-active' : ''}`,
			attr: { 'aria-pressed': isActive ? 'true' : 'false' },
		});
		tile.createDiv({ cls: 'ff-dd-metric-val', text: String(item.val) });
		tile.createDiv({ cls: 'ff-dd-metric-label', text: item.label });
		tile.addEventListener('click', () => {
			if (state.readDecisionView().decisionDrawerTab === item.key) return;
			state.setDecisionDrawerTab(item.key);
			body.empty();
			renderDecisionDrawerView(body, state, decisionId, callbacks);
		});
	}

	if (impact.warnings.length > 0) {
		renderWarningsList(root, impact.warnings, impact.decision.id, callbacks);
	}

	const panel = root.createDiv('ff-dd-tab-panel');
	if (activeTab === 'depends') {
		renderDecisionRefList(
			renderSection(panel, 'DEPENDS ON', 'direct', impact.dependsOn.length),
			impact.dependsOn,
			callbacks,
			'No upstream dependencies.',
		);
		const supSec = renderSection(
			panel,
			'SUPERSESSION',
			'mixed',
			impact.supersedes.length + impact.supersededByItems.length,
		);
		if (impact.supersedes.length > 0) {
			supSec.createDiv({ cls: 'ff-dd-sublabel', text: 'Supersedes' });
			renderDecisionRefList(supSec, impact.supersedes, callbacks, '');
		}
		if (impact.supersededByItems.length > 0) {
			supSec.createDiv({ cls: 'ff-dd-sublabel', text: 'Superseded by' });
			renderDecisionRefList(supSec, impact.supersededByItems, callbacks, '');
		}
		if (impact.supersedes.length === 0 && impact.supersededByItems.length === 0) {
			supSec.createDiv({ cls: 'ff-dd-empty', text: 'No supersession links.' });
		}
	} else if (activeTab === 'direct') {
		renderDecisionRefList(
			renderSection(panel, 'DIRECT DEPENDENTS', 'computed', impact.directDependents.length),
			impact.directDependents,
			callbacks,
			'No decisions depend directly on this one.',
		);
	} else if (activeTab === 'further') {
		renderFurtherList(
			renderSection(panel, 'FURTHER DOWNSTREAM', 'computed', impact.furtherDownstream.length),
			impact,
			callbacks,
		);
	} else {
		renderBeatsBlock(
			renderSection(panel, 'PINNED BEATS', 'direct', impact.pinnedBeats.length),
			impact,
			callbacks,
		);
		renderSecretsBlock(
			renderSection(panel, 'SECRETS & REVEALS', 'computed', impact.secrets.length),
			impact,
			callbacks,
		);
		renderArcsBlock(
			renderSection(panel, 'ARCS', 'computed', impact.arcs.length),
			impact,
			callbacks,
		);
	}
}

function renderSection(
	parent: HTMLElement,
	title: string,
	origin: 'direct' | 'computed' | 'mixed',
	count: number,
): HTMLElement {
	const sec = parent.createDiv('ff-dd-section');
	const head = sec.createDiv('ff-dd-section-head');
	head.createSpan({ cls: 'ff-pg-drawer-section-title', text: `${title} (${count})` });
	if (origin !== 'mixed') {
		head.createSpan({
			cls: `ff-dd-source is-${origin}`,
			text: origin === 'direct' ? 'direct' : 'computed',
		});
	}
	return sec.createDiv('ff-dd-list');
}

function renderWarningsList(
	parent: HTMLElement,
	warnings: DecisionWarning[],
	decisionId: string,
	callbacks: PlotGridDrawerCallbacks,
): void {
	const box = parent.createDiv('ff-dd-warnings');
	for (const w of warnings) {
		const row = box.createDiv(`ff-dd-warning is-${w.severity}`);
		const icon = row.createSpan({ cls: 'ff-dd-warning-icon' });
		setIcon(icon, w.severity === 'warn' ? 'alert-triangle' : 'info');
		row.createSpan({ cls: 'ff-dd-warning-text', text: w.message });
		if (w.asymmetry && callbacks.onSyncDecisionLink) {
			const asym: AsymmetryWarning = w.asymmetry;
			const syncBtn = createButton(row, 'base', {
				cls: 'ff-pg-inline-action-btn ff-dd-sync-btn',
				text: 'Sync',
				title: 'Add missing inverse link on the other decision',
			});
			syncBtn.addEventListener('click', () => {
				void callbacks.onSyncDecisionLink!(decisionId, asym);
			});
		}
	}
}

function renderDecisionRefList(
	container: HTMLElement,
	items: DecisionRefItem[],
	callbacks: PlotGridDrawerCallbacks,
	emptyText: string,
): void {
	if (items.length === 0) {
		if (emptyText) container.createDiv({ cls: 'ff-dd-empty', text: emptyText });
		return;
	}
	for (const item of items) {
		if (item.missing || !item.decision) {
			const row = container.createDiv('ff-dd-item is-missing');
			row.createSpan({ cls: 'ff-dd-item-id', text: `#${item.rawId}` });
			row.createSpan({ cls: 'ff-dd-item-text', text: 'Missing decision file' });
			continue;
		}
		const dec = item.decision;
		const btn = createButton(container, 'base', { cls: 'ff-dd-item' });
		btn.addEventListener('click', () => callbacks.onOpenDecision?.(dec.id));
		btn.createSpan({ cls: 'ff-dd-item-id', text: `#${dec.id}` });
		btn.createSpan({ cls: 'ff-dd-item-text', text: dec.question });
		btn.createSpan({
			cls: `ff-pg-decision-status is-${dec.status}`,
			text: DECISION_STATUS_LABELS[dec.status],
		});
		if (item.supersededBy.length > 0) {
			btn.createSpan({ cls: 'ff-dd-sup-tag', text: `superseded by #${item.supersededBy.join(', #')}` });
		}
	}
}

function renderFurtherList(
	container: HTMLElement,
	impact: DecisionImpactView,
	callbacks: PlotGridDrawerCallbacks,
): void {
	if (impact.furtherDownstream.length === 0) {
		container.createDiv({ cls: 'ff-dd-empty', text: 'No further downstream decisions.' });
		return;
	}
	for (const item of impact.furtherDownstream) {
		const btn = createButton(container, 'base', { cls: 'ff-dd-item' });
		btn.addEventListener('click', () => callbacks.onOpenDecision?.(item.decision.id));
		btn.createSpan({ cls: 'ff-dd-dist', text: `+${item.distance}` });
		btn.createSpan({ cls: 'ff-dd-item-id', text: `#${item.decision.id}` });
		btn.createSpan({ cls: 'ff-dd-item-text', text: item.decision.question });
		btn.createSpan({
			cls: `ff-pg-decision-status is-${item.decision.status}`,
			text: DECISION_STATUS_LABELS[item.decision.status],
		});
		if (item.supersededBy.length > 0) {
			btn.createSpan({ cls: 'ff-dd-sup-tag', text: `superseded by #${item.supersededBy.join(', #')}` });
		}
	}
}
