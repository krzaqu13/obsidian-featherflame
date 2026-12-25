import type { Arc } from '../../../models/Arc';
import type { Beat } from '../../../models/Beat';
import type { ArcElementDef } from '../../../models/StructureProfile';
import { plural } from '../../../i18n';
import {
	countArcWarnings,
	getBeatArcPosition,
	hasAnchorOnBeat,
	type ArcValidationItem,
} from '../../../services/arcAxisLogic';
import { buildSectionId } from '../../../services/beatSectionsLogic';
import { renderArcInspectorStepper } from './ArcInspectorStepper';
import { getAnchorColorVar, getAnchorHex } from './arcStudioColors';

export interface StudioBeatInspectorOptions {
	arc: Arc;
	beat?: Beat;
	anchors: ArcElementDef[];
	validations: ArcValidationItem[];
	inRightSidebar?: boolean;
	onSetPosition: (beatFilePath: string, value: number) => void;
	onClearPosition: (beatFilePath: string) => void;
	onToggleAnchor: (beatFilePath: string, anchorDef: ArcElementDef) => void;
	onJumpToBeat: (beatFilePath: string) => void;
}

function getBeatEntryGroups(arc: Arc, beat: Beat): Array<{ label: string; entries: string[] }> {
	if (arc.subcolumns && arc.subcolumns.length > 0) {
		return arc.subcolumns.map(sub => {
			const slugKey = buildSectionId('arc', arc.id, sub.slug);
			const labelKey = buildSectionId('arc', arc.id, sub.label);
			const raw = beat.cells[slugKey] ?? beat.cells[labelKey] ?? [];
			return {
				label: sub.label,
				entries: raw.filter(e => e.trim().length > 0),
			};
		});
	}
	if (arc.subcolumnNames.length > 0) {
		return arc.subcolumnNames.map(name => {
			const key = buildSectionId('arc', arc.id, name);
			const raw = beat.cells[key] ?? [];
			return {
				label: name,
				entries: raw.filter(e => e.trim().length > 0),
			};
		});
	}
	const singleKey = buildSectionId('arc', arc.id, null);
	const raw = beat.cells[singleKey] ?? [];
	return [{
		label: arc.name,
		entries: raw.filter(e => e.trim().length > 0),
	}];
}

function severityLabel(severity: ArcValidationItem['severity']): string {
	switch (severity) {
		case 'info': return 'Info';
		case 'warning': return 'Needs work';
		case 'ok': return 'OK';
	}
}

export function renderStudioBeatInspector(
	container: HTMLElement,
	opts: StudioBeatInspectorOptions,
): HTMLElement {
	const aside = container.createEl('aside', {
		cls: `ff-arc-inspector${opts.inRightSidebar ? ' is-in-right-sidebar' : ''}`,
	});
	const { arc, beat, anchors, validations } = opts;

	if (!beat) {
		const emptyBeat = aside.createDiv();
		emptyBeat.createDiv({ cls: 'ff-arc-eyebrow', text: 'Beat inspector' });
		emptyBeat.createDiv({
			cls: 'ff-arc-beat-stats',
			text: 'Select a beat on the chart or below the X-axis.',
		});
	} else {
		// 1. Beat header
		const header = aside.createDiv();
		const metaRow = header.createDiv('ff-arc-beat-meta');
		metaRow.createSpan({ cls: 'ff-arc-beat-order', text: `Beat ${beat.order}` });
		metaRow.createSpan({ cls: 'ff-arc-act-pill', text: `Act ${beat.act}` });
		header.createEl('h2', { cls: 'ff-arc-beat-title', text: beat.name });
		header.createDiv({
			cls: 'ff-arc-beat-stats',
			text: `Tension ${beat.tension ?? '—'}/10 · Pacing ${beat.pacing ?? '—'}/10`,
		});

		// 2. Stepper (-5..+5)
		renderArcInspectorStepper(aside, {
			value: getBeatArcPosition(beat, arc.id),
			onSetPosition: (val) => opts.onSetPosition(beat.filePath, val),
			onClearPosition: () => opts.onClearPosition(beat.filePath),
		});

		// 3. Anchor pills in this beat
		if (anchors.length > 0) {
			const pillsSec = aside.createDiv();
			pillsSec.createDiv({ cls: 'ff-arc-eyebrow', text: 'Anchors in this beat' });
			const pillsWrap = pillsSec.createDiv('ff-arc-pills-wrap');
			for (const anchorDef of anchors) {
				const active = hasAnchorOnBeat(beat, arc.id, anchorDef.key);
				const colorVar = getAnchorColorVar(anchorDef.key);
				const hex = getAnchorHex(anchorDef.key);
				const pill = pillsWrap.createEl('button', {
					cls: `ff-arc-anchor-pill${active ? ' is-active' : ''}`,
					text: anchorDef.name || anchorDef.key,
					attr: {
						type: 'button',
						'aria-pressed': String(active),
					},
				});
				if (active) {
					pill.style.borderColor = colorVar;
					pill.style.background = `${hex}26`;
				}
				pill.addEventListener('click', () => opts.onToggleAnchor(beat.filePath, anchorDef));
			}
		}

		// 4. Read-only beat entries from PlotGrid cells
		const entriesSec = aside.createDiv();
		entriesSec.createDiv({ cls: 'ff-arc-eyebrow', text: 'Beat notes' });
		const groupsWrap = entriesSec.createDiv('ff-arc-entries-list');
		for (const group of getBeatEntryGroups(arc, beat)) {
			const groupEl = groupsWrap.createDiv();
			groupEl.createDiv({ cls: 'ff-arc-entry-group-label', text: group.label });
			if (group.entries.length === 0) {
				groupEl.createDiv({ cls: 'ff-arc-entry-empty', text: 'No entry' });
			} else {
				const cards = groupEl.createDiv('ff-arc-entry-cards');
				for (const entry of group.entries) {
					cards.createDiv({ cls: 'ff-arc-entry-card', text: entry });
				}
			}
		}
	}

	// 5. Validations panel (always visible for the active arc)
	const valSec = aside.createDiv();
	const valHead = valSec.createDiv('ff-arc-validations-head');
	valHead.createSpan({ cls: 'ff-arc-eyebrow', text: 'Arc validations' });
	const warnCount = countArcWarnings(validations);
	if (warnCount > 0) {
		valHead.createSpan({
			cls: 'ff-arc-pill-badge is-warning',
			text: plural(warnCount, 'warning'),
		});
	}

	const valList = valSec.createDiv('ff-arc-validations-list');
	if (validations.length === 0) {
		valList.createDiv({ cls: 'ff-arc-entry-empty', text: 'No validation issues.' });
	} else {
		for (const item of validations) {
			const card = valList.createDiv('ff-arc-validation-card');
			card.createSpan({
				cls: `ff-arc-val-badge is-${item.severity}`,
				text: severityLabel(item.severity),
			});
			const body = card.createDiv('ff-arc-val-body');
			body.createDiv({ cls: 'ff-arc-val-title', text: item.title });
			body.createDiv({ cls: 'ff-arc-val-msg', text: item.message });

			if (item.targetBeatPath) {
				const target = item.targetBeatPath;
				const jumpBtn = card.createEl('button', {
					cls: 'ff-arc-btn-mini',
					text: 'Show beat',
					attr: { type: 'button' },
				});
				jumpBtn.addEventListener('click', () => opts.onJumpToBeat(target));
			}
		}
	}

	return aside;
}
