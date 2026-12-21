import type { Arc } from '../../../models/Arc';
import type { Beat } from '../../../models/Beat';
import { formatSignedAxisValue } from '../../../services/arcAxisLogic';
import {
	axisValueToYPercent,
	beatCenterX,
	buildOverlayPath,
	buildSeriesPaths,
	extractArcPoints,
	extractMetricPoints,
	groupBeatsByAct,
} from './arcStudioColors';

export interface ArcChartExportOptions {
	arc: Arc;
	beats: Beat[];
	profileName: string;
	showTension: boolean;
	showPacing: boolean;
	comparisonArc?: Arc;
}

function escapeXml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

/** Converts a 0..100 vertical percent curve into actual SVG pixel coordinates. */
function buildPixelPaths(
	points: Array<{ index: number; x: number; y: number; value: number }>,
	plotX: number,
	plotY: number,
	plotW: number,
	plotH: number,
	beatCount: number,
	connectAcrossGaps: boolean,
): { solid: string; dashed: string } {
	if (beatCount === 0) return { solid: '', dashed: '' };
	const sx = (x: number) => plotX + (x / (beatCount * 100)) * plotW;
	const sy = (y: number) => plotY + (y / 100) * plotH;
	const mapped = points.map(p => ({ ...p, x: sx(p.x), y: sy(p.y) }));
	if (connectAcrossGaps) {
		return { solid: buildOverlayPath(mapped), dashed: '' };
	}
	return buildSeriesPaths(mapped);
}

