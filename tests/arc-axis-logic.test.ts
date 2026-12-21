import test from 'node:test';
import assert from 'node:assert/strict';

import type { Arc } from '../src/models/Arc.ts';
import type { Beat } from '../src/models/Beat.ts';
import type { ArcElementDef, StructureProfile } from '../src/models/StructureProfile.ts';
import {
	computeArcAxisStats,
	computeArcFoundationCompleteness,
	computeSparklinePercent,
	countArcWarnings,
	formatAxisStateLabel,
	formatSignedAxisValue,
	getBeatArcPosition,
	normalizeArcPosition,
	toggleArcAnchor,
	validateArcAxis,
} from '../src/services/arcAxisLogic.ts';

function makeArc(partial: Partial<Arc> = {}): Arc {
	return {
		filePath: 'Arcs/Merharin.md',
		id: 'merharin',
		name: 'Łuk Merharina',
		color: '#D9AE55',
		columnOrder: 1,
		subcolumnNames: [],
		status: 'approved',
		definitions: {},
		...partial,
	};
}

function makeBeat(partial: Partial<Beat> & { filePath: string; name: string; act: number; order: number }): Beat {
	return {
		status: 'open',
		secretSeed: [],
		secretPartial: [],
		secretReveal: [],
		secretUndermine: [],
		cells: {},
		entryStatuses: {},
		...partial,
	};
}

const DEFAULT_ANCHORS: ArcElementDef[] = [
	{ key: 'ghost', name: 'Duch', kind: 'anchor', multi: false },
	{ key: 'lieActive', name: 'Kłamstwo aktywne', kind: 'anchor', multi: true },
	{ key: 'lieTested', name: 'Kłamstwo testowane', kind: 'anchor', multi: true },
	{ key: 'truthContact', name: 'Pierwszy kontakt z Prawdą', kind: 'anchor', multi: true },
	{ key: 'truthAccepted', name: 'Prawda przyjęta', kind: 'anchor', multi: true },
];

const PROFILE: Pick<StructureProfile, 'arcElements'> = { arcElements: DEFAULT_ANCHORS };

test('normalizeArcPosition handles undefined, zero, rounding and clamping', () => {
	assert.equal(normalizeArcPosition(undefined), undefined);
	assert.equal(normalizeArcPosition(''), undefined);
	assert.equal(normalizeArcPosition('abc'), undefined);
	assert.deepEqual(normalizeArcPosition(0), { value: 0, clamped: false });
	assert.deepEqual(normalizeArcPosition(-3), { value: -3, clamped: false });
	assert.deepEqual(normalizeArcPosition(7), { value: 5, clamped: true });
	assert.deepEqual(normalizeArcPosition(-9), { value: -5, clamped: true });
	assert.deepEqual(normalizeArcPosition(2.6), { value: 3, clamped: true });
});

test('getBeatArcPosition distinguishes explicit 0 from missing entry', () => {
	const beatWithZero = makeBeat({
		filePath: 'b1.md', name: 'Midpoint', act: 2, order: 1,
		arcPositions: { merharin: 0 },
	});
	const beatEmpty = makeBeat({
		filePath: 'b2.md', name: 'Hook', act: 1, order: 1,
	});
	assert.equal(getBeatArcPosition(beatWithZero, 'merharin'), 0);
	assert.equal(getBeatArcPosition(beatEmpty, 'merharin'), undefined);
});

test('computeArcAxisStats handles empty, single and multi-beat arcs', () => {
	const b1 = makeBeat({ filePath: 'b1.md', name: 'Prolog', act: 1, order: 1, arcPositions: { merharin: -3 } });
	const b2 = makeBeat({ filePath: 'b2.md', name: 'Hook', act: 1, order: 2 });
	const b3 = makeBeat({ filePath: 'b3.md', name: 'Midpoint', act: 2, order: 1, arcPositions: { merharin: -3 } });
	const b4 = makeBeat({ filePath: 'b4.md', name: 'Climax', act: 3, order: 1, arcPositions: { merharin: 2 } });

	// Empty
	const emptyStats = computeArcAxisStats('merharin', []);
	assert.equal(emptyStats.range, null);
	assert.equal(emptyStats.largestJump, null);
	assert.deepEqual(emptyStats.coverage, { filled: 0, total: 0, percent: 0, missing: 0 });

	// Single beat with position
	const singleStats = computeArcAxisStats('merharin', [b1, b2]);
	assert.equal(singleStats.range, null);
	assert.equal(singleStats.largestJump, null);
	assert.deepEqual(singleStats.coverage, { filled: 1, total: 2, percent: 50, missing: 1 });

	// Multi-beat skipping b2 without position
	const multiStats = computeArcAxisStats('merharin', [b1, b2, b3, b4]);
	assert.deepEqual(multiStats.range, { from: -3, to: 2, delta: 5 });
	assert.equal(multiStats.largestJump?.delta, 5);
	assert.equal(multiStats.largestJump?.fromBeat.name, 'Midpoint');
	assert.equal(multiStats.largestJump?.toBeat.name, 'Climax');
	assert.equal(multiStats.largestJump?.isWarning, true);
	assert.deepEqual(multiStats.coverage, { filled: 3, total: 4, percent: 75, missing: 1 });
});

