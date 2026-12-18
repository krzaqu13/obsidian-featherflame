import test from 'node:test';
import assert from 'node:assert/strict';

import {
	collectOpenQuestions,
	computeLegendSummary,
	computeSupersededMap,
	buildDecisionGraphLayers,
	findDecisionDependencyCycles,
	findDecisionById,
	parseDecisionIdList,
	resolveUnlockTarget,
} from '../src/services/openQuestionsLogic.ts';
import type { Arc } from '../src/models/Arc.ts';
import type { Beat } from '../src/models/Beat.ts';
import type { Character } from '../src/models/Character.ts';
import type { Decision } from '../src/models/Decision.ts';
import type { Secret } from '../src/models/Secret.ts';

test('findDecisionById and computeSupersededMap handle 16 vs 16.0 and supersedes list', () => {
	const decisions: Decision[] = [
		{
			filePath: 'D/16.0.md',
			id: '16.0',
			question: 'Old',
			dependsOn: [],
			unlocks: [],
			status: 'resolved',
			supersedes: [],
		},
		{
			filePath: 'D/18.0.md',
			id: '18.0',
			question: 'New',
			dependsOn: [],
			unlocks: [],
			status: 'resolved',
			supersedes: ['16'],
		},
		{
			filePath: 'D/34.md',
			id: '34',
			question: 'Old 34',
			dependsOn: [],
			unlocks: [],
			status: 'resolved',
			supersedes: [],
		},
		{
			filePath: 'D/35.md',
			id: '35',
			question: 'Old 35',
			dependsOn: [],
			unlocks: [],
			status: 'resolved',
			supersedes: [],
		},
		{
			filePath: 'D/42.md',
			id: '42',
			question: 'New 42',
			dependsOn: [],
			unlocks: [],
			status: 'resolved',
			supersedes: ['34', '35'],
		},
	];

	assert.equal(findDecisionById(decisions, '#16')?.id, '16.0');
	const sup = computeSupersededMap(decisions);
	assert.deepEqual(sup.get('16.0'), ['18.0']);
	assert.deepEqual(sup.get('34'), ['42']);
	assert.deepEqual(sup.get('35'), ['42']);
});

test('resolveUnlockTarget distinguishes decision IDs, beats, tabs, and plain labels', () => {
	const decisions: Decision[] = [{
		filePath: 'D/1.0.md',
		id: '1.0',
		question: 'Who is Vaelthar?',
		dependsOn: [],
		unlocks: [],
		status: 'resolved',
		supersedes: [],
	}];
	const beats: Beat[] = [{
		filePath: 'B/04.md',
		name: '0.01 The Hook',
		act: 1,
		order: 4,
		status: 'proposed',
		secretSeed: [],
		secretPartial: [],
		secretReveal: [],
		secretUndermine: [],
		cells: {},
		entryStatuses: {},
	}];

	assert.equal(resolveUnlockTarget('1.0', { decisions, beats }).kind, 'decision');
	assert.equal(resolveUnlockTarget('Hook', { decisions, beats }).kind, 'beat');
	assert.equal(resolveUnlockTarget('Cast', { decisions, beats }).kind, 'tab');
	assert.equal(resolveUnlockTarget('world', { decisions, beats }).kind, 'text');
});

test('computeLegendSummary and collectOpenQuestions aggregate data across all classes', () => {
	const arcs: Arc[] = [{
		filePath: 'A/Merharin.md',
		id: 'merharin',
		name: 'Merharin Arc',
		color: '#c9a24a',
		columnOrder: 1,
		subcolumnNames: ['Ghost', 'Isolation'],
		status: 'approved',
		definitions: {},
		definitionStatus: { Ghost: 'approved', Isolation: 'proposed' },
		notes: { Isolation: '[?] Where does isolation come from?' },
	}];
	const beats: Beat[] = [{
		filePath: 'B/04.md',
		name: '0.01 The Hook',
		act: 1,
		order: 4,
		status: 'partial',
		secretSeed: [],
		secretPartial: [],
		secretReveal: [],
		secretUndermine: [],
		cells: {},
		entryStatuses: {},
		extraFields: { ToDecide: '[?] Captain name' },
	}];
	const characters: Character[] = [{
		filePath: 'P/Torven.md',
		id: 'torven',
		name: 'Torven',
		sourceConfidence: 'partial',
		openQuestions: '[?] When do we meet him?',
		arcRoles: {},
	}];
	const secrets: Secret[] = [{
		filePath: 'S/S8.md',
		id: 'S8',
		title: 'Reveal 5',
		truth: '',
		knownBy: [],
		twist: false,
		seedRequired: true,
		sourceConfidence: 'open',
	}];
	const decisions: Decision[] = [
		{
			filePath: 'D/1.md',
			id: '1',
			question: 'Open ready',
			dependsOn: [],
			unlocks: [],
			status: 'open',
			supersedes: [],
		},
		{
			filePath: 'D/2.md',
			id: '2',
			question: 'Open blocked',
			dependsOn: ['1'],
			unlocks: [],
			status: 'open',
			supersedes: [],
		},
	];

	const summary = computeLegendSummary({ arcs, beats, characters, secrets, decisions });
	assert.equal(summary.arcs.approved, 1);
	assert.equal(summary.arcs.proposed, 1);
	assert.equal(summary.beats.partial, 1);
	assert.equal(summary.characters.partial, 1);
	assert.equal(summary.secrets.open, 1);
	assert.equal(summary.decisions.readyToDecide, 1);
	assert.equal(summary.decisions.blocked, 1);

	const questions = collectOpenQuestions({ arcs, beats, characters, secrets, decisions });
	assert.equal(questions.length, 6);
	assert.equal(questions.filter(q => q.kind === 'beat').length, 1);
	assert.equal(questions.filter(q => q.kind === 'arc').length, 1);
	assert.equal(questions.filter(q => q.kind === 'character').length, 1);
	assert.equal(questions.filter(q => q.kind === 'secret').length, 1);
	assert.equal(questions.filter(q => q.kind === 'decision' && q.blocked).length, 1);
});

test('parseDecisionIdList splits comma/semicolon-separated dependency lists', () => {
	assert.deepEqual(parseDecisionIdList(['1, 3', 'D12; #16']), ['1', '3', 'D12', '#16']);
});

test('decision graph groups dependency layers and detects cycles', () => {
	const decisions: Decision[] = [
		{
			filePath: 'D/1.md',
			id: '1',
			question: 'Root',
			dependsOn: [],
			unlocks: [],
			status: 'resolved',
			supersedes: [],
		},
		{
			filePath: 'D/2.md',
			id: '2',
			question: 'Next',
			dependsOn: ['1'],
			unlocks: [],
			status: 'open',
			supersedes: [],
		},
		{
			filePath: 'D/3.md',
			id: '3',
			question: 'Further',
			dependsOn: ['2'],
			unlocks: [],
			status: 'open',
			supersedes: [],
		},
	];
	assert.deepEqual(buildDecisionGraphLayers(decisions).map(layer => layer.decisions.map(item => item.id)), [
		['1'],
		['2'],
		['3'],
	]);
	assert.deepEqual(findDecisionDependencyCycles(decisions), []);

	decisions[0]!.dependsOn = ['3'];
	const cycles = findDecisionDependencyCycles(decisions);
	assert.deepEqual(cycles, [['1', '3', '2', '1']]);
	assert.equal(buildDecisionGraphLayers(decisions).at(-1)?.label, 'Cycle or missing dependencies');
});
