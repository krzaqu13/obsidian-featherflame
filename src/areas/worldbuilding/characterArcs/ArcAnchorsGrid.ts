import type { Beat } from '../../../models/Beat';
import type { ArcElementDef } from '../../../models/StructureProfile';
import { countTotalEnabledAnchors, hasAnchorOnBeat } from '../../../services/arcAxisLogic';
import { getAnchorColorVar, getAnchorHex } from './arcStudioColors';

export interface ArcAnchorsGridOptions {
	arcId: string;
	beats: Beat[];
	anchors: ArcElementDef[];
	selectedBeatPath?: string;
	onToggleAnchor: (beatFilePath: string, anchorDef: ArcElementDef) => void;
}

/**
 * Renders the anchor toggle grid aligned 1:1 with the chart's 132px left rail and beat columns.
 */
export function renderArcAnchorsGrid(container: HTMLElement, opts: ArcAnchorsGridOptions): HTMLElement {
	const wrap = container.createDiv('ff-arc-anchors');

	const head = wrap.createDiv('ff-arc-anchors-head');
	head.createSpan({ cls: 'ff-arc-eyebrow', text: 'Kotwice łuku' });
	head.createSpan({
		cls: 'ff-arc-anchors-hint',
		text: 'Kliknij komórkę, żeby postawić lub zdjąć kotwicę.',
	});

	if (opts.beats.length === 0 || opts.anchors.length === 0) {
		wrap.createDiv({
			cls: 'ff-arc-anchors-hint',
			text: opts.anchors.length === 0
				? 'Brak zdefiniowanych kotwic w aktywnym szablonie struktury.'
				: 'Brak beatów do pokazania.',
		});
		return wrap;
	}

	const counts = countTotalEnabledAnchors(opts.beats, opts.arcId, opts.anchors);
	head.createSpan({
		cls: 'ff-arc-anchors-summary',
		text: `${counts.enabled} z ${counts.total} kotwic włączonych`,
	});

	for (const anchorDef of opts.anchors) {
		const row = wrap.createDiv('ff-arc-anchor-row');
		const labelColor = getAnchorColorVar(anchorDef.key);
		const hex = getAnchorHex(anchorDef.key);

		const label = row.createDiv({
			cls: 'ff-arc-anchor-label',
			text: anchorDef.name || anchorDef.key,
		});
		label.style.color = labelColor;
		if (!anchorDef.multi) {
			label.setAttribute('title', `${anchorDef.name || anchorDef.key} — maksymalnie jeden beat na łuk (przenoszenie)`);
		}

		for (const beat of opts.beats) {
			const active = hasAnchorOnBeat(beat, opts.arcId, anchorDef.key);
			const isSelectedCol = beat.filePath === opts.selectedBeatPath;

			const cell = row.createEl('button', {
				cls: `ff-arc-anchor-cell${active ? ' is-active' : ''}${isSelectedCol ? ' is-selected-col' : ''}`,
				attr: {
					type: 'button',
					'aria-pressed': String(active),
					'aria-label': `${anchorDef.name || anchorDef.key}, beat ${beat.order} ${beat.name}, ${active ? 'ustawiona' : 'pusta'}`,
					title: `${anchorDef.name || anchorDef.key} · ${beat.name}`,
				},
			});

			const dot = cell.createSpan('ff-arc-anchor-dot');
			if (active) {
				dot.style.background = labelColor;
				dot.style.boxShadow = `0 0 0 3px ${hex}33`;
			}

			cell.addEventListener('click', () => opts.onToggleAnchor(beat.filePath, anchorDef));
		}
	}

	return wrap;
}
