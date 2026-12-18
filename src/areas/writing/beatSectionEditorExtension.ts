/**
 * CodeMirror 6 extension for beat notes (Snowflake Method pattern):
 * - in Live Preview mode, replaces marker lines `<!-- firefly:section:...:start/end -->`
 *   with a grayed-out label and a lock icon,
 * - protects markers from accidental editing and deletion (`atomicRanges` + `transactionFilter`),
 * - in empty sections, shows a placeholder that is not saved to the file ("Write here…").
 */
import {
	Annotation,
	EditorState,
	RangeSetBuilder,
	StateField,
	type Extension,
} from '@codemirror/state';
import {
	Decoration,
	EditorView,
	WidgetType,
	type DecorationSet,
} from '@codemirror/view';
import { editorLivePreviewField, setIcon } from 'obsidian';
import { parseEntryStatusCode, type EntryConfidence } from '../../models/EntryConfidence';
import { parseSectionId } from '../../services/beatSectionsLogic';
import { renderConfidenceIcon } from '../../ui/confidenceIcon';

const MARKER_LINE_RE = /^<!--\s*firefly:section:([^\s:]+):(start|end)\s*-->$/;
const CONFIDENCE_BULLET_RE = /^(\s*[-*]\s+)(\((A|PT|PR|\?)\))(?:\s|$)/;

/** Annotation that lets the plugin programmatically modify section markers in the open editor. */
export const allowBeatMarkerMutation = Annotation.define<boolean>();

interface MarkerLineInfo {
	sectionId: string;
	bound: 'start' | 'end';
	from: number;
	to: number;
	lineNumber: number;
}

class SectionMarkerWidget extends WidgetType {
	constructor(
		private readonly sectionId: string,
		private readonly bound: 'start' | 'end',
		private readonly labelResolver?: (sectionId: string) => string,
	) {
		super();
	}

	override eq(other: SectionMarkerWidget): boolean {
		return this.sectionId === other.sectionId && this.bound === other.bound;
	}

	override toDOM(): HTMLElement {
		const wrap = document.createElement('span');
		wrap.className = `ff-beat-section-marker is-${this.bound}`;
		wrap.setAttribute('aria-label', `Section ${this.sectionId} (${this.bound})`);

		const iconEl = document.createElement('span');
		iconEl.className = 'ff-beat-section-marker-icon';
		setIcon(iconEl, 'lock');
		wrap.appendChild(iconEl);

		const textEl = document.createElement('span');
		textEl.className = 'ff-beat-section-marker-label';
		const resolved = this.labelResolver ? this.labelResolver(this.sectionId) : formatFallbackLabel(this.sectionId);
		textEl.textContent = this.bound === 'start' ? resolved : `end: ${resolved}`;
		wrap.appendChild(textEl);

		return wrap;
	}

	override ignoreEvent(): boolean {
		return true;
	}
}

class EmptySectionPlaceholderWidget extends WidgetType {
	constructor(private readonly insertPos: number) {
		super();
	}

	override eq(other: EmptySectionPlaceholderWidget): boolean {
		return this.insertPos === other.insertPos;
	}

	override toDOM(view: EditorView): HTMLElement {
		const el = document.createElement('span');
		el.className = 'ff-beat-section-placeholder';
		el.textContent = 'Write here…';
		el.addEventListener('mousedown', event => {
			event.preventDefault();
			const line = view.state.doc.lineAt(this.insertPos);
			const targetPos = line.to;
			view.dispatch({
				changes: { from: targetPos, to: targetPos, insert: '\n- (PR) ' },
				selection: { anchor: targetPos + 8 },
			});
			view.focus();
		});
		return el;
	}

	override ignoreEvent(): boolean {
		return false;
	}
}

class ConfidenceIconWidget extends WidgetType {
	constructor(private readonly confidence: EntryConfidence) {
		super();
	}

	override eq(other: ConfidenceIconWidget): boolean {
		return this.confidence === other.confidence;
	}

	override toDOM(): HTMLElement {
		const span = document.createElement('span');
		span.className = 'ff-beat-confidence-widget';
		renderConfidenceIcon(span, this.confidence);
		return span;
	}

	override ignoreEvent(): boolean {
		return false;
	}
}

function formatFallbackLabel(sectionId: string): string {
	const parsed = parseSectionId(sectionId);
	if (!parsed) return sectionId;
	return parsed.subSlug ? `${parsed.ownerId} · ${parsed.subSlug}` : parsed.ownerId;
}

