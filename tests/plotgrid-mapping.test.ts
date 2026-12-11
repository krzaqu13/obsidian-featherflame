import test from 'node:test';
import assert from 'node:assert/strict';

import {
	detectBeatFields,
	isTrajectoryValueFormat,
	mappingCellKey,
	parseFieldMappings,
	parseTrajectoryValue,
	suggestBeatMappings,
	toEntryValues,
} from '../src/services/plotGridMappingLogic.ts';
import {
	bookConfigToFrontmatter,
	parseBookFile,
	updateBookFileContent,
} from '../src/services/bookSetupLogic.ts';
import { createEmptyBookConfig } from '../src/models/BookConfig.ts';

test('parseFieldMappings czyta mapowanie z pliku książki i normalizuje aliasy', () => {
	const mappings = parseFieldMappings([
		{
			pole: 'WplywLukMerharina',
			typ: 'cell',
			cel: 'arc_merharin',
			podkolumna: 'Izolacja',
		},
		{
			source: 'TajnySekret',
			type: 'secret',
			target: 'S4',
			kind: 'O',
		},
		{ pole: '', cel: 'x' },
		'nope',
	]);

	assert.equal(mappings.length, 2);
	assert.deepEqual(mappings[0], {
		pole: 'WplywLukMerharina',
		typ: 'cell',
		cel: 'arc_merharin',
		podkolumna: 'Izolacja',
	});
	assert.equal(mappings[1]?.typ, 'secret');
	assert.equal(mappings[1]?.zdarzenie, 'pelne');
});

test('mappingCellKey dodaje prefiks kolumny i podkolumnę tylko raz', () => {
	assert.equal(
		mappingCellKey({ pole: 'X', typ: 'cell', cel: 'izolacja', kolumna: 'mechanic' }),
		'mechanic_izolacja',
	);
	assert.equal(
		mappingCellKey({ pole: 'X', typ: 'cell', cel: 'merharin', kolumna: 'arc', podkolumna: 'Rana' }),
		'arc_merharin_Rana',
	);
	assert.equal(
		mappingCellKey({ pole: 'X', typ: 'cell', cel: 'arc_merharin_Rana', podkolumna: 'Rana' }),
		'arc_merharin_Rana',
	);
});

test('toEntryValues rozbija wielolinijkowe pole na osobne wpisy komórki', () => {
	assert.deepEqual(toEntryValues('Pierwszy\nDrugi\n  Trzeci  '), ['Pierwszy', 'Drugi', 'Trzeci']);
	assert.deepEqual(toEntryValues(['a', '', 'b']), ['a', 'b']);
	assert.deepEqual(toEntryValues('pojedynczy'), ['pojedynczy']);
	assert.deepEqual(toEntryValues(null), []);
});

test('detectBeatFields pomija pola strukturalne i już zmapowane', () => {
	const detected = detectBeatFields([
		{
			Class: 'Beat',
			Order: 1,
			WplywLukMerharina: 'x',
			EtapTestuKlamstwa: '1',
			arc_merharin: ['wpis'],
			arc_merharin_stan: ['PEWNE'],
			secret_seed: ['S1'],
		},
		{ Class: 'Beat', EtapTestuKlamstwa: '2', DoWymyslenia: '?' },
	], ['WplywLukMerharina']);

	assert.deepEqual(detected, ['DoWymyslenia', 'EtapTestuKlamstwa']);
});

test('mapowanie pól przechodzi pełny obrót przez frontmatter książki', () => {
	const config = createEmptyBookConfig();
	config.title = 'Test';
	config.fieldMappings = [
		{ pole: 'WplywLukMerharina', typ: 'cell', cel: 'arc_merharin' },
		{ pole: 'Sekret', typ: 'secret', cel: 'S4', zdarzenie: 'pelne' },
	];

	const fm = bookConfigToFrontmatter(config);
	assert.equal(typeof fm['plotgrid_field_map'], 'string');
	assert.deepEqual(JSON.parse(String(fm['plotgrid_field_map'])), [
		{ pole: 'WplywLukMerharina', typ: 'cell', cel: 'arc_merharin' },
		{ pole: 'Sekret', typ: 'secret', cel: 'S4', zdarzenie: 'pelne' },
	]);

	const parsed = parseBookFile(
		`---\nClass: Book\ntitle: Test\nplotgrid_field_map: '${JSON.stringify([{ pole: 'WplywLukMerharina', typ: 'cell', cel: 'arc_merharin' }])}'\n---\n\n# Test`,
	);
	assert.equal(parsed?.fieldMappings?.length, 1);
	assert.equal(parsed?.fieldMappings?.[0]?.cel, 'arc_merharin');

	const updated = updateBookFileContent(
		'---\nClass: Book\ntitle: Stare\nplotgrid_field_map:\n  - pole: Stare\n---\n\n# Treść',
		config,
	);
	assert.ok(updated.includes('WplywLukMerharina'));
	assert.ok(!updated.includes('pole: Stare'));
	assert.ok(updated.includes('# Treść'));
});

