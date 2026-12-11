import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveSecretReferencedBeatPaths } from '../src/services/secretMatchingLogic.ts';
import { validatePlotGrid } from '../src/areas/writing/PlotGridValidator.ts';
import type { Beat } from '../src/models/Beat.ts';
import type { Secret } from '../src/models/Secret.ts';
import type { Arc } from '../src/models/Arc.ts';
import type { Character } from '../src/models/Character.ts';

function beat(order: number, name: string): Beat {
	return {
		filePath: `K/Beaty/${order}.md`,
		name,
		act: 1,
		order,
		stan: 'prop',
		sekretZasiew: [],
		sekretCzesciowo: [],
		sekretPelne: [],
		sekretPodwazenie: [],
		cells: {},
		entryStatuses: {},
	};
}

test('resolveSecretReferencedBeatPaths rozpoznaje reveal_target, listy i zakresy beatów', () => {
	const beats = [
		beat(2, 'Prolog (organizacja)'),
		beat(4, '0.01 The Hook'),
		beat(5, '4.01 The Calling'),
		beat(6, '8.01 The New Realm'),
		beat(7, '12.01 Point of No Return'),
		beat(8, '17.01 Midpoint'),
	];

	const s5: Secret = {
		filePath: 'K/Sekrety/S5.md',
		id: 'S5',
		tytul: 'Jak wielka jest?',
		prawda: 'Bardzo rozbudowana',
		ktoWie: [],
		revealTarget: 'Prolog (organizacja)',
		twist: false,
		zasiewWymagany: true,
	};
	assert.deepEqual([...resolveSecretReferencedBeatPaths(s5, beats)], ['K/Beaty/2.md']);

	const s7: Secret = {
		filePath: 'K/Sekrety/S7.md',
		id: 'S7',
		tytul: 'Metody',
		prawda: 'Poluje na druidów',
		ktoWie: [],
		beatRef: 'Hook, Calling, 8.01–12.01',
		twist: false,
		zasiewWymagany: true,
	};
	assert.deepEqual(
		[...resolveSecretReferencedBeatPaths(s7, beats)],
		['K/Beaty/4.md', 'K/Beaty/5.md', 'K/Beaty/6.md', 'K/Beaty/7.md'],
	);
});

test('walidator V3 obniża wagę do info przy referencji Beat/reveal_target i V14 sprawdza ownera w Obsadzie', () => {
	const beats = [beat(4, '0.01 The Hook')];
	const secret: Secret = {
		filePath: 'K/Sekrety/S7.md',
		id: 'S7',
		tytul: 'Metody',
		prawda: 'Opis',
		ktoWie: [],
		beatRef: 'Hook',
		twist: false,
		zasiewWymagany: true,
	};
	const arc: Arc = {
		filePath: 'K/Arcy/Merharin.md',
		id: 'merharin',
		nazwa: 'Łuk Merharina',
		owner: 'Merharin',
		kolor: '#c9a24a',
		columnOrder: 1,
		podkolumny: [],
		stan: 'zatw',
		definitions: {},
	};
	const characters: Character[] = [{
		filePath: 'K/Postacie/Vaelthar.md',
		id: 'vaelthar',
		name: 'Vaelthar',
		roleWLukach: {},
	}];

	const result = validatePlotGrid(beats, [arc], [], [], [secret], [], [], characters);
	const v3 = result.issues.find(i => i.title === 'Brak odsłony pełnej: S7');
	assert.equal(v3?.severity, 'info');

	const v14 = result.issues.find(i => i.title.startsWith('Właściciel arcu poza obsadą'));
	assert.equal(v14?.severity, 'info');
	assert.match(v14?.title ?? '', /Merharin/);
});
