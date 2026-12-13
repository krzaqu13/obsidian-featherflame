import test from 'node:test';
import assert from 'node:assert/strict';

import {
	buildSectionId,
	fillMissingBeatSections,
	formatPodkolumnaEntry,
	mergeBeatSections,
	normalizeSubcolumnName,
	parseBeatSections,
	parsePodkolumnyList,
	removeBeatSection,
	renameBeatSectionHeading,
	toSubcolumnSlug,
	uniqueSubcolumnSlug,
	upsertBeatSectionContent,
} from '../src/services/beatSectionsLogic.ts';
import {
	applyBeatMigrationToContent,
	buildPlotGridMigrationPlan,
} from '../src/services/plotGridMigrationLogic.ts';
import { PlotGridReader, cellValue, hasUnassignedSectionEntries } from '../src/services/PlotGridReader.ts';
import { validatePlotGrid } from '../src/areas/writing/PlotGridValidator.ts';
import { collectOpenQuestions } from '../src/services/openQuestionsLogic.ts';

test('slugi podkolumn poprawnie zamieniają polskie znaki (w tym ł) i rozwiązują kolizje', () => {
	assert.equal(toSubcolumnSlug('Kłamstwo aktywne'), 'klamstwo-aktywne');
	assert.equal(toSubcolumnSlug('Łąka / Świat'), 'laka-swiat');
	assert.equal(uniqueSubcolumnSlug('Kłamstwo', ['klamstwo', 'duch']), 'klamstwo-2');
	assert.equal(normalizeSubcolumnName('  Kłamstwo   Aktywne '), normalizeSubcolumnName('klamstwo aktywne'));
});

test('parsePodkolumnyList obsługuje zapis slug | Nazwa, zachowuje pozycję ukrytych i obsługuje legacy', () => {
	const parsed = parsePodkolumnyList(
		['klamstwo | Kłamstwo', 'duch | Duch', 'Czyn i cel'],
		['duch'],
	);
	assert.deepEqual(parsed.subcolumns, [
		{ slug: 'klamstwo', label: 'Kłamstwo' },
		{ slug: 'duch', label: 'Duch' },
		{ slug: 'czyn-i-cel', label: 'Czyn i cel' },
	]);
	assert.deepEqual(parsed.hiddenSlugs, ['duch']);
	assert.equal(formatPodkolumnaEntry(parsed.subcolumns[0]!), 'klamstwo | Kłamstwo');
});

test('parseBeatSections czyta statusy (P)/(CZ)/(R)/(?), wielolinijkowe wpisy i tekst poza sekcjami', () => {
	const md = [
		'---',
		'Class: Beat',
		'Order: 1',
		'---',
		'',
		'Wolne notatki autora przed sekcjami.',
		'',
		'## Łuk Merharina',
		'',
		'### Dowolny nagłówek ignorowany przez parser',
		'<!-- firefly:section:arc_merharin_klamstwo:start -->',
		'- (P) Pierwszy wpis pewny.',
		'- (CZ) Wpis wielolinijkowy',
		'  druga linia wpisu.',
		'- (?) Do wymyślenia.',
		'- Bez prefiksu (powinno być ROBOCZE).',
		'- (później) Proza zaczynająca się od nawiasu.',
		'- [link](https://example.com) Wpis z linkiem.',
		'<!-- firefly:section:arc_merharin_klamstwo:end -->',
		'',
		'Notatka końcowa poza markerami.',
	].join('\n');

	const parsed = parseBeatSections(md);
	assert.equal(parsed.issues.length, 0);
	assert.deepEqual(parsed.sectionOrder, ['arc_merharin_klamstwo']);
	assert.deepEqual(parsed.sections['arc_merharin_klamstwo'], [
		{ text: 'Pierwszy wpis pewny.', status: 'pewne' },
		{ text: 'Wpis wielolinijkowy\ndruga linia wpisu.', status: 'czesciowo' },
		{ text: 'Do wymyślenia.', status: 'puste' },
		{ text: 'Bez prefiksu (powinno być ROBOCZE).', status: 'robocze' },
		{ text: '(później) Proza zaczynająca się od nawiasu.', status: 'robocze' },
		{ text: '[link](https://example.com) Wpis z linkiem.', status: 'robocze' },
	]);
});

