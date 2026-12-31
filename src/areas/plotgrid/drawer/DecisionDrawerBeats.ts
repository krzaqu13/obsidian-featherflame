import { setIcon } from 'obsidian';
import type { SecretEventKind } from '../../../models/Secret';
import type { DecisionImpactView } from '../../../services/decisionImpact';
import { createButton } from '../../../ui/button';
import { renderStyledSelect } from '../../../ui/select';
import type { PlotGridState } from '../state/PlotGridState';
import type { PlotGridDrawerCallbacks } from './PlotGridDrawer';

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
	const related = state.readGridView().data.decisions.filter(decision =>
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

export function renderBeatsBlock(
	container: HTMLElement,
	impact: DecisionImpactView,
	callbacks: PlotGridDrawerCallbacks,
): void {
	if (impact.pinnedBeats.length === 0) {
		container.createDiv({
			cls: 'ff-dd-empty',
			text: 'No beats pinned yet. Pin beats to compute linked secrets and arcs.',
		});
	} else {
		for (const pb of impact.pinnedBeats) {
			const row = container.createDiv('ff-dd-item-row');
			if (pb.missing || !pb.beat) {
				const miss = row.createDiv('ff-dd-item is-missing');
				miss.createSpan({ cls: 'ff-dd-item-text', text: `Missing beat: ${pb.rawRef}` });
			} else {
				const beat = pb.beat;
				const btn = createButton(row, 'base', { cls: 'ff-dd-item' });
				btn.addEventListener('click', () => {
					if (callbacks.onShowBeat) callbacks.onShowBeat(beat.filePath);
					else callbacks.onOpenFile(beat.filePath);
				});
				const icon = btn.createSpan({ cls: 'ff-dd-item-icon' });
				setIcon(icon, 'bookmark');
				btn.createSpan({ cls: 'ff-dd-item-text', text: beat.name });
			}
			if (callbacks.onUnpinBeat) {
				const unpin = createButton(row, 'base', {
					cls: 'ff-pg-inline-action-btn is-icon-only',
					title: 'Unpin beat',
					attr: { 'aria-label': `Unpin ${pb.beat?.name ?? pb.rawRef}` },
				});
				setIcon(unpin, 'x');
				unpin.addEventListener('click', () => {
					const keys = pb.beat ? [pb.rawRef, pb.beat.id ?? '', pb.beat.name] : [pb.rawRef];
					void callbacks.onUnpinBeat!(impact.decision.filePath, keys);
				});
			}
		}
	}

	if (callbacks.onPinBeat && impact.availableBeats.length > 0) {
		const pinRow = container.createDiv('ff-dd-pin-row');
		renderStyledSelect(pinRow, {
			value: '',
			emptyLabel: '+ Pin a beat…',
			allowEmpty: true,
			fullWidth: true,
			searchable: true,
			choices: impact.availableBeats.map(b => ({
				value: b.id || b.name,
				label: `${b.order ? `#${b.order} ` : ''}${b.name}`,
			})),
			onChange: async (ref) => {
				if (!ref) return;
				await callbacks.onPinBeat!(impact.decision.filePath, ref);
			},
		});
	}
}

export function renderSecretsBlock(
	container: HTMLElement,
	impact: DecisionImpactView,
	callbacks: PlotGridDrawerCallbacks,
): void {
	if (impact.secrets.length === 0) {
		container.createDiv({ cls: 'ff-dd-empty', text: 'No secrets linked via pinned beats.' });
		return;
	}
	for (const group of impact.secrets) {
		const card = container.createDiv(`ff-dd-subcard${group.missing ? ' is-missing' : ''}`);
		if (group.secret) {
			const btn = createButton(card, 'base', { cls: 'ff-dd-item' });
			btn.createSpan({ cls: 'ff-dd-item-id', text: group.secretId });
			btn.createSpan({ cls: 'ff-dd-item-text', text: group.secret.title || group.secretId });
			btn.addEventListener('click', () => callbacks.onOpenFile(group.secret!.filePath));
		} else {
			card.createSpan({ cls: 'ff-dd-item-id', text: group.secretId });
			card.createSpan({ cls: 'ff-dd-item-text', text: 'Missing secret file' });
		}
		for (const ev of group.events) {
			const evRow = card.createDiv('ff-dd-secret-ev');
			evRow.createSpan({ text: ev.beat.name });
			const tags = evRow.createDiv('ff-dd-chips');
			for (const kind of ev.kinds) {
				tags.createSpan({ cls: 'ff-dd-event-tag', text: EVENT_LABELS[kind] });
			}
		}
	}
}

export function renderArcsBlock(
	container: HTMLElement,
	impact: DecisionImpactView,
	callbacks: PlotGridDrawerCallbacks,
): void {
	if (impact.arcs.length === 0) {
		container.createDiv({ cls: 'ff-dd-empty', text: 'No arcs with text entries in pinned beats.' });
		return;
	}
	for (const item of impact.arcs) {
		const btn = createButton(container, 'base', { cls: 'ff-dd-item' });
		btn.createSpan({ cls: 'ff-dd-item-text', text: item.arc.name });
		btn.createSpan({
			cls: 'ff-dd-dist',
			text: `${item.entryCount} ${item.entryCount === 1 ? 'entry' : 'entries'}`,
		});
		btn.addEventListener('click', () => {
			if (callbacks.onShowInPlotGrid) callbacks.onShowInPlotGrid(item.arc.id, item.beats[0]?.filePath);
		});
	}
}
