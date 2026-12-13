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
import { validatePlotGrid } from '../src/areas/writing/PlotGridValidator.ts';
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

test('reader zachowuje uwagi i aspekty_stan także bez wpisu w definicje:', async () => {
	const files: FakeFile[] = [{
		path: 'K/Arcy/Luk Merharina.md',
		basename: 'Luk Merharina',
		frontmatter: {
			Class: 'Arc',
			id: 'merharin',
			nazwa: 'Łuk Merharina',
			podkolumny: ['Rana', 'Wiedza Vaelthara o kręgu', 'Granica'],
			ghost: 'Rodzice giną przy awarii bariery.',
			definicje: {
				Granica: 'Nie poświęca ludzi.',
			},
			aspekty_stan: {
				Rana: 'PEWNE',
				'Wiedza Vaelthara o kręgu': 'PEWNE',
				Granica: 'CZĘŚCIOWO',
			},
			uwagi: {
				'Wiedza Vaelthara o kręgu': '[?] Co dokładnie zna i czego nie.',
			},
		},
		content: '# Łuk Merharina\n',
	}];

	const reader = new PlotGridReader(fakeApp(files), 'K');
	const [arc] = await reader.readArcs();

	assert.equal(arc?.definitionMeta?.['Wiedza Vaelthara o kręgu']?.stan, 'PEWNE');
	assert.equal(
		arc?.definitionMeta?.['Wiedza Vaelthara o kręgu']?.uwagi,
		'[?] Co dokładnie zna i czego nie.',
	);
	assert.equal(arc?.definitionMeta?.['Rana']?.stan, 'PEWNE');
});

test('jawna pusta lista podkolumn pozostawia definicje łuku wyłącznie aspektami', async () => {
	const files: FakeFile[] = [{
		path: 'K/Arcy/Luk.md',
		basename: 'Luk',
		frontmatter: {
			Class: 'Arc',
			id: 'merharin',
			podkolumny: [],
			definicje: {
				Rana: 'Strata bliskiej osoby.',
				Izolacja: 'Odsuwa się od innych.',
			},
		},
	}];
	const [arc] = await new PlotGridReader(fakeApp(files), 'K').readArcs();

	assert.deepEqual(arc?.podkolumny, []);
	assert.deepEqual(Object.keys(arc?.definitions ?? {}), ['Rana', 'Izolacja']);
});

test('jawna lista podkolumn nie rozszerza się o pozostałe aspekty', async () => {
	const definitions = Object.fromEntries(
		Array.from({ length: 19 }, (_, index) => [`Aspekt ${index + 1}`, `Opis ${index + 1}`]),
	);
	const files: FakeFile[] = [{
		path: 'K/Arcy/Luk.md',
		basename: 'Luk',
		frontmatter: {
			Class: 'Arc',
			id: 'merharin',
			podkolumny: ['wplyw | Wpływ na łuk'],
			definicje: definitions,
		},
	}];
	const [arc] = await new PlotGridReader(fakeApp(files), 'K').readArcs();

	assert.deepEqual(arc?.podkolumny, ['Wpływ na łuk']);
	assert.equal(Object.keys(arc?.definitions ?? {}).length, 19);
});

test('resolveArcFoundationValue dopasowuje polskie nazwy podkolumn do fundamentów', () => {
	const arc: Arc = {
		filePath: 'K/Arcy/Luk.md',
		id: 'merharin',
		nazwa: 'Łuk Merharina',
		kolor: '#c9a24a',
		columnOrder: 1,
		podkolumny: ['Rana', 'Kłamstwo', 'Prawda', 'Want (postawa)', 'Need'],
		stan: 'zatw',
		definitions: {},
		ghost: 'Duch przeszłości',
		lie: 'Kłamstwo bohatera',
		truth: 'Prawda bohatera',
		want: 'Cel postawy',
		need: 'Potrzeba wewnętrzna',
	};

	assert.deepEqual(resolveArcFoundationValue(arc, 'Rana'), { key: 'ghost', value: 'Duch przeszłości' });
	assert.deepEqual(resolveArcFoundationValue(arc, 'Kłamstwo'), { key: 'lie', value: 'Kłamstwo bohatera' });
	assert.deepEqual(resolveArcFoundationValue(arc, 'Prawda'), { key: 'truth', value: 'Prawda bohatera' });
	assert.deepEqual(resolveArcFoundationValue(arc, 'Want (postawa)'), { key: 'want', value: 'Cel postawy' });
	assert.deepEqual(resolveArcFoundationValue(arc, 'Need'), { key: 'need', value: 'Potrzeba wewnętrzna' });
	assert.equal(resolveArcFoundationValue(arc, 'Izolacja'), null);
});

