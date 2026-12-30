import test from 'node:test';
import assert from 'node:assert/strict';
import type { Decision } from '../src/models/Decision';
import {
	buildGlobalDecisionGraph,
	collectConnectedChain,
	GLOBAL_GRAPH_LAYOUT,
	globalEdgeKey,
} from '../src/services/decisionGlobalGraph';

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

test('buildGlobalDecisionGraph lays out tree levels without overlapping siblings', () => {
	const decisions = [
		makeDecision({ id: '1' }),
		makeDecision({ id: '2', dependsOn: ['1'] }),
		makeDecision({ id: '3', dependsOn: ['1'] }),
		makeDecision({ id: '4', dependsOn: ['2'] }),
		makeDecision({ id: '5' }),
	];

	const model = buildGlobalDecisionGraph(decisions);

	assert.equal(model.nodes.length, 4);
	assert.equal(model.standalone.length, 1);
	assert.equal(model.standalone[0].decision.id, '5');
	assert.equal(model.edges.length, 3);

	const n1 = model.nodeMap.get('1')!;
	const n2 = model.nodeMap.get('2')!;
	const n3 = model.nodeMap.get('3')!;
	const n4 = model.nodeMap.get('4')!;

	assert.equal(n1.level, 0);
	assert.equal(n1.isRoot, true);
	assert.equal(n2.level, 1);
	assert.equal(n3.level, 1);
	assert.equal(n4.level, 2);
	assert.equal(n4.isLeaf, true);

	assert.ok(n1.y < n2.y);
	assert.ok(n2.y < n4.y);
	assert.ok(Math.abs(n2.x - n3.x) >= GLOBAL_GRAPH_LAYOUT.nodeWidth);
});

test('buildGlobalDecisionGraph places diamond child below deepest parent', () => {
	const decisions = [
		makeDecision({ id: '1' }),
		makeDecision({ id: '2', dependsOn: ['1'] }),
		makeDecision({ id: '3', dependsOn: ['1', '2'] }),
	];

	const model = buildGlobalDecisionGraph(decisions);
	assert.equal(model.nodeMap.get('1')!.level, 0);
	assert.equal(model.nodeMap.get('2')!.level, 1);
	assert.equal(model.nodeMap.get('3')!.level, 2);
});

test('buildGlobalDecisionGraph handles cycles safely and marks back-edge', () => {
	const decisions = [
		makeDecision({ id: '1', dependsOn: ['2'] }),
		makeDecision({ id: '2', dependsOn: ['1'] }),
	];

	const model = buildGlobalDecisionGraph(decisions);
	assert.equal(model.nodes.length, 2);
	assert.equal(model.edges.length, 2);
	assert.ok(model.edges.some(e => e.isBackEdge));
	assert.ok(model.nodes.every(n => n.inCycle));
});

test('collectConnectedChain gathers full upstream and downstream chain', () => {
	const decisions = [
		makeDecision({ id: '1' }),
		makeDecision({ id: '2', dependsOn: ['1'] }),
		makeDecision({ id: '3', dependsOn: ['2'] }),
		makeDecision({ id: '4', dependsOn: ['3'] }),
		makeDecision({ id: '10' }),
		makeDecision({ id: '11', dependsOn: ['10'] }),
	];

	const model = buildGlobalDecisionGraph(decisions);
	const chain = collectConnectedChain('2', model.edges);

	assert.deepEqual(Array.from(chain.upstreamIds).sort(), ['1']);
	assert.deepEqual(Array.from(chain.downstreamIds).sort(), ['3', '4']);
	assert.ok(chain.edgeKeys.has(globalEdgeKey('1', '2')));
	assert.ok(chain.edgeKeys.has(globalEdgeKey('2', '3')));
	assert.ok(chain.edgeKeys.has(globalEdgeKey('3', '4')));
	assert.ok(!chain.edgeKeys.has(globalEdgeKey('10', '11')));
});