test('jump of 4 is not a warning, jump of 5 is a warning', () => {
	const arc = makeArc();
	const b1 = makeBeat({ filePath: 'b1.md', name: 'A', act: 1, order: 1, arcPositions: { merharin: -2 } });
	const b2 = makeBeat({ filePath: 'b2.md', name: 'B', act: 1, order: 2, arcPositions: { merharin: 2 } });
	const b3 = makeBeat({ filePath: 'b3.md', name: 'C', act: 1, order: 3, arcPositions: { merharin: -3 } });

	const jump4 = validateArcAxis(arc, [b1, b2], PROFILE);
	assert.equal(jump4.some(i => i.code === 'position-jump'), false);

	const jump5 = validateArcAxis(arc, [b1, b2, b3], PROFILE);
	const item = jump5.find(i => i.code === 'position-jump');
	assert.ok(item);
	assert.equal(item.severity, 'warning');
	assert.equal(item.targetBeatPath, 'b3.md');
});

test('toggleArcAnchor transfers multi:false anchor and toggles multi:true independently', () => {
	const ghost = DEFAULT_ANCHORS[0]!;
	const truthAccepted = DEFAULT_ANCHORS[4]!;
	const b1 = makeBeat({
		filePath: 'b1.md', name: 'Prolog', act: 1, order: 1,
		arcAnchors: { merharin: ['ghost', 'truthAccepted'] },
	});
	const b2 = makeBeat({ filePath: 'b2.md', name: 'Hook', act: 1, order: 2 });

	// Transfer ghost from b1 to b2
	const transfer = toggleArcAnchor([b1, b2], 'merharin', 'b2.md', ghost);
	assert.equal(transfer.enabled, true);
	assert.deepEqual(transfer.transferredFrom, { filePath: 'b1.md', beatName: 'Prolog' });
	assert.deepEqual(transfer.updates, [
		{ filePath: 'b1.md', anchors: ['truthAccepted'] },
		{ filePath: 'b2.md', anchors: ['ghost'] },
	]);

	// Toggle off ghost on b1
	const remove = toggleArcAnchor([b1, b2], 'merharin', 'b1.md', ghost);
	assert.equal(remove.enabled, false);
	assert.equal(remove.transferredFrom, undefined);
	assert.deepEqual(remove.updates, [
		{ filePath: 'b1.md', anchors: ['truthAccepted'] },
	]);

	// Add multi:true truthAccepted on b2 without removing from b1
	const addMulti = toggleArcAnchor([b1, b2], 'merharin', 'b2.md', truthAccepted);
	assert.equal(addMulti.enabled, true);
	assert.equal(addMulti.transferredFrom, undefined);
	assert.deepEqual(addMulti.updates, [
		{ filePath: 'b2.md', anchors: ['truthAccepted'] },
	]);
});

test('validateArcAxis handles anchor order ok, invalid, missing pair and custom profiles', () => {
	const arc = makeArc({
		ghost: 'g', lie: 'l', truth: 't', want: 'w', need: 'n', flaws: 'f', handicaps: 'h', limitations: 'lim',
	});
	assert.equal(computeArcFoundationCompleteness(arc).filled, 8);

	// OK order
	const okBeats = [
		makeBeat({ filePath: 'b1.md', name: 'A', act: 1, order: 1, arcAnchors: { merharin: ['ghost', 'lieTested'] } }),
		makeBeat({ filePath: 'b2.md', name: 'B', act: 2, order: 1, arcAnchors: { merharin: ['truthContact', 'truthAccepted'] } }),
	];
	const okVal = validateArcAxis(arc, okBeats, PROFILE);
	assert.equal(okVal.some(i => i.code === 'anchor-order-ok'), true);
	assert.equal(countArcWarnings(okVal), 0);

	// Invalid order
	const badBeats = [
		makeBeat({ filePath: 'b1.md', name: 'A', act: 1, order: 1, arcAnchors: { merharin: ['ghost', 'truthContact'] } }),
		makeBeat({ filePath: 'b2.md', name: 'B', act: 2, order: 1, arcAnchors: { merharin: ['lieTested', 'truthAccepted'] } }),
	];
	const badVal = validateArcAxis(arc, badBeats, PROFILE);
	assert.equal(badVal.some(i => i.code === 'anchor-order-invalid'), true);
	assert.equal(countArcWarnings(badVal), 1);

	// Missing one of the pair -> no anchor-order item
	const partialBeats = [
		makeBeat({ filePath: 'b1.md', name: 'A', act: 1, order: 1, arcAnchors: { merharin: ['ghost', 'lieTested'] } }),
	];
	const partialVal = validateArcAxis(arc, partialBeats, PROFILE);
	assert.equal(partialVal.some(i => i.code.startsWith('anchor-order')), false);
	assert.equal(countArcWarnings(partialVal), 1); // missing truthAccepted

	// Custom profile with different anchors (no ghost/truthAccepted)
	const customProfile: Pick<StructureProfile, 'arcElements'> = {
		arcElements: [{ key: 'turn', name: 'Zwrot', kind: 'anchor', multi: false }],
	};
	const customVal = validateArcAxis(arc, okBeats, customProfile);
	assert.equal(countArcWarnings(customVal), 0);
});

test('formatting helpers match mockup conventions', () => {
	assert.equal(formatSignedAxisValue(-3), '−3');
	assert.equal(formatSignedAxisValue(2), '+2');
	assert.equal(formatSignedAxisValue(0), '0');
	assert.equal(formatAxisStateLabel(undefined), 'Brak pozycji');
	assert.equal(formatAxisStateLabel(-3), 'W Kłamstwie');
	assert.equal(formatAxisStateLabel(0), 'Punkt zwrotny');
	assert.equal(formatAxisStateLabel(2), 'W Prawdzie');
	assert.equal(computeSparklinePercent(-5), 10);
	assert.equal(computeSparklinePercent(-4), 10);
	assert.equal(computeSparklinePercent(-3), 20);
	assert.equal(computeSparklinePercent(2), 70);
	assert.equal(computeSparklinePercent(5), 100);
});
