import type { PlotGridState } from '../state/PlotGridState';
import { cellKey, cellValue, getEntryStatuses } from '../../../services/PlotGridReader';
import {
	DEFAULT_ENTRY_CONFIDENCE,
	ENTRY_CONFIDENCE_LABELS,
	ENTRY_CONFIDENCE_ORDER,
	type EntryConfidence,
} from '../../../models/EntryConfidence';
import { renderConfidenceIcon } from '../../../ui/confidenceIcon';

export type ConfidenceCounts = Record<EntryConfidence, number>;

/** Counts cell entries by confidence level. */
export function computeConfidenceCounts(state: PlotGridState): ConfidenceCounts {
	const counts: ConfidenceCounts = { approved: 0, partial: 0, proposed: 0, open: 0 };
	for (const beat of state.readGridView().data.beats) {
		for (const col of state.readGridView().data.cols) {
			const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
			const leaves = col.leaves.length > 0 ? col.leaves : [null];
			for (const sub of leaves) {
				const values = cellValue(beat, col.source.id, sub, colType);
				if (values.length === 0) {
					counts.open++;
					continue;
				}
				const statuses = getEntryStatuses(beat, cellKey(col.source.id, sub, colType)) ?? [];
				values.forEach((_value, index) => {
					counts[statuses[index] ?? DEFAULT_ENTRY_CONFIDENCE]++;
				});
			}
		}
	}
	return counts;
}

export function renderConfidenceCounters(container: HTMLElement, counts: ConfidenceCounts): HTMLElement {
	const wrap = container.createDiv('ff-pg-confidence-counters');
	for (const level of ENTRY_CONFIDENCE_ORDER) {
		const badge = wrap.createSpan({ cls: `ff-pg-confidence-badge is-${level}` });
		renderConfidenceIcon(badge.createSpan(), level);
		badge.createSpan({ text: String(counts[level]) });
		badge.setAttribute('title', `Entries: ${ENTRY_CONFIDENCE_LABELS[level]} — ${counts[level]}`);
	}
	return wrap;
}
