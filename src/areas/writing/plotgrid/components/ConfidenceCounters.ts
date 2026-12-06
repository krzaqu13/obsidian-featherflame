import type { PlotGridState } from '../state/PlotGridState';
import { cellKey, cellValue, getEntryStatuses } from '../../../../services/PlotGridReader';
import {
	DEFAULT_ENTRY_CONFIDENCE,
	ENTRY_CONFIDENCE_LABELS,
	ENTRY_CONFIDENCE_ORDER,
	type EntryConfidence,
} from '../../../../models/EntryConfidence';

export type ConfidenceCounts = Record<EntryConfidence, number>;

/** Liczy wpisy według poziomu pewności — odpowiednik arkusza „Legenda". */
export function computeConfidenceCounts(state: PlotGridState): ConfidenceCounts {
	const counts: ConfidenceCounts = { pewne: 0, czesciowo: 0, robocze: 0, puste: 0 };
	for (const beat of state.data.beats) {
		for (const col of state.data.cols) {
			const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
			const leaves = col.leaves.length > 0 ? col.leaves : [null];
			for (const sub of leaves) {
				const values = cellValue(beat, col.source.id, sub, colType);
				if (values.length === 0) {
					counts.puste++;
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
		const badge = wrap.createSpan({
			cls: `ff-pg-confidence-badge is-${level}`,
			text: `${ENTRY_CONFIDENCE_LABELS[level]} ${counts[level]}`,
		});
		badge.setAttribute('title', `Wpisy: ${ENTRY_CONFIDENCE_LABELS[level]} — ${counts[level]}`);
	}
	return wrap;
}