/** Generates a standalone SVG string with inline colors (no external CSS dependencies). */
export function buildStandaloneArcChartSvg(opts: ArcChartExportOptions): string {
	const { arc, beats, profileName, showTension, showPacing, comparisonArc } = opts;
	const n = Math.max(1, beats.length);
	const colW = Math.max(110, Math.min(180, Math.round(900 / n)));
	const plotW = Math.max(640, colW * n);
	const plotH = 320;
	const leftPad = 140;
	const rightPad = 36;
	const topPad = 104;
	const bottomPad = 76;
	const width = leftPad + plotW + rightPad;
	const height = topPad + plotH + bottomPad;

	const plotX = leftPad;
	const plotY = topPad;
	const yForPct = (pct: number) => plotY + (pct / 100) * plotH;
	const xForBeat = (idx: number) => plotX + (beatCenterX(idx) / (n * 100)) * plotW;

	const parts: string[] = [];
	parts.push(
		`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Inter, system-ui, -apple-system, sans-serif">`,
	);

	// Background
	parts.push(`<rect width="${width}" height="${height}" fill="#0E0B07"/>`);
	// Header
	parts.push(`<rect x="${plotX}" y="28" width="12" height="12" rx="3" fill="${escapeXml(arc.color)}"/>`);
	parts.push(
		`<text x="${plotX + 22}" y="40" fill="#EFE6D3" font-family="Newsreader, Georgia, serif" font-size="22" font-weight="600">${escapeXml(arc.name)}</text>`,
	);
	parts.push(
		`<text x="${plotX}" y="60" fill="#B3A488" font-size="12">Pozycja na osi Kłamstwo ↔ Prawda · Szablon: ${escapeXml(profileName)}</text>`,
	);

	// Act bands
	const acts = groupBeatsByAct(beats);
	let cursorIdx = 0;
	for (const act of acts) {
		const ax = plotX + (cursorIdx / n) * plotW;
		parts.push(`<line x1="${ax}" y1="${plotY - 22}" x2="${ax}" y2="${plotY}" stroke="#2E2516" stroke-width="1"/>`);
		parts.push(
			`<text x="${ax + 8}" y="${plotY - 8}" fill="#8F8168" font-size="10.5" font-weight="600" letter-spacing="1">AKT ${act.act}</text>`,
		);
		cursorIdx += act.count;
	}

	// Plot zones
	parts.push(`<rect x="${plotX}" y="${plotY}" width="${plotW}" height="${plotH / 2}" fill="rgba(92,203,143,0.06)"/>`);
	parts.push(`<rect x="${plotX}" y="${plotY + plotH / 2}" width="${plotW}" height="${plotH / 2}" fill="rgba(232,169,60,0.06)"/>`);
	parts.push(`<rect x="${plotX}" y="${plotY}" width="${plotW}" height="${plotH}" rx="8" fill="none" stroke="#2E2516" stroke-width="1"/>`);

	// Horizontal gridlines
	const gridLevels: Array<{ pct: number; stroke: string; dash?: string }> = [
		{ pct: 8, stroke: '#2E2516' },
		{ pct: 29, stroke: '#231B0F' },
		{ pct: 50, stroke: '#5A4E3A', dash: '5 5' },
		{ pct: 71, stroke: '#231B0F' },
		{ pct: 92, stroke: '#2E2516' },
	];
	for (const g of gridLevels) {
		const gy = yForPct(g.pct);
		parts.push(
			`<line x1="${plotX}" y1="${gy}" x2="${plotX + plotW}" y2="${gy}" stroke="${g.stroke}" stroke-width="1"${g.dash ? ` stroke-dasharray="${g.dash}"` : ''}/>`,
		);
	}

	// Vertical beat dividers
	for (let i = 1; i < beats.length; i++) {
		const vx = plotX + (i / n) * plotW;
		parts.push(`<line x1="${vx}" y1="${plotY}" x2="${vx}" y2="${plotY + plotH}" stroke="#2E2516" stroke-width="1"/>`);
	}

	// Y axis labels
	parts.push(`<text x="${plotX - 14}" y="${yForPct(8) - 2}" fill="#5CCB8F" font-size="11" font-weight="600" text-anchor="end">Prawda</text>`);
	parts.push(`<text x="${plotX - 14}" y="${yForPct(8) + 12}" fill="#5CCB8F" font-size="11" font-weight="600" text-anchor="end">+5</text>`);
	parts.push(`<text x="${plotX - 14}" y="${yForPct(50) - 2}" fill="#8F8168" font-size="11" text-anchor="end">punkt zwrotny</text>`);
	parts.push(`<text x="${plotX - 14}" y="${yForPct(50) + 12}" fill="#8F8168" font-size="11" text-anchor="end">0</text>`);
	parts.push(`<text x="${plotX - 14}" y="${yForPct(92) - 2}" fill="#E8A93C" font-size="11" font-weight="600" text-anchor="end">Kłamstwo</text>`);
	parts.push(`<text x="${plotX - 14}" y="${yForPct(92) + 12}" fill="#E8A93C" font-size="11" font-weight="600" text-anchor="end">−5</text>`);

	// Overlays
	if (showPacing) {
		const pts = extractMetricPoints(beats, 'pacing');
		const p = buildPixelPaths(pts, plotX, plotY, plotW, plotH, beats.length, true);
		if (p.solid) {
			parts.push(`<path d="${p.solid}" fill="none" stroke="#E8A93C" stroke-width="1.5" stroke-dasharray="2 5" opacity="0.85"/>`);
		}
	}
	if (showTension) {
		const pts = extractMetricPoints(beats, 'tension');
		const p = buildPixelPaths(pts, plotX, plotY, plotW, plotH, beats.length, true);
		if (p.solid) {
			parts.push(`<path d="${p.solid}" fill="none" stroke="#F08A7E" stroke-width="1.5" stroke-dasharray="2 5" opacity="0.85"/>`);
		}
	}

	// Comparison arc
	if (comparisonArc) {
		const compPts = extractArcPoints(comparisonArc.id, beats);
		const compPaths = buildPixelPaths(compPts, plotX, plotY, plotW, plotH, beats.length, false);
		const compColor = comparisonArc.color || '#B392E0';
		if (compPaths.solid) {
			parts.push(`<path d="${compPaths.solid}" fill="none" stroke="${escapeXml(compColor)}" stroke-width="2" opacity="0.7"/>`);
		}
		if (compPaths.dashed) {
			parts.push(`<path d="${compPaths.dashed}" fill="none" stroke="${escapeXml(compColor)}" stroke-width="2" stroke-dasharray="5 5" opacity="0.7"/>`);
		}
		for (const pt of compPts) {
			parts.push(`<circle cx="${xForBeat(pt.index)}" cy="${yForPct(pt.y)}" r="5" fill="${escapeXml(compColor)}" opacity="0.78"/>`);
		}
	}

	// Main arc
	const mainPts = extractArcPoints(arc.id, beats);
	const mainPaths = buildPixelPaths(mainPts, plotX, plotY, plotW, plotH, beats.length, false);
	const mainColor = arc.color || '#D9AE55';
	if (mainPaths.solid) {
		parts.push(`<path d="${mainPaths.solid}" fill="none" stroke="${escapeXml(mainColor)}" stroke-width="3" stroke-linecap="round"/>`);
	}
	if (mainPaths.dashed) {
		parts.push(`<path d="${mainPaths.dashed}" fill="none" stroke="${escapeXml(mainColor)}" stroke-width="3" stroke-dasharray="6 6" stroke-linecap="round"/>`);
	}
	for (const pt of mainPts) {
		const cx = xForBeat(pt.index);
		const cy = yForPct(axisValueToYPercent(pt.value));
		const label = formatSignedAxisValue(pt.value);
		parts.push(`<circle cx="${cx}" cy="${cy}" r="8" fill="${escapeXml(mainColor)}" stroke="#0E0B07" stroke-width="3"/>`);
		parts.push(`<rect x="${cx - 14}" y="${cy - 26}" width="28" height="16" rx="4" fill="#16110A"/>`);
		parts.push(
			`<text x="${cx}" y="${cy - 14}" fill="${escapeXml(mainColor)}" font-size="11" font-weight="600" text-anchor="middle">${escapeXml(label)}</text>`,
		);
	}

	// X-axis beat labels
	beats.forEach((beat, idx) => {
		const cx = xForBeat(idx);
		const name = beat.name.length > 20 ? `${beat.name.slice(0, 19)}…` : beat.name;
		const meta = `T${beat.tension ?? '—'} · P${beat.pacing ?? '—'}`;
		parts.push(`<text x="${cx}" y="${plotY + plotH + 20}" fill="#8F8168" font-size="11" text-anchor="middle">${escapeXml(String(beat.order))}</text>`);
		parts.push(`<text x="${cx}" y="${plotY + plotH + 38}" fill="#EFE6D3" font-size="12" font-weight="600" text-anchor="middle">${escapeXml(name)}</text>`);
		parts.push(`<text x="${cx}" y="${plotY + plotH + 54}" fill="#B3A488" font-size="11" text-anchor="middle">${escapeXml(meta)}</text>`);
	});

	parts.push('</svg>');
	return parts.join('\n');
}

/** Triggers a browser download of the generated standalone `.svg` file (no Node.js `fs`). */
export function downloadArcChartSvg(opts: ArcChartExportOptions): void {
	const svg = buildStandaloneArcChartSvg(opts);
	const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = `${opts.arc.id || 'arc'}-arc-chart.svg`;
	document.body.appendChild(a);
	a.click();
	a.remove();
	window.setTimeout(() => URL.revokeObjectURL(url), 500);
}
