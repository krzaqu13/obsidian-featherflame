import type { Arc } from '../models/Arc';
import type { Beat } from '../models/Beat';
import type { ArcElementDef, StructureProfile } from '../models/StructureProfile';
import { type ArcFoundationKey, resolveArcFoundationValue } from './arcDefinitionLogic';

export interface ArcFoundationFieldMeta {
	key: ArcFoundationKey;
	label: string;
}

export const ARC_FOUNDATION_FIELDS: readonly ArcFoundationFieldMeta[] = [
	{ key: 'ghost', label: 'Ghost' },
	{ key: 'lie', label: 'Lie' },
	{ key: 'truth', label: 'Truth' },
	{ key: 'want', label: 'Want' },
	{ key: 'need', label: 'Need' },
	{ key: 'flaws', label: 'Flaws' },
	{ key: 'handicaps', label: 'Handicaps' },
	{ key: 'limitations', label: 'Limitations' },
] as const;

export interface ArcFoundationCompleteness {
	filled: number;
	total: number;
	percent: number;
	missingKeys: ArcFoundationKey[];
	missingLabels: string[];
}

export interface ArcPositionRange {
	from: number;
	to: number;
	delta: number;
}

export interface ArcLargestJump {
	delta: number;
	fromBeat: Beat;
	toBeat: Beat;
	fromPos: number;
	toPos: number;
	isWarning: boolean;
}

export interface ArcBeatCoverage {
	filled: number;
	total: number;
	percent: number;
	missing: number;
}

export interface ArcAxisStats {
	range: ArcPositionRange | null;
	largestJump: ArcLargestJump | null;
	coverage: ArcBeatCoverage;
}

export interface ArcAnchorUpdate {
	filePath: string;
	anchors: string[];
}

export interface ArcAnchorToggleResult {
	updates: ArcAnchorUpdate[];
	enabled: boolean;
	transferredFrom?: {
		filePath: string;
		beatName: string;
	};
}

export type ArcValidationSeverity = 'info' | 'warning' | 'ok';

export interface ArcValidationItem {
	code: string;
	severity: ArcValidationSeverity;
	title: string;
	message: string;
	targetBeatPath?: string;
}

export function sortBeatsForAxis(beats: Beat[]): Beat[] {
	return [...beats].sort((a, b) => a.act - b.act || a.order - b.order);
}

/** Normalizes a numeric axis position to an integer in [-5, 5]. Missing values return `undefined`. */
export function normalizeArcPosition(raw: unknown): { value: number; clamped: boolean } | undefined {
	if (raw === undefined || raw === null || raw === '') return undefined;
	const num = typeof raw === 'number'
		? raw
		: (typeof raw === 'string' && raw.trim() !== '' ? Number(raw.trim()) : NaN);
	if (!Number.isFinite(num)) return undefined;
	const rounded = Math.round(num);
	const clampedValue = Math.max(-5, Math.min(5, rounded));
	return {
		value: clampedValue,
		clamped: clampedValue !== num,
	};
}

/** Reads an arc's normalized axis position on a beat, preserving explicit `0`. */
export function getBeatArcPosition(beat: Pick<Beat, 'arcPositions'>, arcId: string): number | undefined {
	const map = beat.arcPositions;
	if (!map || !Object.prototype.hasOwnProperty.call(map, arcId)) return undefined;
	return normalizeArcPosition(map[arcId])?.value;
}

/** Reads the display text of one of the 8 foundation fields (top-level or fallback to `definitions`). */
export function getArcFoundationFieldText(arc: Arc, field: ArcFoundationFieldMeta): string {
	const direct = resolveArcFoundationValue(arc, field.key)?.value;
	if (direct) return direct;
	const byLabel = arc.definitions?.[field.label]?.trim();
	if (byLabel) return byLabel;
	const byKey = arc.definitions?.[field.key]?.trim();
	if (byKey) return byKey;
	return '';
}

export function computeArcFoundationCompleteness(arc: Arc): ArcFoundationCompleteness {
	const missingKeys: ArcFoundationKey[] = [];
	const missingLabels: string[] = [];
	let filled = 0;

	for (const field of ARC_FOUNDATION_FIELDS) {
		if (getArcFoundationFieldText(arc, field)) {
			filled++;
		} else {
			missingKeys.push(field.key);
			missingLabels.push(field.label);
		}
	}

	const total = ARC_FOUNDATION_FIELDS.length;
	return {
		filled,
		total,
		percent: Math.round((filled / total) * 100),
		missingKeys,
		missingLabels,
	};
}

export function computeArcPositionRange(arcId: string, beats: Beat[]): ArcPositionRange | null {
	const positioned = sortBeatsForAxis(beats)
		.map(beat => getBeatArcPosition(beat, arcId))
		.filter((v): v is number => v !== undefined);
	if (positioned.length < 2) return null;
	const from = positioned[0]!;
	const to = positioned[positioned.length - 1]!;
	return { from, to, delta: to - from };
}