test('parseBeatSections zgłasza uszkodzone markery, duplikaty oraz niepoznawalne prefiksy statusu', () => {
	const md = [
		'<!-- firefly:section:arc_merharin_klamstwo:start -->',
		'- [P] Stary prefiks w nawiasie kwadratowym',
		'- (X) Nieznany kod statusu',
		'<!-- firefly:section:arc_merharin_klamstwo:end -->',
		'<!-- firefly:section:arc_merharin_klamstwo:start -->',
		'- (R) Duplikat',
		'<!-- firefly:section:arc_merharin_klamstwo:end -->',
		'<!-- firefly:section:subplot_bractwo:start -->',
		'<!-- firefly:section:inne_id:end -->',
	].join('\n');

	const parsed = parseBeatSections(md);
	const kinds = parsed.issues.map(i => i.kind);
	assert.ok(kinds.includes('unknown-status-prefix'));
	assert.ok(kinds.includes('duplicate-section'));
	assert.ok(kinds.includes('unclosed-start'));
	assert.ok(kinds.includes('orphan-end'));
});

test('operacje na sekcjach (upsert, rename, merge, remove, fill) nie naruszają tekstu poza markerami', () => {
	const initial = [
		'---',
		'Class: Beat',
		'---',
		'Moja własna notatka przed.',
		'',
		'## Łuk Merharina',
		'',
		'### Kłamstwo',
		'<!-- firefly:section:arc_merharin_klamstwo:start -->',
		'- (P) Wpis A',
		'<!-- firefly:section:arc_merharin_klamstwo:end -->',
		'',
		'### Duch',
		'<!-- firefly:section:arc_merharin_duch:start -->',
		'- (R) Wpis B',
		'<!-- firefly:section:arc_merharin_duch:end -->',
		'',
		'Moja własna notatka po.',
	].join('\n');

	const renamed = renameBeatSectionHeading(initial, 'arc_merharin_klamstwo', 'Kłamstwo aktywne');
	assert.ok(renamed.includes('### Kłamstwo aktywne'));
	assert.ok(renamed.includes('Moja własna notatka przed.'));
	assert.ok(renamed.includes('Moja własna notatka po.'));

	const merged = mergeBeatSections(renamed, 'arc_merharin_duch', 'arc_merharin_klamstwo', {
		ownerLabel: 'Łuk Merharina',
		subLabel: 'Kłamstwo aktywne',
	});
	const parsedMerged = parseBeatSections(merged);
	assert.deepEqual(parsedMerged.sections['arc_merharin_klamstwo'], [
		{ text: 'Wpis A', status: 'pewne' },
		{ text: 'Wpis B', status: 'robocze' },
	]);
	assert.equal(parsedMerged.sections['arc_merharin_duch'], undefined);
	assert.ok(merged.includes('Moja własna notatka przed.'));
	assert.ok(merged.includes('Moja własna notatka po.'));

	const filled = fillMissingBeatSections(merged, [
		{ sectionId: 'arc_merharin_klamstwo', ownerLabel: 'Łuk Merharina', subLabel: 'Kłamstwo aktywne' },
		{ sectionId: 'subplot_bractwo', ownerLabel: 'Bractwo' },
	]);
	assert.ok(filled.includes('<!-- firefly:section:subplot_bractwo:start -->'));
	assert.ok(filled.includes('<!-- firefly:section:subplot_bractwo:end -->'));

	const removed = removeBeatSection(filled, 'subplot_bractwo');
	assert.ok(!removed.includes('subplot_bractwo'));
	assert.ok(removed.includes('Moja własna notatka po.'));

	const updated = upsertBeatSectionContent(
		removed,
		'arc_merharin_klamstwo',
		[{ text: 'Nowa treść', status: 'czesciowo' }],
		{ ownerLabel: 'Łuk Merharina', subLabel: 'Kłamstwo aktywne' },
	);
	assert.ok(updated.includes('- (CZ) Nowa treść'));
});

