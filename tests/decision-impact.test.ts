import test from 'node:test';
import assert from 'node:assert/strict';
import type { Arc } from '../src/models/Arc';
import type { Beat } from '../src/models/Beat';
import type { Decision } from '../src/models/Decision';
import type { Secret } from '../src/models/Secret';
import { cellKey } from '../src/services/PlotGridReader';
import { computeDecisionImpact } from '../src/services/decisionImpact';
import { buildLocalDecisionGraph, pickDefaultCenterDecision } from '../src/services/decisionLocalGraph';

function makeDecision(overrides: Partial<Decision> & { id: string }): Decision {
	return {
		filePath: `decisions/${overrides.id}.md`,
		question: `Question ${overrides.id}`,
		dependsOn: [],
		unlocks: [],
		status: 'open',
		supersedes: [],
		...overrides,
	};
}

function makeBeat(overrides: Partial<Beat> & { id: string; name: string }): Beat {
	return {
		filePath: `beats/${overrides.id}.md`,
		order: 1,
		secretSeed: [],
		secretPartial: [],
		secretReveal: [],
		secretUndermine: [],
		cells: {},
		status: 'planned',
		...overrides,
	} as Beat;
}

test('computeDecisionImpact separates direct dependents and deduplicates diamond downstream chain', () => {
	const d1 = makeDecision({ id: '1', status: 'resolved', unlocks: ['13'] });
	const d3 = makeDecision({ id: '3', status: 'open', unlocks: ['13'] });
	const d13 = makeDecision({ id: '13', status: 'resolved', dependsOn: ['1', '3'], unlocks: ['14', '15', '18', '19'] });
	const d14 = makeDecision({ id: '14', status: 'open', dependsOn: ['13'] });
	const d15 = makeDecision({ id: '15', status: 'open', dependsOn: ['13'] });
	const d18 = makeDecision({ id: '18', status: 'open', dependsOn: ['13'] });
	const d19 = makeDecision({ id: '19', status: 'open', dependsOn: ['13'] });
	const d20 = makeDecision({ id: '20', status: 'open', dependsOn: ['18', '19'] });

	const impact = computeDecisionImpact(d13, {
		decisions: [d1, d3, d13, d14, d15, d18, d19, d20],
		beats: [],
		secrets: [],
		arcs: [],
	});

	assert.deepEqual(impact.dependsOn.map(r => r.rawId), ['1', '3']);
	assert.deepEqual(impact.directDependents.map(r => r.rawId), ['14', '15', '18', '19']);
	assert.deepEqual(impact.furtherDownstream.map(r => `${r.decision.id}:${r.distance}`), ['20:2']);

	// Resolved #13 depending on open #3 emits a status warning.
	assert.ok(impact.warnings.some(w => w.kind === 'status' && w.severity === 'warn' && w.message.includes('#3')));
});

test('computeDecisionImpact aggregates secrets across all 4 event kinds and ignores non-text arcs', () => {
	const arcText: Arc = { id: 'arc_main', name: 'Main Arc', order: 1 };
	const arcEmpty: Arc = { id: 'arc_empty', name: 'Empty Arc', order: 2 };
	const secret: Secret = {
		filePath: 'secrets/S1.md',
		id: 'S1',
		title: 'Secret One',
	} as Secret;

	const beat = makeBeat({
		id: 'b1',
		name: 'Opening',
		secretSeed: ['S1'],
		secretReveal: ['S1', 'S_MISSING'],
		cells: { [cellKey('arc_main', null, 'arc')]: ['Hero takes the vow'] },
	});
	const d1 = makeDecision({ id: '1', relatedBeats: ['b1', 'b1', 'missing-beat'] });

	const impact = computeDecisionImpact(d1, {
		decisions: [d1],
		beats: [beat],
		secrets: [secret],
		arcs: [arcText, arcEmpty],
	});

	assert.equal(impact.pinnedBeats.length, 2); // deduplicated b1 + missing-beat
	assert.equal(impact.secrets.length, 2);
	const s1 = impact.secrets.find(s => s.secretId === 'S1')!;
	assert.deepEqual(s1.events[0]!.kinds, ['seed', 'reveal']);
	assert.equal(impact.secrets.find(s => s.secretId === 'S_MISSING')!.missing, true);
	assert.deepEqual(impact.arcs.map(a => a.arc.id), ['arc_main']);
	assert.ok(impact.warnings.some(w => w.kind === 'missing-ref' && w.message.includes('missing-beat')));
	assert.ok(impact.warnings.some(w => w.kind === 'missing-ref' && w.message.includes('S_MISSING')));
});

test('computeDecisionImpact traverses superseded nodes and suppresses status warning on superseded decision', () => {
	const d1 = makeDecision({ id: '1', status: 'open' });
	const d2 = makeDecision({ id: '2', status: 'resolved', dependsOn: ['1'] });
	const d3 = makeDecision({ id: '3', status: 'resolved', supersedes: ['2'] });
	const d4 = makeDecision({ id: '4', status: 'open', dependsOn: ['2'] });

	const supImpact = computeDecisionImpact(d2, {
		decisions: [d1, d2, d3, d4],
		beats: [],
		secrets: [],
		arcs: [],
	});
	assert.equal(supImpact.isSuperseded, true);
	assert.ok(!supImpact.warnings.some(w => w.kind === 'status'));

	const depImpact = computeDecisionImpact(d4, {
		decisions: [d1, d2, d3, d4],
		beats: [],
		secrets: [],
		arcs: [],
	});
	assert.ok(depImpact.warnings.some(w => w.kind === 'superseded' && w.message.includes('#2')));
});

test('buildLocalDecisionGraph respects depth limits and counts diamond paths', () => {
	const d1 = makeDecision({ id: '1' });
	const d2 = makeDecision({ id: '2', dependsOn: ['1'] });
	const d3 = makeDecision({ id: '3', dependsOn: ['1'] });
	const d4 = makeDecision({ id: '4', dependsOn: ['2', '3'] });
	const d5 = makeDecision({ id: '5', dependsOn: ['4'] });
	const all = [d1, d2, d3, d4, d5];

	const g1 = buildLocalDecisionGraph(d1, all, 1);
	assert.equal(g1.downstreamLayers.length, 1);
	assert.equal(g1.hiddenDownstreamCount, 2);

	const g2 = buildLocalDecisionGraph(d1, all, 2);
	assert.equal(g2.hiddenDownstreamCount, 1);
	const node4 = g2.nodes.get('4')!;
	assert.equal(node4.pathCount, 2);
	assert.deepEqual(node4.viaIds, ['2', '3']);

	const gAll = buildLocalDecisionGraph(d1, all, 'all');
	assert.equal(gAll.hiddenDownstreamCount, 0);
	assert.equal(gAll.nodes.get('5')!.distance, 3);
	assert.equal(pickDefaultCenterDecision(all)?.id, '4');
});
