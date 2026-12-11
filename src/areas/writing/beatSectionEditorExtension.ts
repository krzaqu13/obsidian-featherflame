/**
 * Rozszerzenie CodeMirror 6 dla notatek beatu (wzorzec Snowflake Method):
 * - w trybie Live Preview zastępuje linie markerów `<!-- firefly:section:...:start/end -->`
 *   wyszarzoną etykietą z ikoną kłódki,
 * - chroni markery przed przypadkową edycją i usunięciem (`atomicRanges` + `transactionFilter`),
 * - w pustych sekcjach wyświetla niezapisywany do pliku placeholder „Napisz tutaj…".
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
import { parseSectionId } from '../../services/beatSectionsLogic';

const MARKER_LINE_RE = /^<!--\s*firefly:section:([^\s:]+):(start|end)\s*-->$/;

/** Adnotacja pozwalająca wtyczce programowo modyfikować markery sekcji w otwartym edytorze. */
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
		wrap.setAttribute('aria-label', `Sekcja ${this.sectionId} (${this.bound})`);

		const iconEl = document.createElement('span');
		iconEl.className = 'ff-beat-section-marker-icon';
		setIcon(iconEl, 'lock');
		wrap.appendChild(iconEl);

		const textEl = document.createElement('span');
		textEl.className = 'ff-beat-section-marker-label';
		const resolved = this.labelResolver ? this.labelResolver(this.sectionId) : formatFallbackLabel(this.sectionId);
		textEl.textContent = this.bound === 'start' ? resolved : `koniec: ${resolved}`;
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
		el.textContent = 'Napisz tutaj…';
		el.addEventListener('mousedown', event => {
			event.preventDefault();
			const line = view.state.doc.lineAt(this.insertPos);
			const targetPos = line.to;
			view.dispatch({
				changes: { from: targetPos, to: targetPos, insert: '\n- (R) ' },
				selection: { anchor: targetPos + 7 },
			});
			view.focus();
		});
		return el;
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

		// Jeśli między start i end nie ma treści (lub są tylko puste linie), pokaż placeholder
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
				}
			}
		}
	}

	return builder.finish();
}

/**
 * Tworzy rozszerzenie CodeMirror 6 do ochrony i wizualizacji sekcji beatu.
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
				// Edycja lub usunięcie wewnątrz linii markera
				if (fromA < m.to && toA > m.from) {
					touchesMarker = true;
					return;
				}
				// Próba usunięcia znaku nowej linii sklejającej sąsiedni wiersz z linią markera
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