export function computeArcLargestJump(arcId: string, beats: Beat[]): ArcLargestJump | null {
	const positioned = sortBeatsForAxis(beats)
		.map(beat => ({ beat, pos: getBeatArcPosition(beat, arcId) }))
		.filter((entry): entry is { beat: Beat; pos: number } => entry.pos !== undefined);
	if (positioned.length < 2) return null;

	let best: ArcLargestJump | null = null;
	for (let i = 1; i < positioned.length; i++) {
		const prev = positioned[i - 1]!;
		const curr = positioned[i]!;
		const delta = Math.abs(curr.pos - prev.pos);
		if (!best || delta > best.delta) {
			best = {
				delta,
				fromBeat: prev.beat,
				toBeat: curr.beat,
				fromPos: prev.pos,
				toPos: curr.pos,
				isWarning: delta >= 5,
			};
		}
	}
	return best;
}

export function computeArcBeatCoverage(arcId: string, beats: Beat[]): ArcBeatCoverage {
	const total = beats.length;
	let filled = 0;
	for (const beat of beats) {
		if (getBeatArcPosition(beat, arcId) !== undefined) filled++;
	}
	const missing = Math.max(0, total - filled);
	return {
		filled,
		total,
		percent: total > 0 ? Math.round((filled / total) * 100) : 0,
		missing,
	};
}

export function computeArcAxisStats(arcId: string, beats: Beat[]): ArcAxisStats {
	return {
		range: computeArcPositionRange(arcId, beats),
		largestJump: computeArcLargestJump(arcId, beats),
		coverage: computeArcBeatCoverage(arcId, beats),
	};
}

/** Returns anchor definitions from the active structure profile, preserving order. */
export function getProfileAnchors(profile?: Pick<StructureProfile, 'arcElements'> | null): ArcElementDef[] {
	return (profile?.arcElements ?? []).filter(el => el.kind === 'anchor');
}

export function getBeatArcAnchors(beat: Pick<Beat, 'arcAnchors'>, arcId: string): string[] {
	return beat.arcAnchors?.[arcId] ?? [];
}

export function hasAnchorOnBeat(beat: Pick<Beat, 'arcAnchors'>, arcId: string, anchorKey: string): boolean {
	return getBeatArcAnchors(beat, arcId).includes(anchorKey);
}

export function hasAnchorAnywhere(beats: Beat[], arcId: string, anchorKey: string): boolean {
	return beats.some(beat => hasAnchorOnBeat(beat, arcId, anchorKey));
}

/**
 * Pure toggle for an anchor on a beat.
 * - `multi: true`: independently toggles the anchor on the target beat.
 * - `multi: false` (or undefined): transfers the anchor from any previous beat to the target beat,
 *   or removes it when toggling off the same beat.
 */
export function toggleArcAnchor(
	beats: Beat[],
	arcId: string,
	targetBeatPath: string,
	anchorDef: ArcElementDef,
): ArcAnchorToggleResult {
	const targetBeat = beats.find(b => b.filePath === targetBeatPath);
	if (!targetBeat) {
		return { updates: [], enabled: false };
	}

	const key = anchorDef.key;
	const currentOnTarget = [...getBeatArcAnchors(targetBeat, arcId)];
	const alreadyOnTarget = currentOnTarget.includes(key);

	if (alreadyOnTarget) {
		return {
			enabled: false,
			updates: [{
				filePath: targetBeat.filePath,
				anchors: currentOnTarget.filter(k => k !== key),
			}],
		};
	}

	const updates: ArcAnchorUpdate[] = [];
	let transferredFrom: { filePath: string; beatName: string } | undefined;

	if (!anchorDef.multi) {
		for (const beat of beats) {
			if (beat.filePath === targetBeatPath) continue;
			const anchors = getBeatArcAnchors(beat, arcId);
			if (!anchors.includes(key)) continue;
			if (!transferredFrom) {
				transferredFrom = { filePath: beat.filePath, beatName: beat.name };
			}
			updates.push({
				filePath: beat.filePath,
				anchors: anchors.filter(k => k !== key),
			});
		}
	}

	updates.push({
		filePath: targetBeat.filePath,
		anchors: [...new Set([...currentOnTarget, key])],
	});

	return {
		updates,
		enabled: true,
		...(transferredFrom ? { transferredFrom } : {}),
	};
}

export function countTotalEnabledAnchors(
	beats: Beat[],
	arcId: string,
	anchors: ArcElementDef[],
): { enabled: number; total: number } {
	const anchorKeys = new Set(anchors.map(a => a.key));
	let enabled = 0;
	for (const beat of beats) {
		for (const key of getBeatArcAnchors(beat, arcId)) {
			if (anchorKeys.has(key)) enabled++;
		}
	}
	return { enabled, total: beats.length * anchors.length };
}

