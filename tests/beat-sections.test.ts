import test from 'node:test';
import assert from 'node:assert/strict';

import {
	buildSectionId,
	fillMissingBeatSections,
	formatSubcolumnEntry,
	mergeBeatSections,
	normalizeSubcolumnName,
	parseBeatSections,
	parseSubcolumnList,
	removeBeatSection,
	renameBeatSectionHeading,
	toSubcolumnSlug,
	uniqueSubcolumnSlug,
	upsertBeatSectionContent,
} from '../src/services/beatSectionsLogic.ts';
import { PlotGridReader, cellValue, hasUnassignedSectionEntries } from '../src/services/PlotGridReader.ts';
import { validatePlotGrid } from '../src/areas/plotgrid/PlotGridValidator.ts';
import { collectOpenQuestions } from '../src/services/openQuestionsLogic.ts';

test('subcolumn slugs transliterate Polish characters (including ł) and resolve collisions', () => {
	assert.equal(toSubcolumnSlug('Kłamstwo aktywne'), 'klamstwo-aktywne');
	assert.equal(toSubcolumnSlug('Łąka / Świat'), 'laka-swiat');
	assert.equal(uniqueSubcolumnSlug('Kłamstwo', ['klamstwo', 'duch']), 'klamstwo-2');
	assert.equal(normalizeSubcolumnName('  Lie   Active '), normalizeSubcolumnName('lie active'));
});

test('parseSubcolumnList supports slug | Label format, preserves hidden order, and handles plain strings', () => {
	const parsed = parseSubcolumnList(
		['lie | Lie', 'ghost | Ghost', 'Deed and Goal'],
		['ghost'],
	);
	assert.deepEqual(parsed.subcolumns, [
		{ slug: 'lie', label: 'Lie' },
		{ slug: 'ghost', label: 'Ghost' },
		{ slug: 'deed-and-goal', label: 'Deed and Goal' },
	]);
	assert.deepEqual(parsed.hiddenSlugs, ['ghost']);
	assert.equal(formatSubcolumnEntry(parsed.subcolumns[0]!), 'lie | Lie');
});

test('parseBeatSections reads (A)/(PT)/(PR)/(?) prefixes, multiline entries, and prose outside markers', () => {
	const md = [
		'---',
		'Class: Beat',
		'Order: 1',
		'---',
		'',
		'Free author notes before sections.',
		'',
		'## Merharin Arc',
		'',
		'### Any heading ignored by parser',
		'<!-- firefly:section:arc_merharin_lie:start -->',
		'- (A) First approved entry.',
		'- (PT) Multiline entry',
		'  second line of entry.',
		'- (?) To be decided.',
		'- Without prefix (defaults to PROPOSED).',
		'- (later) Prose starting with parentheses.',
		'- [link](https://example.com) Entry with markdown link.',
		'<!-- firefly:section:arc_merharin_lie:end -->',
		'',
		'Closing note outside markers.',
	].join('\n');

	const parsed = parseBeatSections(md);
	assert.equal(parsed.issues.length, 0);
	assert.deepEqual(parsed.sectionOrder, ['arc_merharin_lie']);
	assert.deepEqual(parsed.sections['arc_merharin_lie'], [
		{ text: 'First approved entry.', status: 'approved' },
		{ text: 'Multiline entry\nsecond line of entry.', status: 'partial' },
		{ text: 'To be decided.', status: 'open' },
		{ text: 'Without prefix (defaults to PROPOSED).', status: 'proposed' },
		{ text: '(later) Prose starting with parentheses.', status: 'proposed' },
		{ text: '[link](https://example.com) Entry with markdown link.', status: 'proposed' },
	]);
});

test('parseBeatSections reports broken markers, duplicates, and unknown status prefixes', () => {
	const md = [
		'<!-- firefly:section:arc_merharin_lie:start -->',
		'- [A] Bracket prefix instead of parens',
		'- (X) Unknown status code',
		'<!-- firefly:section:arc_merharin_lie:end -->',
		'<!-- firefly:section:arc_merharin_lie:start -->',
		'- (PR) Duplicate',
		'<!-- firefly:section:arc_merharin_lie:end -->',
		'<!-- firefly:section:subplot_brotherhood:start -->',
		'<!-- firefly:section:other_id:end -->',
	].join('\n');

	const parsed = parseBeatSections(md);
	const kinds = parsed.issues.map(i => i.kind);
	assert.ok(kinds.includes('unknown-status-prefix'));
	assert.ok(kinds.includes('duplicate-section'));
	assert.ok(kinds.includes('unclosed-start'));
	assert.ok(kinds.includes('orphan-end'));
});

