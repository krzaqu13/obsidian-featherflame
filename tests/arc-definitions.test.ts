import test from 'node:test';
import assert from 'node:assert/strict';

import { PlotGridReader } from '../src/services/PlotGridReader.ts';
import {
	buildArcMirrorRows,
	collectArcAspectNames,
	removeRecordKey,
	renameRecordKey,
	resolveArcFoundationValue,
} from '../src/services/arcDefinitionLogic.ts';
import { validatePlotGrid } from '../src/areas/plotgrid/PlotGridValidator.ts';
import type { Arc } from '../src/models/Arc.ts';

interface FakeFile {
	path: string;
	basename: string;
	frontmatter: Record<string, unknown>;
	content?: string;
}

function fakeApp(files: FakeFile[]): any {
	return {
		vault: {
			getMarkdownFiles: () => files,
			read: async (file: FakeFile) => file.content ?? '',
		},
		metadataCache: {
			getFileCache: (file: FakeFile) => ({ frontmatter: file.frontmatter }),
		},
	};
}

test('reader keeps notes and definition_status even without entries in definitions:', async () => {
	const files: FakeFile[] = [{
		path: 'K/Arcs/Merharin Arc.md',
		basename: 'Merharin Arc',
		frontmatter: {
			Class: 'Arc',
			id: 'merharin',
			name: 'Merharin Arc',
			subcolumns: ['Ghost', 'Vaelthar Knowledge of Circle', 'Boundary'],
			ghost: 'Parents die during barrier failure.',
			definitions: {
				Boundary: 'Never sacrifices people.',
			},
			definition_status: {
				Ghost: 'approved',
				'Vaelthar Knowledge of Circle': 'approved',
				Boundary: 'partial',
			},
			notes: {
				'Vaelthar Knowledge of Circle': '[?] What exactly he knows and does not.',
			},
		},
		content: '# Merharin Arc\n',
	}];

	const reader = new PlotGridReader(fakeApp(files), 'K');
	const [arc] = await reader.readArcs();

	assert.equal(arc?.definitionMeta?.['Vaelthar Knowledge of Circle']?.status, 'approved');
	assert.equal(
		arc?.definitionMeta?.['Vaelthar Knowledge of Circle']?.notes,
		'[?] What exactly he knows and does not.',
	);
	assert.equal(arc?.definitionMeta?.['Ghost']?.status, 'approved');
});

test('explicit empty subcolumns list leaves arc definitions as aspects only', async () => {
	const files: FakeFile[] = [{
		path: 'K/Arcs/Arc.md',
		basename: 'Arc',
		frontmatter: {
			Class: 'Arc',
			id: 'merharin',
			subcolumns: [],
			definitions: {
				Ghost: 'Loss of a loved one.',
				Isolation: 'Pulls away from others.',
			},
		},
	}];
	const [arc] = await new PlotGridReader(fakeApp(files), 'K').readArcs();

	assert.deepEqual(arc?.subcolumnNames, []);
	assert.deepEqual(Object.keys(arc?.definitions ?? {}), ['Ghost', 'Isolation']);
});

test('explicit subcolumns list does not auto-expand with remaining aspects', async () => {
	const definitions = Object.fromEntries(
		Array.from({ length: 19 }, (_, index) => [`Aspect ${index + 1}`, `Description ${index + 1}`]),
	);
	const files: FakeFile[] = [{
		path: 'K/Arcs/Arc.md',
		basename: 'Arc',
		frontmatter: {
			Class: 'Arc',
			id: 'merharin',
			subcolumns: ['impact | Impact on arc'],
			definitions,
		},
	}];
	const [arc] = await new PlotGridReader(fakeApp(files), 'K').readArcs();

	assert.deepEqual(arc?.subcolumnNames, ['Impact on arc']);
	assert.equal(Object.keys(arc?.definitions ?? {}).length, 19);
});