/**
 * Computes all axis validations for a single arc.
 * Sidebar warning badge counts only `severity === 'warning'`.
 */
export function validateArcAxis(
	arc: Arc,
	beats: Beat[],
	profile?: Pick<StructureProfile, 'arcElements'> | null,
): ArcValidationItem[] {
	const sorted = sortBeatsForAxis(beats);
	const items: ArcValidationItem[] = [];
	const profileAnchors = getProfileAnchors(profile);
	const anchorKeys = new Set(profileAnchors.map(a => a.key));

	// 1. Foundation completeness (info)
	const completeness = computeArcFoundationCompleteness(arc);
	if (completeness.filled < completeness.total) {
		items.push({
			code: 'incomplete-definition',
			severity: 'info',
			title: 'Definicja łuku niepełna',
			message: `${completeness.filled} z ${completeness.total} pól: ${completeness.missingLabels.join(', ')}.`,
		});
	}

	// 2. Missing ghost anchor (warning)
	if (anchorKeys.has('ghost') && !hasAnchorAnywhere(sorted, arc.id, 'ghost')) {
		items.push({
			code: 'missing-ghost',
			severity: 'warning',
			title: 'Duch bez kotwicy',
			message: 'Żaden beat nie pokazuje, skąd bierze się Kłamstwo.',
			...(sorted[0] ? { targetBeatPath: sorted[0].filePath } : {}),
		});
	}

	// 3. Missing truthAccepted anchor (warning)
	if (anchorKeys.has('truthAccepted') && !hasAnchorAnywhere(sorted, arc.id, 'truthAccepted')) {
		const lastBeat = sorted[sorted.length - 1];
		items.push({
			code: 'missing-truth-accepted',
			severity: 'warning',
			title: 'Brak kotwicy „Prawda przyjęta”',
			message: 'Łuk nie ma beatu, w którym bohater przyjmuje Prawdę (albo ostatecznie ją odrzuca).',
			...(lastBeat ? { targetBeatPath: lastBeat.filePath } : {}),
		});
	}

	// 4. Anchor ordering: earliest lieTested <= earliest truthContact
	if (anchorKeys.has('lieTested') && anchorKeys.has('truthContact')) {
		const firstLieTestedIdx = sorted.findIndex(b => hasAnchorOnBeat(b, arc.id, 'lieTested'));
		const firstTruthContactIdx = sorted.findIndex(b => hasAnchorOnBeat(b, arc.id, 'truthContact'));
		if (firstLieTestedIdx >= 0 && firstTruthContactIdx >= 0) {
			if (firstLieTestedIdx <= firstTruthContactIdx) {
				items.push({
					code: 'anchor-order-ok',
					severity: 'ok',
					title: 'Kolejność kotwic zachowana',
					message: 'Kłamstwo jest testowane przed pierwszym kontaktem z Prawdą.',
				});
			} else {
				const target = sorted[firstLieTestedIdx];
				items.push({
					code: 'anchor-order-invalid',
					severity: 'warning',
					title: 'Kolejność kotwic zaburzona',
					message: `Kłamstwo jest testowane dopiero po pierwszym kontakcie z Prawdą (${sorted[firstTruthContactIdx]?.name ?? ''} → ${target?.name ?? ''}).`,
					...(target ? { targetBeatPath: target.filePath } : {}),
				});
			}
		}
	}

	// 5. Large position jump (>= 5)
	const jump = computeArcLargestJump(arc.id, sorted);
	if (jump && jump.isWarning) {
		items.push({
			code: 'position-jump',
			severity: 'warning',
			title: `Skok pozycji o ${jump.delta}`,
			message: `${jump.fromBeat.name} → ${jump.toBeat.name}. Brakuje beatu przejściowego albo zmiana jest zbyt nagła.`,
			targetBeatPath: jump.toBeat.filePath,
		});
	}

	return items;
}

export function countArcWarnings(items: ArcValidationItem[]): number {
	return items.filter(item => item.severity === 'warning').length;
}

/** Formats axis position with typographic minus sign: -3 -> "−3", 2 -> "+2", 0 -> "0". */
export function formatSignedAxisValue(value: number): string {
	if (value > 0) return `+${value}`;
	if (value < 0) return `−${Math.abs(value)}`;
	return '0';
}

export function formatAxisStateLabel(value: number | undefined): string {
	if (value === undefined) return 'Brak pozycji';
	if (value < 0) return 'W Kłamstwie';
	if (value === 0) return 'Punkt zwrotny';
	return 'W Prawdzie';
}

/** Sparkline bar height percentage for an axis position (-5..+5 -> 10%..100%). */
export function computeSparklinePercent(position: number): number {
	const normalized = Math.max(-5, Math.min(5, Math.round(position)));
	return Math.max(10, Math.round(((normalized + 5) / 10) * 100));
}