test('section operations (upsert, rename, merge, remove, fill) preserve prose outside markers', () => {
	const initial = [
		'---',
		'Class: Beat',
		'---',
		'My note before.',
		'',
		'## Merharin Arc',
		'',
		'### Lie',
		'<!-- firefly:section:arc_merharin_lie:start -->',
		'- (A) Entry A',
		'<!-- firefly:section:arc_merharin_lie:end -->',
		'',
		'### Ghost',
		'<!-- firefly:section:arc_merharin_ghost:start -->',
		'- (PR) Entry B',
		'<!-- firefly:section:arc_merharin_ghost:end -->',
		'',
		'My note after.',
	].join('\n');

	const renamed = renameBeatSectionHeading(initial, 'arc_merharin_lie', 'Active Lie');
	assert.ok(renamed.includes('### Active Lie'));
	assert.ok(renamed.includes('My note before.'));
	assert.ok(renamed.includes('My note after.'));

	const merged = mergeBeatSections(renamed, 'arc_merharin_ghost', 'arc_merharin_lie', {
		ownerLabel: 'Merharin Arc',
		subLabel: 'Active Lie',
	});
	const parsedMerged = parseBeatSections(merged);
	assert.deepEqual(parsedMerged.sections['arc_merharin_lie'], [
		{ text: 'Entry A', status: 'approved' },
		{ text: 'Entry B', status: 'proposed' },
	]);
	assert.equal(parsedMerged.sections['arc_merharin_ghost'], undefined);
	assert.ok(merged.includes('My note before.'));
	assert.ok(merged.includes('My note after.'));

	const filled = fillMissingBeatSections(merged, [
		{ sectionId: 'arc_merharin_lie', ownerLabel: 'Merharin Arc', subLabel: 'Active Lie' },
		{ sectionId: 'subplot_brotherhood', ownerLabel: 'Brotherhood' },
	]);
	assert.ok(filled.includes('<!-- firefly:section:subplot_brotherhood:start -->'));
	assert.ok(filled.includes('<!-- firefly:section:subplot_brotherhood:end -->'));

	const removed = removeBeatSection(filled, 'subplot_brotherhood');
	assert.ok(!removed.includes('subplot_brotherhood'));
	assert.ok(removed.includes('My note after.'));

	const updated = upsertBeatSectionContent(
		removed,
		'arc_merharin_lie',
		[{ text: 'Updated text', status: 'partial' }],
		{ ownerLabel: 'Merharin Arc', subLabel: 'Active Lie' },
	);
	assert.ok(updated.includes('- (PT) Updated text'));
});

test('cellValue matches strictly by exact slug (no fuzzy matching)', async () => {
	const files = [
		{
			path: 'K/Arcs/Merharin.md',
			basename: 'Merharin',
			frontmatter: {
				Class: 'Arc',
				id: 'merharin',
				name: 'Merharin Arc',
				subcolumns: ['lie | Lie', 'lie-2 | Lie_2'],
			},
			content: '',
		},
		{
			path: 'K/Beats/01 - Hook.md',
			basename: '01 - Hook',
			frontmatter: { Class: 'Beat', Order: 1, Act: 1 },
			content: [
				'---',
				'Class: Beat',
				'Order: 1',
				'Act: 1',
				'---',
				'<!-- firefly:section:arc_merharin_lie:start -->',
				'- (A) First',
				'<!-- firefly:section:arc_merharin_lie:end -->',
				'<!-- firefly:section:arc_merharin_lie-2:start -->',
				'- (PR) Second',
				'<!-- firefly:section:arc_merharin_lie-2:end -->',
				'<!-- firefly:section:arc_merharin:start -->',
				'- (PT) Unassigned entry',
				'<!-- firefly:section:arc_merharin:end -->',
			].join('\n'),
		},
	];
	const fakeApp = {
		vault: {
			getMarkdownFiles: () => files,
			read: async (f: { content: string }) => f.content,
		},
		metadataCache: {
			getFileCache: (f: { frontmatter: Record<string, unknown> }) => ({ frontmatter: f.frontmatter }),
		},
	};
	const reader = new PlotGridReader(fakeApp as never, 'K');
	const [arc] = await reader.readArcs();
	const beats = await reader.readBeats();
	const beat = beats[0]!;

	assert.deepEqual(cellValue(beat, arc!.id, 'lie', 'arc'), ['First']);
	assert.deepEqual(cellValue(beat, arc!.id, 'lie-2', 'arc'), ['Second']);
	assert.deepEqual(cellValue(beat, arc!.id, 'Lie', 'arc'), []);
	assert.equal(hasUnassignedSectionEntries(beats, arc!.id, 'arc'), true);
});

test('validator reports section errors and Overview collects (?) entries', () => {
	const arc = {
		filePath: 'K/Arcs/Merharin.md',
		id: 'merharin',
		name: 'Merharin',
		color: '#c9a24a',
		columnOrder: 1,
		subcolumnNames: ['Lie'],
		subcolumns: [{ slug: 'lie', label: 'Lie' }],
		status: 'open' as const,
		definitions: { Lie: 'Def' },
	};
	const beat = {
		filePath: 'K/Beats/01.md',
		name: '01',
		act: 1,
		order: 1,
		status: 'open' as const,
		secretSeed: [],
		secretPartial: [],
		secretReveal: [],
		secretUndermine: [],
		cells: {
			[buildSectionId('arc', 'merharin', 'lie')]: ['Open thread'],
		},
		entryStatuses: {
			[buildSectionId('arc', 'merharin', 'lie')]: ['open' as const],
		},
		bodySectionIds: ['arc_merharin_lie', 'arc_merharin_deleted'],
		sectionIssues: [
			{ kind: 'unclosed-start' as const, sectionId: 'subplot_x', line: 12, detail: 'Missing end' },
			{ kind: 'unknown-status-prefix' as const, sectionId: 'arc_merharin_lie', line: 8, detail: 'Prefix (X)' },
		],
	};

	const validation = validatePlotGrid([beat], [arc], [], [], [], []);
	const titles = validation.issues.map(i => i.title);
	assert.ok(titles.some(t => t.includes('Broken section marker')));
	assert.ok(titles.some(t => t.includes('Unknown status prefix')));
	assert.ok(titles.some(t => t.includes('Unknown section identifier: arc_merharin_deleted')));

	const questions = collectOpenQuestions({
		arcs: [arc],
		beats: [beat],
		characters: [],
		secrets: [],
		decisions: [],
	});
	assert.ok(questions.some(q => q.kind === 'beat' && q.detail.includes('Open thread')));
});