test('resolveArcFoundationValue matches English subcolumn names to foundations', () => {
	const arc: Arc = {
		filePath: 'K/Arcs/Arc.md',
		id: 'merharin',
		name: 'Merharin Arc',
		color: '#c9a24a',
		columnOrder: 1,
		subcolumnNames: ['Ghost', 'Lie', 'Truth', 'Want', 'Need'],
		status: 'approved',
		definitions: {},
		ghost: 'Ghost of the past',
		lie: 'Character lie',
		truth: 'Character truth',
		want: 'Attitude goal',
		need: 'Internal need',
	};

	assert.deepEqual(resolveArcFoundationValue(arc, 'Ghost'), { key: 'ghost', value: 'Ghost of the past' });
	assert.deepEqual(resolveArcFoundationValue(arc, 'Lie'), { key: 'lie', value: 'Character lie' });
	assert.deepEqual(resolveArcFoundationValue(arc, 'Truth'), { key: 'truth', value: 'Character truth' });
	assert.deepEqual(resolveArcFoundationValue(arc, 'Want'), { key: 'want', value: 'Attitude goal' });
	assert.deepEqual(resolveArcFoundationValue(arc, 'Need'), { key: 'need', value: 'Internal need' });
	assert.equal(resolveArcFoundationValue(arc, 'Isolation'), null);
});

test('buildArcMirrorRows compares two arcs, foundations, mirror notes, and [?] questions', () => {
	const arcA: Arc = {
		filePath: 'K/Arcs/Merharin.md',
		id: 'merharin',
		name: 'Merharin Arc',
		color: '#c9a24a',
		columnOrder: 1,
		subcolumnNames: ['Ghost', 'Isolation'],
		status: 'approved',
		ghost: 'Loss of the Old Hunter',
		definitions: { Isolation: 'Inverted' },
		definitionStatus: { Ghost: 'approved', Isolation: 'partial' },
		mirror: { Ghost: 'Both lose loved ones.' },
		notes: { Isolation: '[?] Where does initial isolation come from?' },
	};
	const arcB: Arc = {
		filePath: 'K/Arcs/Vaelthar.md',
		id: 'vaelthar',
		name: 'Vaelthar Arc',
		color: '#c9a24a',
		columnOrder: 2,
		subcolumnNames: ['Ghost', 'Layers'],
		status: 'approved',
		ghost: 'Death of beloved',
		definitions: { Layers: 'Helper -> victim' },
		definitionStatus: { Ghost: 'approved', Layers: 'proposed' },
	};

	const rows = buildArcMirrorRows(arcA, arcB);
	assert.deepEqual(rows.map(r => r.aspect), ['Ghost', 'Isolation', 'Layers']);
	assert.equal(rows[0]?.arcAText, 'Loss of the Old Hunter');
	assert.equal(rows[0]?.arcASource, 'ghost');
	assert.equal(rows[0]?.arcBText, 'Death of beloved');
	assert.equal(rows[0]?.mirror, 'Both lose loved ones.');
	assert.equal(rows[0]?.hasOpenQuestion, false);
	assert.equal(rows[1]?.hasOpenQuestion, true);
});

test('collectArcAspectNames collects definitions that are not subcolumns', () => {
	const arc: Arc = {
		filePath: 'K/Arcs/Arc.md',
		id: 'merharin',
		name: 'Arc',
		color: '#c9a24a',
		columnOrder: 1,
		subcolumnNames: ['Ghost'],
		hiddenSubcolumns: ['Hidden'],
		status: 'approved',
		definitions: { Custom: 'Custom description' },
		notes: { Note: '[?] Question' },
	};

	assert.deepEqual(collectArcAspectNames(arc), ['Ghost', 'Hidden', 'Custom', 'Note']);
});

test('renameRecordKey and removeRecordKey update YAML maps cleanly', () => {
	const renamed = renameRecordKey({ Old: 'Text', Other: 'B' }, 'Old', 'New');
	assert.deepEqual(renamed, { Other: 'B', New: 'Text' });

	const removed = removeRecordKey({ Only: 'Text' }, 'Only');
	assert.equal(removed, undefined);
});

test('V13 validator recognizes foundation fields as valid subcolumn definitions', () => {
	const arc: Arc = {
		filePath: 'K/Arcs/Arc.md',
		id: 'merharin',
		name: 'Merharin Arc',
		color: '#c9a24a',
		columnOrder: 1,
		subcolumnNames: ['Ghost', 'EmptyColumn'],
		status: 'approved',
		ghost: 'Ghost story',
		definitions: {},
	};

	const result = validatePlotGrid([], [arc], [], [], [], []);
	const missing = result.issues.filter(i => i.title.startsWith('Missing definition'));
	assert.equal(missing.length, 1);
	assert.match(missing[0]!.detail, /EmptyColumn/);
	assert.doesNotMatch(missing[0]!.detail, /Ghost/);
});