test('cellValue w nowym modelu dopasowuje wyłącznie po dokładnym slugu (bez rozmytego dopasowania B5)', async () => {
	const files = [
		{
			path: 'K/Arcy/Merharin.md',
			basename: 'Merharin',
			frontmatter: {
				Class: 'Arc',
				id: 'merharin',
				nazwa: 'Łuk Merharina',
				podkolumny: ['klamstwo | Kłamstwo', 'klamstwo-2 | Kłamstwo_2'],
			},
			content: '',
		},
		{
			path: 'K/Beaty/01 - Hook.md',
			basename: '01 - Hook',
			frontmatter: { Class: 'Beat', Order: 1, Act: 1 },
			content: [
				'---',
				'Class: Beat',
				'Order: 1',
				'Act: 1',
				'---',
				'<!-- firefly:section:arc_merharin_klamstwo:start -->',
				'- (P) Pierwsza',
				'<!-- firefly:section:arc_merharin_klamstwo:end -->',
				'<!-- firefly:section:arc_merharin_klamstwo-2:start -->',
				'- (R) Druga',
				'<!-- firefly:section:arc_merharin_klamstwo-2:end -->',
				'<!-- firefly:section:arc_merharin:start -->',
				'- (CZ) Wpis bez podkolumny',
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

	assert.deepEqual(cellValue(beat, arc!.id, 'klamstwo', 'arc'), ['Pierwsza']);
	assert.deepEqual(cellValue(beat, arc!.id, 'klamstwo-2', 'arc'), ['Druga']);
	assert.deepEqual(cellValue(beat, arc!.id, 'Kłamstwo', 'arc'), []);
	assert.equal(hasUnassignedSectionEntries(beats, arc!.id, 'arc'), true);
});

test('reader zachowuje równoległe wpisy frontmattera i treści beatu do migracji', async () => {
	const files = [
		{
			path: 'K/Arcy/Merharin.md',
			basename: 'Merharin',
			frontmatter: {
				Class: 'Arc',
				id: 'merharin',
				nazwa: 'Merharin',
				podkolumny: ['Kłamstwo'],
			},
			content: '',
		},
		{
			path: 'K/Beaty/01 - Hook.md',
			basename: '01 - Hook',
			frontmatter: {
				Class: 'Beat',
				Order: 1,
				arc_merharin: ['Legacy entry'],
				arc_merharin_stan: ['PEWNE'],
			},
			content: [
				'<!-- firefly:section:arc_merharin:start -->',
				'- (P) Body entry',
				'<!-- firefly:section:arc_merharin:end -->',
			].join('\n'),
		},
	];
	const fakeApp = {
		vault: {
			getMarkdownFiles: () => files,
			read: async (file: { content: string }) => file.content,
		},
		metadataCache: {
			getFileCache: (file: { frontmatter: Record<string, unknown> }) => ({ frontmatter: file.frontmatter }),
		},
	};
	const reader = new PlotGridReader(fakeApp as never, 'K');
	const beats = await reader.readBeats();
	const beat = beats[0]!;
	assert.deepEqual(cellValue(beat, 'merharin', null, 'arc'), ['Body entry', 'Legacy entry']);
	assert.deepEqual(beat.legacyCells?.arc_merharin, ['Legacy entry']);
	assert.equal(hasUnassignedSectionEntries(beats, 'merharin', 'arc'), true);
});

test('walidator zgłasza błędy sekcji (pkt 8) i stare klucze, a Przegląd zbiera wpisy (?)', () => {
	const arc = {
		filePath: 'K/Arcy/Merharin.md',
		id: 'merharin',
		nazwa: 'Merharin',
		kolor: '#c9a24a',
		columnOrder: 1,
		podkolumny: ['Kłamstwo'],
		subcolumns: [{ slug: 'klamstwo', label: 'Kłamstwo' }],
		stan: 'otwarte' as const,
		definitions: { Kłamstwo: 'Def' },
	};
	const beat = {
		filePath: 'K/Beaty/01.md',
		name: '01',
		act: 1,
		order: 1,
		stan: 'otwarte' as const,
		sekretZasiew: [],
		sekretCzesciowo: [],
		sekretPelne: [],
		sekretPodwazenie: [],
		cells: {
			[buildSectionId('arc', 'merharin', 'klamstwo')]: ['Wątek otwarty'],
		},
		entryStatuses: {
			[buildSectionId('arc', 'merharin', 'klamstwo')]: ['puste' as const],
		},
		bodySectionIds: ['arc_merharin_klamstwo', 'arc_merharin_usunieta'],
		sectionIssues: [
			{ kind: 'unclosed-start' as const, sectionId: 'subplot_x', line: 12, detail: 'Brak end' },
			{ kind: 'unknown-status-prefix' as const, sectionId: 'arc_merharin_klamstwo', line: 8, detail: 'Prefiks (X)' },
		],
		legacyCellKeys: ['arc_merharin_Stara'],
	};

	const validation = validatePlotGrid([beat], [arc], [], [], [], []);
	const titles = validation.issues.map(i => i.title);
	assert.ok(titles.some(t => t.includes('Uszkodzony marker sekcji')));
	assert.ok(titles.some(t => t.includes('Nierozpoznany prefiks statusu')));
	assert.ok(titles.some(t => t.includes('Nieznany identyfikator sekcji: arc_merharin_usunieta')));
	assert.ok(titles.some(t => t.includes('Stary format we frontmatterze')));

	const questions = collectOpenQuestions({
		arcs: [arc],
		beats: [beat],
		characters: [],
		secrets: [],
		decisions: [],
	});
	assert.ok(questions.some(q => q.kind === 'beat' && q.detail.includes('Wątek otwarty')));
});

test('buildPlotGridMigrationPlan jest idempotentny, usuwa osierocone *_stan i nie rusza nierozpoznanych kluczy', () => {
	const owners = [
		{
			filePath: 'K/Arcy/Merharin.md',
			kind: 'arc' as const,
			id: 'merharin',
			label: 'Łuk Merharina',
			rawPodkolumny: ['Kłamstwo'],
			rawHidden: [],
		},
	];
	const beatContent = '---\nClass: Beat\n---\nNotatka autora.\n';
	const beatFm: Record<string, unknown> = {
		Class: 'Beat',
		arc_merharin_Kłamstwo: ['Wpis 1', 'Wpis 2'],
		arc_merharin_Kłamstwo_stan: ['PEWNE', 'CZĘŚCIOWO'],
		arc_duch_stan: ['ROBOCZE'], // osierocony *_stan
		arc_nieistniejacy_test: ['Zostaw mnie'], // nierozpoznany
		WplywMapa: 'Zmapowany wpis',
	};
	const fieldMappings = [
		{ pole: 'WplywMapa', typ: 'cell' as const, cel: 'merharin', kolumna: 'arc' as const, podkolumna: 'Kłamstwo' },
		{ pole: 'FazaLokacja', typ: 'attribute' as const, cel: 'FazaLokacja' },
	];

	const plan = buildPlotGridMigrationPlan({
		owners,
		beats: [{ filePath: 'K/Beaty/01.md', name: '01', fm: beatFm, content: beatContent }],
		fieldMappings,
	});

	assert.equal(plan.summary.alreadyClean, false);
	assert.equal(plan.ownerUpdates.length, 1);
	assert.deepEqual(plan.ownerUpdates[0]!.podkolumnyStrings, ['klamstwo | Kłamstwo']);
	assert.equal(plan.summary.affectedBeats, 1);
	assert.equal(plan.summary.totalEntries, 3);
	assert.equal(plan.summary.orphanedStatusKeys, 1);
	assert.deepEqual(plan.unrecognizedKeys.map(k => k.key), ['arc_nieistniejacy_test']);
	assert.deepEqual(plan.mappedCellPolesToDrop, ['WplywMapa']);

	const migratedContent = applyBeatMigrationToContent(beatContent, plan.beatPlans[0]!);
	assert.ok(migratedContent.includes('Notatka autora.'));
	assert.ok(migratedContent.includes('<!-- firefly:section:arc_merharin_klamstwo:start -->'));
	assert.ok(migratedContent.includes('- (P) Wpis 1'));
	assert.ok(migratedContent.includes('- (CZ) Wpis 2'));
	assert.ok(migratedContent.includes('- (R) Zmapowany wpis'));

	// Symulujemy wyczyszczone FM po migracji — drugie uruchomienie nic nie zmienia (idempotentność)
	const cleanFm: Record<string, unknown> = {
		Class: 'Beat',
		arc_nieistniejacy_test: ['Zostaw mnie'],
	};
	const secondPlan = buildPlotGridMigrationPlan({
		owners: [{
			...owners[0]!,
			rawPodkolumny: plan.ownerUpdates[0]!.podkolumnyStrings,
		}],
		beats: [{ filePath: 'K/Beaty/01.md', name: '01', fm: cleanFm, content: migratedContent }],
		fieldMappings: fieldMappings.filter(m => m.typ === 'attribute'),
	});
	assert.equal(secondPlan.summary.alreadyClean, true);
	assert.equal(secondPlan.beatPlans.length, 0);
	assert.equal(secondPlan.ownerUpdates.length, 0);
});

test('migracja rozróżnia definicje łuku od jawnych podkolumn i proponuje bezpieczny wybór', () => {
	const plan = buildPlotGridMigrationPlan({
		owners: [
			{
				filePath: 'K/Arcy/Merharin.md',
				kind: 'arc',
				id: 'merharin',
				label: 'Łuk Merharina',
				rawPodkolumny: [],
				rawHidden: [],
				hasExplicitSubcolumns: false,
				aspectNames: ['Wzrost', 'Izolacja'],
			},
			{
				filePath: 'K/Arcy/Vaelthar.md',
				kind: 'arc',
				id: 'vaelthar',
				label: 'Łuk Vaelthara',
				rawPodkolumny: [],
				rawHidden: [],
				hasExplicitSubcolumns: true,
				aspectNames: ['Cena'],
			},
		],
		beats: [{
			filePath: 'K/Beaty/01.md',
			name: 'Hook',
			fm: {},
			content: [
				'<!-- firefly:section:arc_merharin_wzrost:start -->',
				'- (P) Zmienia się.',
				'<!-- firefly:section:arc_merharin_wzrost:end -->',
			].join('\n'),
		}],
		fieldMappings: [],
	});

	assert.equal(plan.legacyArcAspects.length, 1);
	assert.deepEqual(plan.legacyArcAspects[0]?.definitionNames, ['Wzrost', 'Izolacja']);
	assert.equal(plan.legacyArcAspects[0]?.hasEntries, true);
	assert.equal(plan.legacyArcAspects[0]?.defaultAction, 'keep');
	assert.equal(plan.summary.alreadyClean, false);
});

test('migracja proponuje pozostawienie definicji jako aspektów, gdy beaty nie mają wpisów', () => {
	const plan = buildPlotGridMigrationPlan({
		owners: [{
			filePath: 'K/Arcy/Merharin.md',
			kind: 'arc',
			id: 'merharin',
			label: 'Łuk Merharina',
			rawPodkolumny: [],
			rawHidden: [],
			hasExplicitSubcolumns: false,
			aspectNames: ['Rana', 'Izolacja'],
		}],
		beats: [{
			filePath: 'K/Beaty/01.md',
			name: 'Hook',
			fm: {},
			content: '',
		}],
		fieldMappings: [],
	});

	assert.equal(plan.legacyArcAspects[0]?.hasEntries, false);
	assert.equal(plan.legacyArcAspects[0]?.defaultAction, 'aspects');
});

test('migracja rozpoznaje wpisy frontmattera nawet przy różnej wielkości liter i polskich znakach', () => {
	const plan = buildPlotGridMigrationPlan({
		owners: [{
			filePath: 'K/Arcy/Merharin.md',
			kind: 'arc',
			id: 'merharin',
			label: 'Łuk Merharina',
			rawPodkolumny: [],
			rawHidden: [],
			hasExplicitSubcolumns: false,
			aspectNames: ['Wzrost'],
		}],
		beats: [{
			filePath: 'K/Beaty/01.md',
			name: 'Hook',
			fm: { 'ARC_merharin_Wzrost': ['Wpis'] },
			content: '',
		}],
		fieldMappings: [],
	});

	assert.equal(plan.legacyArcAspects[0]?.hasEntries, true);
	assert.equal(plan.legacyArcAspects[0]?.defaultAction, 'keep');
});
