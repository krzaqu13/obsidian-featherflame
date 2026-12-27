import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveSecretReferencedBeatPaths } from '../src/services/secretMatchingLogic.ts';
import { validatePlotGrid } from '../src/areas/plotgrid/PlotGridValidator.ts';
import type { Beat } from '../src/models/Beat.ts';
import type { Secret } from '../src/models/Secret.ts';
import type { Arc } from '../src/models/Arc.ts';
import type { Character } from '../src/models/Character.ts';

function beat(order: number, name: string): Beat {
	return {
		filePath: `K/Beats/${order}.md`,
		name,
		act: 1,
		order,
		status: 'proposed',
		secretSeed: [],
		secretPartial: [],
		secretReveal: [],
		secretUndermine: [],
		cells: {},
		entryStatuses: {},
	};
}

test('resolveSecretReferencedBeatPaths resolves reveal_target, lists, and beat ranges', () => {
	const beats = [
		beat(2, 'Prologue (organization)'),
		beat(4, '0.01 The Hook'),
		beat(5, '4.01 The Calling'),
		beat(6, '8.01 The New Realm'),
		beat(7, '12.01 Point of No Return'),
		beat(8, '17.01 Midpoint'),
	];

	const s5: Secret = {
		filePath: 'K/Secrets/S5.md',
		id: 'S5',
		title: 'How big is it?',
		truth: 'Very large',
		knownBy: [],
		revealTarget: 'Prologue (organization)',
		twist: false,
		seedRequired: true,
	};
	assert.deepEqual([...resolveSecretReferencedBeatPaths(s5, beats)], ['K/Beats/2.md']);

	const s7: Secret = {
		filePath: 'K/Secrets/S7.md',
		id: 'S7',
		title: 'Methods',
		truth: 'Hunts druids',
		knownBy: [],
		beatRef: 'Hook, Calling, 8.01–12.01',
		twist: false,
		seedRequired: true,
	};
	assert.deepEqual(
		[...resolveSecretReferencedBeatPaths(s7, beats)],
		['K/Beats/4.md', 'K/Beats/5.md', 'K/Beats/6.md', 'K/Beats/7.md'],
	);
});

test('validator V3 lowers severity to info for Beat/reveal_target reference and V14 checks owner in Cast', () => {
	const beats = [beat(4, '0.01 The Hook')];
	const secret: Secret = {
		filePath: 'K/Secrets/S7.md',
		id: 'S7',
		title: 'Methods',
		truth: 'Description',
		knownBy: [],
		beatRef: 'Hook',
		twist: false,
		seedRequired: true,
	};
	const arc: Arc = {
		filePath: 'K/Arcs/Merharin.md',
		id: 'merharin',
		name: 'Merharin Arc',
		owner: 'Merharin',
		color: '#c9a24a',
		columnOrder: 1,
		subcolumnNames: [],
		status: 'approved',
		definitions: {},
	};
	const characters: Character[] = [{
		filePath: 'K/Characters/Vaelthar.md',
		id: 'vaelthar',
		name: 'Vaelthar',
		arcRoles: {},
	}];

	const result = validatePlotGrid(beats, [arc], [], [], [secret], [], [], characters);
	const v3 = result.issues.find(i => i.title === 'Missing full reveal: S7');
	assert.equal(v3?.severity, 'info');

	const v14 = result.issues.find(i => i.title.startsWith('Arc owner not in cast'));
	assert.equal(v14?.severity, 'info');
	assert.match(v14?.title ?? '', /Merharin/);
});
