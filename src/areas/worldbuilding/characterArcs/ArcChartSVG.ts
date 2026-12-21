import type { Arc } from '../../../models/Arc';
import type { Beat } from '../../../models/Beat';
import { formatSignedAxisValue, getBeatArcPosition } from '../../../services/arcAxisLogic';
import {
	axisValueToYPercent,
	buildOverlayPath,
	buildSeriesPaths,
	extractArcPoints,
	extractMetricPoints,
	groupBeatsByAct,
	yPercentToAxisValue,
} from './arcStudioColors';

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgPath(
	svg: SVGSVGElement,
	d: string,
	attrs: Record<string, string>,
): void {
	const path = document.createElementNS(SVG_NS, 'path');
	path.setAttribute('d', d);
	path.setAttribute('fill', 'none');
	path.setAttribute('vector-effect', 'non-scaling-stroke');
	for (const [k, v] of Object.entries(attrs)) {
		path.setAttribute(k, v);
	}
	svg.appendChild(path);
}

export interface ArcChartCanvasOptions {
	arc: Arc;
	beats: Beat[];
	selectedBeatPath?: string;
	comparisonArc?: Arc;
	showTension: boolean;
	showPacing: boolean;
	onSelectBeat: (beatFilePath: string) => void;
	onSetBeatPosition: (beatFilePath: string, value: number) => void;
}

/**
 * Renders the Act band headers, Y-axis (-5..+5), SVG curves, clickable beat columns/markers,
 * and X-axis beat buttons into `container` (typically inside `.ff-arc-chart-inner`).
 */
