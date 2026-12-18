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

function makeArc(partial: Partial<Arc> & { id: string; name: string }): Arc {
	return {
		filePath: `Arcs/${partial.name}.md`,
		color: '#c9a24a',
		columnOrder: 1,
		subcolumnNames: [],
		status: 'approved',
		definitions: {},
		...partial,
	};
}

function makeChar(partial: Partial<Character> & { id: string; name: string }): Character {
	return {
		filePath: `Characters/${partial.name}.md`,
		arcRoles: {},
		...partial,
	};
}

test('findCharacterOwnedArcs matches arcs by owner case-insensitively', () => {
	const merharin = makeChar({ id: 'merharin', name: 'Merharin' });
	const arcs = [
		makeArc({ id: 'merharin', name: 'Merharin Arc', owner: 'merharin' }),
		makeArc({ id: 'vaelthar', name: 'Vaelthar Arc', owner: 'Vaelthar' }),
	];

	assert.deepEqual(
		findCharacterOwnedArcs(merharin, arcs).map(a => a.id),
		['merharin'],
	);
});

test('findUnownedArcs returns arcs without matching character', () => {
	const chars = [makeChar({ id: 'merharin', name: 'Merharin' })];
	const arcs = [
		makeArc({ id: 'merharin', name: 'Merharin Arc', owner: 'Merharin' }),
		makeArc({ id: 'vaelthar', name: 'Vaelthar Arc', owner: 'Vaelthar' }),
		makeArc({ id: 'anon', name: 'Unowned Arc' }),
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
		makeArc({ id: 'merharin', name: 'Merharin Arc', owner: 'Merharin' }),
		makeArc({ id: 'vaelthar', name: 'Vaelthar Arc', owner: 'Vaelthar' }),
	];

	assert.deepEqual(
		resolveCharactersFocus(chars, arcs, { arcId: 'vaelthar', ownerName: 'Vaelthar' }),
		{ kind: 'character', filePath: 'Characters/Vaelthar.md', arcId: 'vaelthar' },
	);
});

test('resolveCharactersFocus falls back to unowned arc when no character matches', () => {
	const chars = [makeChar({ id: 'merharin', name: 'Merharin' })];
	const arcs = [
		makeArc({ id: 'merharin', name: 'Merharin Arc', owner: 'Merharin' }),
		makeArc({ id: 'vaelthar', name: 'Vaelthar Arc', owner: 'Vaelthar' }),
	];

	assert.deepEqual(
		resolveCharactersFocus(chars, arcs, { arcId: 'vaelthar', ownerName: 'Vaelthar' }),
		{ kind: 'arc', arcId: 'vaelthar' },
	);
});

test('statusClassSlug normalizes confidence statuses', () => {
	assert.equal(statusClassSlug('approved'), 'approved');
	assert.equal(statusClassSlug('APPROVED'), 'approved');
	assert.equal(statusClassSlug('partial'), 'partial');
	assert.equal(statusClassSlug('proposed'), 'proposed');
	assert.equal(statusClassSlug('open'), 'open');
});

test('arcHasOpenQuestions detects notes and [?] markers in definitions and foundations', () => {
	const clean = makeArc({
		id: 'a',
		name: 'A',
		subcolumnNames: ['Ghost'],
		ghost: 'Clear event',
	});
	const withMarker = makeArc({
		id: 'b',
		name: 'B',
		subcolumnNames: ['Ghost'],
		definitions: { Ghost: '[?] To be decided' },
	});
	const withNote = makeArc({
		id: 'c',
		name: 'C',
		subcolumnNames: ['Ghost'],
		notes: { Ghost: 'Check motivation' },
	});

	assert.equal(arcHasOpenQuestions(clean), false);
	assert.equal(arcHasOpenQuestions(withMarker), true);
	assert.equal(arcHasOpenQuestions(withNote), true);
});
