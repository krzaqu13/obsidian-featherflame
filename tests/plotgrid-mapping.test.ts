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

test('parseFieldMappings reads mappings from book file and normalizes aliases', () => {
	const mappings = parseFieldMappings([
		{
			field: 'MerharinArcImpact',
			type: 'cell',
			cell: 'arc_merharin',
			subcolumn: 'Isolation',
		},
		{
			source: 'HiddenSecret',
			type: 'secret',
			target: 'S4',
			event: 'reveal',
		},
		{ source: '', target: 'x' },
		'nope',
	]);

	assert.equal(mappings.length, 2);
	assert.deepEqual(mappings[0], {
		source: 'MerharinArcImpact',
		type: 'cell',
		target: 'arc_merharin',
		subcolumn: 'Isolation',
	});
	assert.equal(mappings[1]?.type, 'secret');
	assert.equal(mappings[1]?.event, 'reveal');
});

test('mappingCellKey adds column prefix and subcolumn only once', () => {
	assert.equal(
		mappingCellKey({ source: 'X', type: 'cell', target: 'isolation', columnType: 'mechanic' }),
		'mechanic_isolation',
	);
	assert.equal(
		mappingCellKey({ source: 'X', type: 'cell', target: 'merharin', columnType: 'arc', subcolumn: 'Ghost' }),
		'arc_merharin_Ghost',
	);
	assert.equal(
		mappingCellKey({ source: 'X', type: 'cell', target: 'arc_merharin_Ghost', subcolumn: 'Ghost' }),
		'arc_merharin_Ghost',
	);
});

test('toEntryValues splits multiline fields into separate cell entries', () => {
	assert.deepEqual(toEntryValues('First\nSecond\n  Third  '), ['First', 'Second', 'Third']);
	assert.deepEqual(toEntryValues(['a', '', 'b']), ['a', 'b']);
	assert.deepEqual(toEntryValues('single'), ['single']);
	assert.deepEqual(toEntryValues(null), []);
});

test('detectBeatFields skips structural and already mapped fields', () => {
	const detected = detectBeatFields([
		{
			Class: 'Beat',
			Order: 1,
			MerharinArcImpact: 'x',
			LieTestStage: '1',
			arc_merharin: ['entry'],
			secret_seed: ['S1'],
		},
		{ Class: 'Beat', LieTestStage: '2', ToDecide: '?' },
	], ['MerharinArcImpact']);

	assert.deepEqual(detected, ['LieTestStage', 'ToDecide']);
});

test('field mappings round-trip through book frontmatter', () => {
	const config = createEmptyBookConfig();
	config.title = 'Test';
	config.fieldMappings = [
		{ source: 'MerharinArcImpact', type: 'cell', target: 'arc_merharin' },
		{ source: 'SecretNote', type: 'secret', target: 'S4', event: 'reveal' },
	];

	const fm = bookConfigToFrontmatter(config);
	assert.equal(typeof fm['plotgrid_field_map'], 'string');
	assert.deepEqual(JSON.parse(String(fm['plotgrid_field_map'])), [
		{ source: 'MerharinArcImpact', type: 'cell', target: 'arc_merharin' },
		{ source: 'SecretNote', type: 'secret', target: 'S4', event: 'reveal' },
	]);

	const parsed = parseBookFile(
		`---\nClass: Book\ntitle: Test\nplotgrid_field_map: '${JSON.stringify([{ source: 'MerharinArcImpact', type: 'cell', target: 'arc_merharin' }])}'\n---\n\n# Test`,
	);
	assert.equal(parsed?.fieldMappings?.length, 1);
	assert.equal(parsed?.fieldMappings?.[0]?.target, 'arc_merharin');

	const updated = updateBookFileContent(
		'---\nClass: Book\ntitle: Old\nplotgrid_field_map:\n  - source: Old\n---\n\n# Body',
		config,
	);
	assert.ok(updated.includes('MerharinArcImpact'));
	assert.ok(!updated.includes('source: Old'));
	assert.ok(updated.includes('# Body'));
});

test('parseFieldMappings handles attribute type and block textMode', () => {
	const mappings = parseFieldMappings([
		{ source: 'PhaseLocation', type: 'attribute', label: 'Phase / location', show_in_table: true },
		{ source: 'ApprovedEvents', type: 'cell', target: 'subplot_main', text_mode: 'block' },
	]);

	assert.equal(mappings[0]?.type, 'attribute');
	assert.equal(mappings[0]?.target, 'PhaseLocation');
	assert.equal(mappings[0]?.label, 'Phase / location');
	assert.equal(mappings[0]?.showInTable, true);
	assert.equal(mappings[1]?.textMode, 'block');
});

test('toEntryValues in block mode preserves multi-paragraph text as one entry', () => {
	const raw = 'Paragraph 1\nParagraph 2\nParagraph 3';
	assert.deepEqual(toEntryValues(raw, 'block'), [raw]);
	assert.deepEqual(toEntryValues('   ', 'block'), []);
});

test('suggestBeatMappings matches fields to arcs, direct columns, and attributes', () => {
	const suggested = suggestBeatMappings(
		['MerharinArcImpact', 'GrandMasterGroup', 'PhaseLocation', 'BeatNumber'],
		[
			{ id: 'merharin', label: 'Merharin Arc', kind: 'arc' },
			{ id: 'grand-master-group', label: 'Grand Master Group', kind: 'mechanic' },
		],
		[],
	);

	const byField = new Map(suggested.map(item => [item.source, item]));
	assert.equal(byField.get('MerharinArcImpact')?.type, 'cell');
	assert.equal(byField.get('MerharinArcImpact')?.target, 'arc_merharin');
	assert.equal(byField.get('MerharinArcImpact')?.textMode, 'block');

	assert.equal(byField.get('GrandMasterGroup')?.type, 'cell');
	assert.equal(byField.get('GrandMasterGroup')?.target, 'mechanic_grand-master-group');

	assert.equal(byField.get('PhaseLocation')?.type, 'attribute');
	assert.equal(byField.get('PhaseLocation')?.showInTable, true);
	assert.equal(byField.get('BeatNumber')?.type, 'attribute');
	assert.equal(byField.get('BeatNumber')?.showInTable, false);
});

test('parseTrajectoryValue extracts current numeric score from trajectory notation', () => {
	assert.deepEqual(parseTrajectoryValue('4'), { value: 4, max: 4 });
	assert.deepEqual(parseTrajectoryValue('2 → 3 (relapse after loss)'), { value: 3, max: 4 });
	assert.deepEqual(parseTrajectoryValue('0: asks for help / accepts it'), { value: 0, max: 4 });
	assert.equal(parseTrajectoryValue('—'), null);
});

test('isTrajectoryValueFormat does not treat narrative prose with numbers as a trajectory', () => {
	assert.equal(isTrajectoryValueFormat('4'), true);
	assert.equal(isTrajectoryValueFormat('2 → 3 (relapse after loss)'), true);
	assert.equal(isTrajectoryValueFormat('0: asks for help / accepts it'), true);
	assert.equal(
		isTrajectoryValueFormat('[?] Names and fragments of guild members (3–5). Archivist reveals details.'),
		false,
	);
});