export function renderArcChartCanvas(container: HTMLElement, opts: ArcChartCanvasOptions): void {
	const { arc, beats, selectedBeatPath, comparisonArc, showTension, showPacing } = opts;
	const n = beats.length;
	if (n === 0) return;

	// Act band headers
	const actsRow = container.createDiv('ff-arc-acts-row');
	for (const group of groupBeatsByAct(beats)) {
		const band = actsRow.createDiv({
			cls: 'ff-arc-act-band',
			text: `AKT ${group.act}`,
		});
		band.style.flex = String(group.count);
	}

	// Plot row (Y-axis + canvas)
	const plotRow = container.createDiv('ff-arc-plot-row');
	const yAxis = plotRow.createDiv('ff-arc-y-axis');
	yAxis.createDiv({ cls: 'ff-arc-y-label is-truth', text: 'Prawda\n+5' });
	yAxis.createDiv({ cls: 'ff-arc-y-label is-zero', text: 'punkt zwrotny\n0' });
	yAxis.createDiv({ cls: 'ff-arc-y-label is-lie', text: 'Kłamstwo\n−5' });

	const canvas = plotRow.createDiv('ff-arc-canvas');
	canvas.createDiv('ff-arc-zone-truth');
	canvas.createDiv('ff-arc-zone-lie');

	// Horizontal gridlines (+5, +2.5, 0, -2.5, -5)
	for (const [topPct, cls] of [
		[8, 'is-edge'],
		[29, ''],
		[50, 'is-zero'],
		[71, ''],
		[92, 'is-edge'],
	] as const) {
		const line = canvas.createDiv(`ff-arc-gridline${cls ? ` ${cls}` : ''}`);
		line.style.top = `${topPct}%`;
	}

	// Clickable beat column bands (maps vertical click coordinate to -5..+5)
	const colWidthPct = 100 / n;
	beats.forEach((beat, idx) => {
		const isSelected = beat.filePath === selectedBeatPath;
		const hit = canvas.createEl('button', {
			cls: `ff-arc-col-hit${isSelected ? ' is-selected' : ''}`,
			attr: {
				type: 'button',
				'aria-label': `Beat ${beat.order} ${beat.name} — kliknij, aby ustawić pozycję`,
				title: `${beat.name} — kliknij na wykresie, aby ustawić pozycję`,
			},
		});
		hit.style.left = `${idx * colWidthPct}%`;
		hit.style.width = `${colWidthPct}%`;
		if (idx === n - 1) hit.style.borderRight = '0';

		hit.addEventListener('click', (ev: MouseEvent) => {
			const rect = canvas.getBoundingClientRect();
			if (rect.height <= 0) {
				opts.onSelectBeat(beat.filePath);
				return;
			}
			const yPct = ((ev.clientY - rect.top) / rect.height) * 100;
			const value = yPercentToAxisValue(yPct);
			opts.onSetBeatPosition(beat.filePath, value);
		});
	});

	// SVG curve layer
	const svg = document.createElementNS(SVG_NS, 'svg');
	svg.setAttribute('viewBox', `0 0 ${n * 100} 100`);
	svg.setAttribute('preserveAspectRatio', 'none');
	svg.setAttribute('aria-hidden', 'true');
	svg.classList.add('ff-arc-svg-layer');
	canvas.appendChild(svg);

	if (showPacing) {
		const d = buildOverlayPath(extractMetricPoints(beats, 'pacing'));
		if (d) {
			createSvgPath(svg, d, {
				stroke: 'var(--ff-arc-warning, #E8A93C)',
				'stroke-width': '1.5',
				'stroke-dasharray': '2 5',
				opacity: '0.85',
			});
		}
	}

	if (showTension) {
		const d = buildOverlayPath(extractMetricPoints(beats, 'tension'));
		if (d) {
			createSvgPath(svg, d, {
				stroke: 'var(--ff-arc-tension, #F08A7E)',
				'stroke-width': '1.5',
				'stroke-dasharray': '2 5',
				opacity: '0.85',
			});
		}
	}

	if (comparisonArc) {
		const compPts = extractArcPoints(comparisonArc.id, beats);
		const compPaths = buildSeriesPaths(compPts);
		const compColor = comparisonArc.color || 'var(--ff-arc-ghost, #B392E0)';
		if (compPaths.solid) {
			createSvgPath(svg, compPaths.solid, {
				stroke: compColor,
				'stroke-width': '2',
				opacity: '0.72',
			});
		}
		if (compPaths.dashed) {
			createSvgPath(svg, compPaths.dashed, {
				stroke: compColor,
				'stroke-width': '2',
				'stroke-dasharray': '5 5',
				opacity: '0.72',
			});
		}
		for (const pt of compPts) {
			const dot = canvas.createSpan('ff-arc-comp-dot');
			dot.style.left = `${(pt.index + 0.5) * colWidthPct}%`;
			dot.style.top = `${pt.y}%`;
			dot.style.background = compColor;
		}
	}

	const mainPts = extractArcPoints(arc.id, beats);
	const mainPaths = buildSeriesPaths(mainPts);
	const mainColor = arc.color || 'var(--interactive-accent, #D9AE55)';
	if (mainPaths.solid) {
		createSvgPath(svg, mainPaths.solid, {
			stroke: mainColor,
			'stroke-width': '3',
			'stroke-linecap': 'round',
		});
	}
	if (mainPaths.dashed) {
		createSvgPath(svg, mainPaths.dashed, {
			stroke: mainColor,
			'stroke-width': '3',
			'stroke-dasharray': '6 6',
			'stroke-linecap': 'round',
		});
	}

	// Empty state hint if no positions yet
	if (mainPts.length === 0) {
		canvas.createDiv({
			cls: 'ff-arc-chart-empty-hint',
			text: 'Brak beatów z ustawioną pozycją — kliknij wybrane miejsce na wykresie lub użyj steppera po prawej.',
		});
	}

	// Main arc interactive marker buttons
	beats.forEach((beat, idx) => {
		const val = getBeatArcPosition(beat, arc.id);
		if (val === undefined) return;
		const isSelected = beat.filePath === selectedBeatPath;
		const label = formatSignedAxisValue(val);

		const btn = canvas.createEl('button', {
			cls: `ff-arc-point-btn${isSelected ? ' is-selected' : ''}`,
			attr: {
				type: 'button',
				'aria-label': `Beat ${beat.order} ${beat.name}, pozycja ${label}`,
				title: `${beat.name}: ${label}`,
			},
		});
		btn.style.left = `${(idx + 0.5) * colWidthPct}%`;
		btn.style.top = `${axisValueToYPercent(val)}%`;

		const dot = btn.createSpan('ff-arc-point-dot');
		dot.style.background = mainColor;
		if (isSelected) {
			dot.style.boxShadow = `0 0 0 2px ${mainColor}`;
		}

		const badge = btn.createSpan({ cls: 'ff-arc-point-badge', text: label });
		badge.style.color = mainColor;

		btn.addEventListener('click', (ev: MouseEvent) => {
			ev.stopPropagation();
			opts.onSelectBeat(beat.filePath);
		});
	});

	// X-axis beat buttons
	const xAxis = container.createDiv('ff-arc-x-axis');
	for (const beat of beats) {
		const isSelected = beat.filePath === selectedBeatPath;
		const btn = xAxis.createEl('button', {
			cls: `ff-arc-x-btn${isSelected ? ' is-selected' : ''}`,
			attr: {
				type: 'button',
				'aria-pressed': String(isSelected),
				title: beat.name,
			},
		});
		btn.createSpan({ cls: 'ff-arc-x-order', text: String(beat.order) });
		btn.createSpan({ cls: 'ff-arc-x-name', text: beat.name });
		btn.createSpan({
			cls: 'ff-arc-x-meta',
			text: `T${beat.tension ?? '—'} · P${beat.pacing ?? '—'}`,
		});
		btn.addEventListener('click', () => opts.onSelectBeat(beat.filePath));
	}
}