test('parseFieldMappings obsługuje typ attribute oraz trybTekstu block', () => {
	const mappings = parseFieldMappings([
		{ pole: 'FazaLokacja', typ: 'attribute', etykieta: 'Faza / lokacja', pokazWTabeli: true },
		{ pole: 'PewneWydarzenia', typ: 'cell', cel: 'subplot_glowny', trybTekstu: 'block' },
	]);

	assert.equal(mappings[0]?.typ, 'attribute');
	assert.equal(mappings[0]?.cel, 'FazaLokacja');
	assert.equal(mappings[0]?.etykieta, 'Faza / lokacja');
	assert.equal(mappings[0]?.pokazWTabeli, true);
	assert.equal(mappings[1]?.trybTekstu, 'block');
});

test('toEntryValues w trybie block zachowuje wieloakapitowy tekst w jednym wpisie', () => {
	const raw = 'Akapit 1\nAkapit 2\nAkapit 3';
	assert.deepEqual(toEntryValues(raw, 'block'), [raw]);
	assert.deepEqual(toEntryValues('   ', 'block'), []);
});

test('suggestBeatMappings dopasowuje pola z PlotGrid_v3.6 do arców, mechanik i atrybutów', () => {
	const suggested = suggestBeatMappings(
		['WplywLukMerharina', 'WielkiMistrzGrupa', 'FazaLokacja', 'PewneWydarzenia'],
		[{ id: 'merharin', label: 'Łuk Merharina', kind: 'arc' }],
		[],
	);

	const byField = new Map(suggested.map(item => [item.pole, item]));
	assert.equal(byField.get('WplywLukMerharina')?.typ, 'cell');
	assert.equal(byField.get('WplywLukMerharina')?.cel, 'arc_merharin');
	assert.equal(byField.get('WplywLukMerharina')?.trybTekstu, 'block');

	assert.equal(byField.get('WielkiMistrzGrupa')?.typ, 'cell');
	assert.equal(byField.get('WielkiMistrzGrupa')?.cel, 'mechanic_wielki-mistrz-grupa');

	assert.equal(byField.get('FazaLokacja')?.typ, 'attribute');
	assert.equal(byField.get('FazaLokacja')?.pokazWTabeli, true);
	assert.equal(byField.get('PewneWydarzenia')?.typ, 'attribute');
	assert.equal(byField.get('PewneWydarzenia')?.pokazWTabeli, false);
});

test('parseTrajectoryValue wyłuskuje wartość liczbową ze skali Izolacja', () => {
	assert.deepEqual(parseTrajectoryValue('4'), { value: 4, max: 4 });
	assert.deepEqual(parseTrajectoryValue('2 → 3 (nawrót po stracie)'), { value: 3, max: 4 });
	assert.deepEqual(parseTrajectoryValue('0: prosi o pomoc / ją przyjmuje'), { value: 0, max: 4 });
	assert.equal(parseTrajectoryValue('—'), null);
});

test('isTrajectoryValueFormat nie traktuje prozy z liczbami jak trajektorii', () => {
	assert.equal(isTrajectoryValueFormat('4'), true);
	assert.equal(isTrajectoryValueFormat('2 → 3 (nawrót po stracie)'), true);
	assert.equal(isTrajectoryValueFormat('0: prosi o pomoc / ją przyjmuje'), true);
	assert.equal(
		isTrajectoryValueFormat('[?] Imiona i fragmenty wiedzy członków gildii (3–5). Archiwista ujawnia szczegóły.'),
		false,
	);
});