function collectMarkerLines(state: EditorState): MarkerLineInfo[] {
	const result: MarkerLineInfo[] = [];
	const doc = state.doc;
	for (let lineNum = 1; lineNum <= doc.lines; lineNum++) {
		const line = doc.line(lineNum);
		const match = line.text.trim().match(MARKER_LINE_RE);
		if (!match) continue;
		result.push({
			sectionId: match[1]!,
			bound: match[2] as 'start' | 'end',
			from: line.from,
			to: line.to,
			lineNumber: lineNum,
		});
	}
	return result;
}

function buildBeatSectionDecorations(
	state: EditorState,
	labelResolver?: (sectionId: string) => string,
): DecorationSet {
	const isLivePreview = state.field(editorLivePreviewField, false);
	if (!isLivePreview) return Decoration.none;

	const markers = collectMarkerLines(state);
	if (markers.length === 0) return Decoration.none;

	const builder = new RangeSetBuilder<Decoration>();
	const doc = state.doc;

	for (let i = 0; i < markers.length; i++) {
		const marker = markers[i]!;
		if (marker.from < marker.to) {
			builder.add(
				marker.from,
				marker.to,
				Decoration.replace({
					widget: new SectionMarkerWidget(marker.sectionId, marker.bound, labelResolver),
				}),
			);
		}

		// If there is no content between start and end (or only empty lines), show the placeholder
		if (marker.bound === 'start') {
			const next = markers[i + 1];
			if (next && next.bound === 'end' && next.sectionId === marker.sectionId) {
				let isEmpty = true;
				for (let ln = marker.lineNumber + 1; ln < next.lineNumber; ln++) {
					if (doc.line(ln).text.trim().length > 0) {
						isEmpty = false;
						break;
					}
				}
				if (isEmpty) {
					builder.add(
						marker.to,
						marker.to,
						Decoration.widget({
							widget: new EmptySectionPlaceholderWidget(marker.to),
							side: 1,
						}),
					);
				} else {
					for (let ln = marker.lineNumber + 1; ln < next.lineNumber; ln++) {
						const line = doc.line(ln);
						const match = line.text.match(CONFIDENCE_BULLET_RE);
						if (!match) continue;
						const confidence = parseEntryStatusCode(match[3]!);
						if (!confidence) continue;
						const codeFrom = line.from + match[1]!.length;
						const codeTo = codeFrom + match[2]!.length;
						const cursorInside = state.selection.ranges.some(
							r => r.from <= codeTo && r.to >= codeFrom,
						);
						if (!cursorInside) {
							builder.add(
								codeFrom,
								codeTo,
								Decoration.replace({
									widget: new ConfidenceIconWidget(confidence),
								}),
							);
						}
					}
				}
			}
		}
	}

	return builder.finish();
}

/**
 * Creates a CodeMirror 6 extension for protecting and visualizing beat sections.
 */
export function createBeatSectionEditorExtension(
	labelResolver?: (sectionId: string) => string,
): Extension {
	const decorationField = StateField.define<DecorationSet>({
		create(state) {
			return buildBeatSectionDecorations(state, labelResolver);
		},
		update(value, tr) {
			if (
				tr.docChanged
				|| tr.selection
				|| tr.state.field(editorLivePreviewField, false) !== tr.startState.field(editorLivePreviewField, false)
			) {
				return buildBeatSectionDecorations(tr.state, labelResolver);
			}
			return value;
		},
		provide: field => EditorView.decorations.from(field),
	});

	const atomicExtension = EditorView.atomicRanges.of(view => {
		const isLivePreview = view.state.field(editorLivePreviewField, false);
		if (!isLivePreview) return Decoration.none;

		const markers = collectMarkerLines(view.state);
		const builder = new RangeSetBuilder<Decoration>();
		for (const m of markers) {
			if (m.from < m.to) {
				builder.add(m.from, m.to, Decoration.mark({}));
			}
		}
		return builder.finish();
	});

	const protectionFilter = EditorState.transactionFilter.of(tr => {
		if (!tr.docChanged) return tr;
		if (tr.annotation(allowBeatMarkerMutation)) return tr;
		if (!tr.startState.field(editorLivePreviewField, false)) return tr;

		const markers = collectMarkerLines(tr.startState);
		if (markers.length === 0) return tr;

		let touchesMarker = false;
		tr.changes.iterChangedRanges((fromA, toA) => {
			if (touchesMarker) return;
			for (const m of markers) {
				// Editing or deleting inside a marker line
				if (fromA < m.to && toA > m.from) {
					touchesMarker = true;
					return;
				}
				// Attempt to delete the newline that joins an adjacent row with the marker line
				if (fromA < toA && ((fromA < m.from && toA >= m.from) || (fromA <= m.to && toA > m.to))) {
					touchesMarker = true;
					return;
				}
			}
		});

		return touchesMarker ? [] : tr;
	});

	return [decorationField, atomicExtension, protectionFilter];
}