test('buildArcMirrorRows zestawia dwa łuki, fundamenty, lustro i pytania [?]', () => {
	const arcA: Arc = {
		filePath: 'K/Arcy/Merharin.md',
		id: 'merharin',
		nazwa: 'Łuk Merharina',
		kolor: '#c9a24a',
		columnOrder: 1,
		podkolumny: ['Rana', 'Izolacja'],
		stan: 'zatw',
		ghost: 'Strata Starego Łowcy',
		definitions: { Izolacja: 'Odwrócona' },
		aspektyStan: { Rana: 'PEWNE', Izolacja: 'CZĘŚCIOWO' },
		lustro: { Rana: 'Oboje tracą bliskich.' },
		uwagi: { Izolacja: '[?] Skąd startowa izolacja?' },
	};
	const arcB: Arc = {
		filePath: 'K/Arcy/Vaelthar.md',
		id: 'vaelthar',
		nazwa: 'Łuk Vaelthara',
		kolor: '#c9a24a',
		columnOrder: 2,
		podkolumny: ['Rana', 'Warstwy'],
		stan: 'zatw',
		ghost: 'Śmierć ukochanej',
		definitions: { Warstwy: 'Pomocnik → ofiara' },
		aspektyStan: { Rana: 'PEWNE', Warstwy: 'ROBOCZE' },
	};

	const rows = buildArcMirrorRows(arcA, arcB);
	assert.deepEqual(rows.map(r => r.aspect), ['Rana', 'Izolacja', 'Warstwy']);
	assert.equal(rows[0]?.arcAText, 'Strata Starego Łowcy');
	assert.equal(rows[0]?.arcASource, 'ghost');
	assert.equal(rows[0]?.arcBText, 'Śmierć ukochanej');
	assert.equal(rows[0]?.lustro, 'Oboje tracą bliskich.');
	assert.equal(rows[0]?.hasOpenQuestion, false);
	assert.equal(rows[1]?.hasOpenQuestion, true);
});

test('collectArcAspectNames zbiera także definicje niebędące podkolumnami', () => {
	const arc: Arc = {
		filePath: 'K/Arcy/Luk.md',
		id: 'merharin',
		nazwa: 'Łuk',
		kolor: '#c9a24a',
		columnOrder: 1,
		podkolumny: ['Rana'],
		hiddenPodkolumny: ['Ukryta'],
		stan: 'zatw',
		definitions: { Wlasna: 'Opis własny' },
		uwagi: { Notatka: '[?] Pytanie' },
	};

	assert.deepEqual(collectArcAspectNames(arc), ['Rana', 'Ukryta', 'Wlasna', 'Notatka']);
});

test('renameRecordKey i removeRecordKey aktualizują mapy YAML przy zmianie nazwy/usunięciu', () => {
	const renamed = renameRecordKey({ Stara: 'Tekst', Inna: 'B' }, 'Stara', 'Nowa');
	assert.deepEqual(renamed, { Inna: 'B', Nowa: 'Tekst' });

	const removed = removeRecordKey({ Jedyna: 'Tekst' }, 'Jedyna');
	assert.equal(removed, undefined);
});

test('walidator V13 uznaje pola fundamentu za definicję podkolumny', () => {
	const arc: Arc = {
		filePath: 'K/Arcy/Luk.md',
		id: 'merharin',
		nazwa: 'Łuk Merharina',
		kolor: '#c9a24a',
		columnOrder: 1,
		podkolumny: ['Rana', 'PustaKolumna'],
		stan: 'zatw',
		ghost: 'Duch',
		definitions: {},
	};

	const result = validatePlotGrid([], [arc], [], [], [], []);
	const missing = result.issues.filter(i => i.title.startsWith('Brak definicji'));
	assert.equal(missing.length, 1);
	assert.match(missing[0]!.detail, /PustaKolumna/);
	assert.doesNotMatch(missing[0]!.detail, /Rana/);
});
