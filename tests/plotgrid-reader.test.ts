import test from 'node:test';
import assert from 'node:assert/strict';

import { PlotGridReader, defaultSubcolumnSlugFor } from '../src/services/PlotGridReader.ts';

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

test('reader applies beat field mappings to cells and secret events', async () => {
	const files: FakeFile[] = [{
		path: 'K/Beats/01 - Hook.md',
		basename: '01 - Hook',
		frontmatter: {
			Class: 'Beat',
			id: 'beat-hook-stable',
			title: 'Hook',
			Order: 1,
			Act: 1,
			ArcImpact: 'First paragraph\nSecond paragraph',
			Clue: '[[Secrets/S4 - Reveal 1|S4]]',
		},
	}];
	const reader = new PlotGridReader(fakeApp(files), 'K', {
		fieldMappings: [
			{ source: 'ArcImpact', type: 'cell', target: 'merharin', columnType: 'arc', subcolumn: 'Lie' },
			{ source: 'Clue', type: 'secret', target: 'S4', event: 'reveal' },
		],
	});

	const [beat] = await reader.readBeats();
	assert.equal(beat?.id, 'beat-hook-stable');
	assert.equal(beat?.extraFields?.id, undefined);
	assert.deepEqual(beat?.cells['arc_merharin_Lie'], ['First paragraph', 'Second paragraph']);
	assert.deepEqual(beat?.secretReveal, ['S4']);
});

test('reader chooses single subcolumn by default and honors explicit default', async () => {
	const files: FakeFile[] = [
		{
			path: 'K/Arcs/Single.md',
			basename: 'Single',
			frontmatter: {
				Class: 'Arc',
				name: 'Single',
				id: 'single',
				subcolumns: ['goal | Goal'],
			},
		},
		{
			path: 'K/Arcs/Multiple.md',
			basename: 'Multiple',
			frontmatter: {
				Class: 'Arc',
				name: 'Multiple',
				id: 'multiple',
				subcolumns: ['a | A', 'b | B'],
				default_subcolumn: 'b',
			},
		},
	];
	const arcs = await new PlotGridReader(fakeApp(files), 'K').readArcs();

	assert.equal(arcs[0]?.defaultSubcolumnSlug, 'goal');
	assert.equal(arcs[1]?.defaultSubcolumnSlug, 'b');
	assert.equal(defaultSubcolumnSlugFor(arcs[0]!), 'goal');
});

test('reader handles case variants in frontmatter keys', async () => {
	const files: FakeFile[] = [
		{
			path: 'K/Arcs/Merharin.md',
			basename: 'Merharin',
			frontmatter: {
				Class: 'Arc',
				Name: 'Merharin Arc',
				Color: '#123456',
				Status: 'approved',
				ColumnOrder: 2,
				subcolumns: [],
			},
		},
		{
			path: 'K/Beats/01.md',
			basename: '01',
			frontmatter: { Class: 'Beat', Name: 'The Hook', Order: 1 },
		},
	];
	const reader = new PlotGridReader(fakeApp(files), 'K');
	const [arc] = await reader.readArcs();
	const [beat] = await reader.readBeats();

	assert.equal(arc?.name, 'Merharin Arc');
	assert.equal(arc?.color, '#123456');
	assert.equal(arc?.status, 'approved');
	assert.equal(arc?.columnOrder, 2);
	assert.equal(beat?.name, 'The Hook');
	assert.equal(beat?.id, '01');
});

test('reader honors field_map_<Field> from book config', async () => {
	const files: FakeFile[] = [{
		path: 'K/Beats/01.md',
		basename: '01',
		frontmatter: { Class: 'Beat', Order: 1, CustomTension: 7 },
	}];
	const reader = new PlotGridReader(fakeApp(files), 'K', {
		systemFieldMap: { StoryTension: 'CustomTension' },
	});

	assert.equal((await reader.readBeats())[0]?.tension, 7);
});

test('reader reads definitions from YAML map along with status, mirror, and notes', async () => {
	const files: FakeFile[] = [{
		path: 'K/Arcs/Arc.md',
		basename: 'Arc',
		frontmatter: {
			Class: 'Arc',
			id: 'merharin',
			name: 'Merharin Arc',
			subcolumns: ['Ghost', 'Lie'],
			definitions: {
				Ghost: 'Parents die during barrier failure.',
				Lie: 'My fault others die.',
			},
			definition_status: { Ghost: 'approved', Lie: 'proposed' },
			mirror: { Lie: 'Same root on both sides.' },
			notes: { Lie: '[?] Confirm wording.' },
		},
		content: '# Merharin Arc\n',
	}];
	const reader = new PlotGridReader(fakeApp(files), 'K');
	const [arc] = await reader.readArcs();

	assert.equal(arc?.definitions['Lie'], 'My fault others die.');
	assert.equal(arc?.definitionMeta?.['Ghost']?.status, 'approved');
	assert.equal(arc?.definitionMeta?.['Lie']?.notes, '[?] Confirm wording.');
	assert.equal(arc?.mirror?.['Lie'], 'Same root on both sides.');
});

