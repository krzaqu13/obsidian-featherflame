import { setIcon } from 'obsidian';
import { DECISION_STATUS_LABELS } from '../../../models/Decision';
import type { SecretEventKind } from '../../../models/Secret';
import {
	computeDecisionImpact,
	type DecisionImpactView,
	type DecisionRefItem,
	type DecisionWarning,
} from '../../../services/decisionImpact';
import { findDecisionById } from '../../../services/openQuestionsLogic';
import { createButton } from '../../../ui/button';
import type { PlotGridState } from '../state/PlotGridState';
import type { PlotGridDrawerCallbacks } from './PlotGridDrawer';

export type DecisionDrawerTab = 'depends' | 'direct' | 'further' | 'beats';

const EVENT_LABELS: Record<SecretEventKind, string> = {
	seed: 'seed',
	partial: 'partial',
	reveal: 'reveal',
	undermine: 'undermine',
};

/** Renders related decisions for a beat, even when the beat has no scenes. */
export function renderBeatRelatedDecisions(
	body: HTMLElement,
	state: PlotGridState,
	beat: { id?: string; name: string },
	callbacks: PlotGridDrawerCallbacks,
): void {
	const related = state.data.decisions.filter(decision =>
		decision.relatedBeats?.some(ref => {
			const trimmed = ref.trim().toLowerCase();
			return (beat.id && trimmed === beat.id.toLowerCase()) || trimmed === beat.name.toLowerCase();
		}),
	);
	if (related.length === 0) return;
	const section = body.createDiv('ff-pg-drawer-section');
	section.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'RELATED DECISIONS' });
	const list = section.createDiv('ff-pg-related-scene-list');
	for (const decision of related) {
		const link = createButton(list, 'base', {
			text: `#${decision.id} — ${decision.question}`,
			cls: 'ff-pg-related-scene-link',
		});
		link.addEventListener('click', () => callbacks.onOpenDecision?.(decision.id));
	}
}

