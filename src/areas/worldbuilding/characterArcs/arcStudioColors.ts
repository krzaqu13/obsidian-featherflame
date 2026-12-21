import type { Beat } from '../../../models/Beat';
import { getBeatArcPosition } from '../../../services/arcAxisLogic';

/** Maps anchor keys to semantic CSS custom properties (with fallback hex for standalone SVG export). */
export function getAnchorColorVar(anchorKey: string): string {
	switch (anchorKey) {
		case 'ghost': return 'var(--ff-arc-ghost, #B392E0)';
		case 'lieActive': return 'var(--ff-arc-warning, #E8A93C)';
		case 'lieTested': return 'var(--ff-arc-tension, #F08A7E)';
		case 'truthContact': return 'var(--ff-arc-truth-contact, #5CC4B0)';
		case 'truthAccepted': return 'var(--ff-arc-truth, #5CCB8F)';
		default: return 'var(--interactive-accent, #D9AE55)';
	}
}

export function getAnchorHex(anchorKey: string): string {
	switch (anchorKey) {
		case 'ghost': return '#B392E0';
		case 'lieActive': return '#E8A93C';
		case 'lieTested': return '#F08A7E';
		case 'truthContact': return '#5CC4B0';
		case 'truthAccepted': return '#5CCB8F';
		default: return '#D9AE55';
	}
}

/** Converts axis position (-5..+5) to vertical percentage (8% = +5, 50% = 0, 92% = -5). */
export function axisValueToYPercent(value: number): number {
	return 50 - (value / 5) * 42;
}

/** Converts a vertical percentage (0..100 inside plot box) to clamped integer axis position (-5..+5). */
export function yPercentToAxisValue(yPercent: number): number {
	const raw = ((50 - yPercent) / 42) * 5;
	return Math.max(-5, Math.min(5, Math.round(raw)));
}

/** Maps tension/pacing (1..10) onto the same visual Y band as -5..+5 (matching mockup). */
export function metricToYPercent(value: number): number {
	const clamped = Math.max(0, Math.min(10, value));
	return 50 - ((clamped - 5) / 5) * 42;
}

/** Horizontal center of beat index `i` in `0..n*100` SVG coordinate space. */
export function beatCenterX(index: number): number {
	return index * 100 + 50;
}

export interface ChartPoint {
	index: number;
	x: number;
	y: number;
	value: number;
}

/**
 * Builds smooth cubic bezier SVG path strings split into:
 * - `solid`: segments between adjacent positioned beats (`curr.index === prev.index + 1`)
 * - `dashed`: segments bridging over unpositioned beat(s) (`curr.index > prev.index + 1`)
 */
export function buildSeriesPaths(points: ChartPoint[]): { solid: string; dashed: string } {
	let solid = '';
	let dashed = '';
	for (let i = 1; i < points.length; i++) {
		const prev = points[i - 1]!;
		const curr = points[i]!;
		const midX = (prev.x + curr.x) / 2;
		const segment = `M${prev.x} ${prev.y} C${midX} ${prev.y} ${midX} ${curr.y} ${curr.x} ${curr.y} `;
		if (curr.index === prev.index + 1) {
			solid += segment;
		} else {
			dashed += segment;
		}
	}
	return { solid: solid.trim(), dashed: dashed.trim() };
}

/** Builds a continuous smooth cubic bezier path across all defined points (used for overlays). */
export function buildOverlayPath(points: ChartPoint[]): string {
	let d = '';
	for (let i = 1; i < points.length; i++) {
		const prev = points[i - 1]!;
		const curr = points[i]!;
		const midX = (prev.x + curr.x) / 2;
		d += `M${prev.x} ${prev.y} C${midX} ${prev.y} ${midX} ${curr.y} ${curr.x} ${curr.y} `;
	}
	return d.trim();
}

export function extractArcPoints(arcId: string, beats: Beat[]): ChartPoint[] {
	const pts: ChartPoint[] = [];
	beats.forEach((beat, index) => {
		const val = getBeatArcPosition(beat, arcId);
		if (val === undefined) return;
		pts.push({
			index,
			x: beatCenterX(index),
			y: axisValueToYPercent(val),
			value: val,
		});
	});
	return pts;
}

export function extractMetricPoints(beats: Beat[], kind: 'tension' | 'pacing'): ChartPoint[] {
	const pts: ChartPoint[] = [];
	beats.forEach((beat, index) => {
		const val = kind === 'tension' ? beat.tension : beat.pacing;
		if (typeof val !== 'number' || !Number.isFinite(val)) return;
		pts.push({
			index,
			x: beatCenterX(index),
			y: metricToYPercent(val),
			value: val,
		});
	});
	return pts;
}

/** Groups contiguous beats by act number for act band headers. */
export function groupBeatsByAct(beats: Beat[]): Array<{ act: number; count: number }> {
	const groups: Array<{ act: number; count: number }> = [];
	for (const beat of beats) {
		const last = groups[groups.length - 1];
		if (last && last.act === beat.act) {
			last.count++;
		} else {
			groups.push({ act: beat.act, count: 1 });
		}
	}
	return groups;
}