test('reader prioritizes folders from book config', async () => {
	const files: FakeFile[] = [
		{
			path: 'K/CustomBeats/01.md',
			basename: '01',
			frontmatter: { Class: 'Beat', Order: 1 },
		},
		{
			path: 'K/Beats/02.md',
			basename: '02',
			frontmatter: { Class: 'Beat', Order: 2 },
		},
	];
	const reader = new PlotGridReader(fakeApp(files), 'K', {
		folders: { beats: ['CustomBeats'] },
	});

	assert.deepEqual((await reader.readBeats()).map(beat => beat.name), ['01']);
});

test('reader maps row attributes, block mode, and collects extraFields', async () => {
	const files: FakeFile[] = [{
		path: 'K/Beats/04 - Hook.md',
		basename: '04 - Hook',
		frontmatter: {
			Class: 'Beat',
			title: '0.01 The Hook',
			Order: 4,
			Act: 1,
			PhaseLocation: 'Beyond barriers',
			ApprovedEvents: 'First paragraph\nSecond paragraph',
			ToDecide: '[?] Who is the delegate?',
		},
	}];
	const reader = new PlotGridReader(fakeApp(files), 'K', {
		fieldMappings: [
			{ source: 'PhaseLocation', type: 'attribute', target: 'PhaseLocation', label: 'Phase / location', showInTable: true },
			{ source: 'ApprovedEvents', type: 'cell', target: 'mechanic_events', textMode: 'block' },
		],
	});

	const [beat] = await reader.readBeats();
	assert.equal(beat?.mappedAttributes?.['PhaseLocation']?.label, 'Phase / location');
	assert.equal(beat?.mappedAttributes?.['PhaseLocation']?.value, 'Beyond barriers');
	assert.deepEqual(beat?.cells['mechanic_events'], ['First paragraph\nSecond paragraph']);
	assert.equal(beat?.extraFields?.['ToDecide'], '[?] Who is the delegate?');
});

test('reader loads extended secret fields and title fallback', () => {
	const files: FakeFile[] = [
		{
			path: 'K/Secrets/S1 - Rule.md',
			basename: 'S1 - Rule',
			frontmatter: {
				Class: 'Secret',
				stage: 'Rule',
				truth: 'The reader learns about the organization gradually.',
				how: 'Pattern: Daredevil.',
				source_confidence: 'approved',
			},
		},
		{
			path: 'K/Secrets/S4 - Reveal 1.md',
			basename: 'S4 - Reveal 1',
			frontmatter: {
				Class: 'Secret',
				stage: '1',
				reader_question: 'What does the organization want?',
				beats: 'Hook, Call',
				dimension_notes: 'Dimension: goal',
				source_confidence: 'partial',
			},
		},
	];

	const secrets = new PlotGridReader(fakeApp(files), 'K').readSecrets();
	assert.equal(secrets[0]?.title, 'Rule');
	assert.equal(secrets[0]?.how, 'Pattern: Daredevil.');
	assert.equal(secrets[0]?.sourceConfidence, 'approved');

	assert.equal(secrets[1]?.title, 'What does the organization want?');
	assert.equal(secrets[1]?.beatRef, 'Hook, Call');
	assert.equal(secrets[1]?.dimensionNotes, 'Dimension: goal');
	assert.equal(secrets[1]?.sourceConfidence, 'partial');
});

test('reader loads Class: Character with dynamic arc_role_* fields', () => {
	const files: FakeFile[] = [{
		path: 'K/Characters/Vaelthar.md',
		basename: 'Vaelthar',
		frontmatter: {
			Class: 'Character',
			name: 'Vaelthar (leader of the Masked)',
			arc_role_merharin: 'Masked antagonist.',
			arc_role_vaelthar: 'Merharin mirror.',
			approved_facts: 'Manipulated by Shadow.',
			source_confidence: 'partial',
			open_questions: '[?] Alias in first half.',
		},
	}];

	const [ch] = new PlotGridReader(fakeApp(files), 'K').readCharacters();
	assert.equal(ch?.name, 'Vaelthar (leader of the Masked)');
	assert.equal(ch?.arcRoles['arc_role_merharin'], 'Masked antagonist.');
	assert.equal(ch?.arcRoles['arc_role_vaelthar'], 'Merharin mirror.');
	assert.equal(ch?.sourceConfidence, 'partial');
	assert.equal(ch?.openQuestions, '[?] Alias in first half.');
});

test('reader loads supersedes array in Decision files without truncation', () => {
	const files: FakeFile[] = [{
		path: 'K/Decisions/42.md',
		basename: '42',
		frontmatter: {
			Class: 'Decision',
			id: '42',
			question: 'Hook Event',
			status: 'resolved',
			date: '06-12-2026',
			supersedes: ['34', '35'],
		},
	}];

	const [dec] = new PlotGridReader(fakeApp(files), 'K').readDecisions();
	assert.deepEqual(dec?.supersedes, ['34', '35']);
	assert.equal(dec?.date, '06-12-2026');
});