/** Renders the Variant D decision impact drawer using Obsidian variables and shared UI helpers. */
export function renderDecisionDrawerView(
	body: HTMLElement,
	state: PlotGridState,
	decisionId: string,
	callbacks: PlotGridDrawerCallbacks,
): void {
	const decision = findDecisionById(state.data.decisions, decisionId);
	if (!decision) {
		body.createDiv({
			cls: 'ff-pg-drawer-empty',
			text: `No decision with id "#${decisionId}".`,
		});
		return;
	}

	const impact = computeDecisionImpact(decision, {
		decisions: state.data.decisions,
		beats: state.data.beats,
		secrets: state.data.secrets,
		arcs: state.data.arcs,
	});

	const root = body.createDiv('ff-dd-root');
	const activeTab: DecisionDrawerTab = state.decisionDrawerTab;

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
			if (state.decisionDrawerTab === item.key) return;
			state.decisionDrawerTab = item.key;
			body.empty();
			renderDecisionDrawerView(body, state, decisionId, callbacks);
		});
	}

	if (impact.warnings.length > 0) {
		renderWarningsList(root, impact.warnings);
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
			renderSubLabel(supSec, 'Supersedes');
			renderDecisionRefList(supSec, impact.supersedes, callbacks, '');
		}
		if (impact.supersededByItems.length > 0) {
			renderSubLabel(supSec, 'Superseded by');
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

function renderSubLabel(container: HTMLElement, text: string): void {
	container.createDiv({ cls: 'ff-dd-sublabel', text });
}

function renderSection(
	parent: HTMLElement,
	title: string,
	origin: 'direct' | 'computed' | 'mixed',
	count: number,
): HTMLElement {
	const sec = parent.createDiv('ff-dd-section');
	const head = sec.createDiv('ff-dd-section-head');
	head.createSpan({ cls: 'ff-pg-drawer-section-title', text: title });
	head.createSpan({ cls: 'ff-dd-count', text: String(count) });
	head.createSpan({ cls: `ff-dd-origin is-${origin}`, text: origin.toUpperCase() });
	return sec.createDiv('ff-dd-section-body');
}

function renderWarningsList(parent: HTMLElement, warnings: DecisionWarning[]): void {
	const box = parent.createDiv('ff-dd-warnings');
	for (const w of warnings) {
		const row = box.createDiv(`ff-dd-warning is-${w.severity}`);
		const icon = row.createSpan({ cls: 'ff-dd-warning-icon' });
		setIcon(icon, w.severity === 'warn' ? 'alert-triangle' : 'info');
		row.createSpan({ cls: 'ff-dd-warning-text', text: w.message });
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
		const row = container.createDiv(`ff-dd-item${item.missing ? ' is-missing' : ''}`);
		if (item.missing || !item.decision) {
			row.createSpan({ cls: 'ff-dd-item-id', text: `#${item.rawId}` });
			row.createSpan({ cls: 'ff-dd-item-title', text: 'Missing decision file' });
			continue;
		}
		const dec = item.decision;
		const btn = createButton(row, 'base', { cls: 'ff-dd-item-btn' });
		btn.addEventListener('click', () => callbacks.onOpenDecision?.(dec.id));
		btn.createSpan({ cls: 'ff-dd-item-id', text: `#${dec.id}` });
		btn.createSpan({ cls: 'ff-dd-item-title', text: dec.question });
		btn.createSpan({
			cls: `ff-pg-decision-status is-${dec.status}`,
			text: DECISION_STATUS_LABELS[dec.status],
		});
		if (item.supersededBy.length > 0) {
			row.createSpan({
				cls: 'ff-dd-sup-tag',
				text: `superseded by #${item.supersededBy.join(', #')}`,
			});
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
		const row = container.createDiv('ff-dd-item');
		const btn = createButton(row, 'base', { cls: 'ff-dd-item-btn' });
		btn.addEventListener('click', () => callbacks.onOpenDecision?.(item.decision.id));
		btn.createSpan({ cls: 'ff-dd-step-badge', text: `+${item.distance}` });
		btn.createSpan({ cls: 'ff-dd-item-id', text: `#${item.decision.id}` });
		btn.createSpan({ cls: 'ff-dd-item-title', text: item.decision.question });
		btn.createSpan({
			cls: `ff-pg-decision-status is-${item.decision.status}`,
			text: DECISION_STATUS_LABELS[item.decision.status],
		});
		if (item.supersededBy.length > 0) {
			row.createSpan({
				cls: 'ff-dd-sup-tag',
				text: `superseded by #${item.supersededBy.join(', #')}`,
			});
		}
	}
}

function renderBeatsBlock(
	container: HTMLElement,
	impact: DecisionImpactView,
	callbacks: PlotGridDrawerCallbacks,
): void {
	if (impact.pinnedBeats.length === 0) {
		container.createDiv({
			cls: 'ff-dd-empty',
			text: 'No beats pinned yet. Pin beats to compute linked secrets and arcs.',
		});
		return;
	}
	for (const pb of impact.pinnedBeats) {
		const row = container.createDiv(`ff-dd-item${pb.missing ? ' is-missing' : ''}`);
		if (pb.missing || !pb.beat) {
			row.createSpan({ cls: 'ff-dd-item-title', text: `Missing beat: ${pb.rawRef}` });
			continue;
		}
		const beat = pb.beat;
		const btn = createButton(row, 'base', { cls: 'ff-dd-item-btn' });
		btn.addEventListener('click', () => {
			if (callbacks.onShowBeat) callbacks.onShowBeat(beat.filePath);
			else callbacks.onOpenFile(beat.filePath);
		});
		const icon = btn.createSpan({ cls: 'ff-dd-item-icon' });
		setIcon(icon, 'bookmark');
		btn.createSpan({ cls: 'ff-dd-item-title', text: beat.name });
	}
}

function renderSecretsBlock(
	container: HTMLElement,
	impact: DecisionImpactView,
	callbacks: PlotGridDrawerCallbacks,
): void {
	if (impact.secrets.length === 0) {
		container.createDiv({ cls: 'ff-dd-empty', text: 'No secrets linked via pinned beats.' });
		return;
	}
	for (const group of impact.secrets) {
		const card = container.createDiv(`ff-dd-group${group.missing ? ' is-missing' : ''}`);
		const head = card.createDiv('ff-dd-group-head');
		if (group.secret && callbacks.onOpenFile) {
			const link = createButton(head, 'base', { cls: 'ff-dd-item-btn' });
			link.createSpan({ cls: 'ff-dd-item-id', text: group.secretId });
			link.createSpan({ cls: 'ff-dd-item-title', text: group.secret.title || group.secretId });
			link.addEventListener('click', () => callbacks.onOpenFile(group.secret!.filePath));
		} else {
			head.createSpan({ cls: 'ff-dd-item-id', text: group.secretId });
			head.createSpan({ cls: 'ff-dd-item-title', text: 'Missing secret file' });
		}
		for (const ev of group.events) {
			const evRow = card.createDiv('ff-dd-group-sub');
			evRow.createSpan({ cls: 'ff-dd-group-sub-name', text: ev.beat.name });
			const tags = evRow.createDiv('ff-dd-event-tags');
			for (const kind of ev.kinds) {
				tags.createSpan({ cls: 'ff-dd-event-tag', text: EVENT_LABELS[kind] });
			}
		}
	}
}

function renderArcsBlock(
	container: HTMLElement,
	impact: DecisionImpactView,
	callbacks: PlotGridDrawerCallbacks,
): void {
	if (impact.arcs.length === 0) {
		container.createDiv({ cls: 'ff-dd-empty', text: 'No arcs with text entries in pinned beats.' });
		return;
	}
	for (const item of impact.arcs) {
		const row = container.createDiv('ff-dd-item');
		const btn = createButton(row, 'base', { cls: 'ff-dd-item-btn' });
		btn.createSpan({ cls: 'ff-dd-item-title', text: item.arc.name });
		btn.createSpan({
			cls: 'ff-dd-count',
			text: `${item.entryCount} ${item.entryCount === 1 ? 'entry' : 'entries'}`,
		});
		btn.addEventListener('click', () => {
			if (callbacks.onShowInPlotGrid) callbacks.onShowInPlotGrid(item.arc.id, item.beats[0]?.filePath);
		});
	}
}
