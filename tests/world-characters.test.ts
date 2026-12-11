import test from 'node:test';
import assert from 'node:assert/strict';

import type { Arc } from '../src/models/Arc.ts';
import type { Character } from '../src/models/Character.ts';
import {
	arcHasOpenQuestions,
	findCharacterOwnedArcs,
	findUnownedArcs,
	resolveCharactersFocus,
	statusClassSlug,
} from '../src/services/worldCharactersLogic.ts';

function makeArc(partial: Partial<Arc> & { id: string; nazwa: string }): Arc {
	return {
		filePath: `Arcy/${partial.nazwa}.md`,
		kolor: '#c9a24a',
		columnOrder: 1,
		podkolumny: [],
		stan: 'zatw',
		definitions: {},
		...partial,
	};
}

function makeChar(partial: Partial<Character> & { id: string; name: string }): Character {
	return {
		filePath: `Postacie/${partial.name}.md`,
		roleWLukach: {},
		...partial,
	};
}

test('findCharacterOwnedArcs matches arcs by owner case-insensitively', () => {
	const merharin = makeChar({ id: 'merharin', name: 'Merharin' });
	const arcs = [
		makeArc({ id: 'merharin', nazwa: 'Łuk Merharina', owner: 'merharin' }),
		makeArc({ id: 'vaelthar', nazwa: 'Łuk Vaelthara', owner: 'Vaelthar' }),
	];

	assert.deepEqual(
		findCharacterOwnedArcs(merharin, arcs).map(a => a.id),
		['merharin'],
	);
});

test('findUnownedArcs returns arcs without matching character', () => {
	const chars = [makeChar({ id: 'merharin', name: 'Merharin' })];
	const arcs = [
		makeArc({ id: 'merharin', nazwa: 'Łuk Merharina', owner: 'Merharin' }),
		makeArc({ id: 'vaelthar', nazwa: 'Łuk Vaelthara', owner: 'Vaelthar' }),
		makeArc({ id: 'anon', nazwa: 'Łuk bez ownera' }),
	];

	assert.deepEqual(
		findUnownedArcs(chars, arcs).map(a => a.id),
		['vaelthar', 'anon'],
	);
});

test('resolveCharactersFocus selects owner character when navigating from an owned arc', () => {
	const chars = [
		makeChar({ id: 'merharin', name: 'Merharin' }),
		makeChar({ id: 'vaelthar', name: 'Vaelthar' }),
	];
	const arcs = [
		makeArc({ id: 'merharin', nazwa: 'Łuk Merharina', owner: 'Merharin' }),
		makeArc({ id: 'vaelthar', nazwa: 'Łuk Vaelthara', owner: 'Vaelthar' }),
	];

	assert.deepEqual(
		resolveCharactersFocus(chars, arcs, { arcId: 'vaelthar', ownerName: 'Vaelthar' }),
		{ kind: 'character', filePath: 'Postacie/Vaelthar.md', arcId: 'vaelthar' },
	);
});

test('resolveCharactersFocus falls back to unowned arc when no character matches', () => {
	const chars = [makeChar({ id: 'merharin', name: 'Merharin' })];
	const arcs = [
		makeArc({ id: 'merharin', nazwa: 'Łuk Merharina', owner: 'Merharin' }),
		makeArc({ id: 'vaelthar', nazwa: 'Łuk Vaelthara', owner: 'Vaelthar' }),
	];

	assert.deepEqual(
		resolveCharactersFocus(chars, arcs, { arcId: 'vaelthar', ownerName: 'Vaelthar' }),
		{ kind: 'arc', arcId: 'vaelthar' },
	);
});

test('statusClassSlug normalizes Polish and English statuses', () => {
	assert.equal(statusClassSlug('PEWNE'), 'pewne');
	assert.equal(statusClassSlug('approved'), 'pewne');
	assert.equal(statusClassSlug('CZĘŚCIOWO'), 'czesciowo');
	assert.equal(statusClassSlug('ROBOCZE'), 'robocze');
	assert.equal(statusClassSlug('PUSTE'), 'puste');
});

test('arcHasOpenQuestions detects notes and [?] markers in definitions and foundations', () => {
	const clean = makeArc({
		id: 'a',
		nazwa: 'A',
		podkolumny: ['Rana'],
		ghost: 'Jasne zdarzenie',
	});
	const withMarker = makeArc({
		id: 'b',
		nazwa: 'B',
		podkolumny: ['Rana'],
		definitions: { Rana: '[?] Do ustalenia' },
	});
	const withNote = makeArc({
		id: 'c',
		nazwa: 'C',
		podkolumny: ['Rana'],
		uwagi: { Rana: 'Sprawdź motywację' },
	});

	assert.equal(arcHasOpenQuestions(clean), false);
	assert.equal(arcHasOpenQuestions(withMarker), true);
	assert.equal(arcHasOpenQuestions(withNote), true);
});
