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

test('reader stosuje mapowanie pól beatu do komórek i zdarzeń sekretów', async () => {
	const files: FakeFile[] = [{
		path: 'K/Beaty/01 - Hook.md',
		basename: '01 - Hook',
		frontmatter: {
			Class: 'Beat',
			title: 'Hook',
			Order: 1,
			Act: 1,
			WplywLuk: 'Pierwszy akapit\nDrugi akapit',
			Wskazowka: '[[Sekrety/S4 - Odsłona 1|S4]]',
		},
	}];
	const reader = new PlotGridReader(fakeApp(files), 'K', {
		fieldMappings: [
			{ pole: 'WplywLuk', typ: 'cell', cel: 'merharin', kolumna: 'arc', podkolumna: 'Kłamstwo' },
			{ pole: 'Wskazowka', typ: 'secret', cel: 'S4', zdarzenie: 'pelne' },
		],
	});

	test('reader wybiera jedyną podkolumnę domyślnie i honoruje jawny wybór', async () => {
		const files: FakeFile[] = [
			{
				path: 'K/Arcy/Single.md',
				basename: 'Single',
				frontmatter: {
					Class: 'Arc',
					nazwa: 'Single',
					id: 'single',
					podkolumny: ['cel | Cel'],
				},
			},
			{
				path: 'K/Arcy/Multiple.md',
				basename: 'Multiple',
				frontmatter: {
					Class: 'Arc',
					nazwa: 'Multiple',
					id: 'multiple',
					podkolumny: ['a | A', 'b | B'],
					podkolumna_domyslna: 'b',
				},
			},
		];
		const arcs = await new PlotGridReader(fakeApp(files), 'K').readArcs();

		assert.equal(arcs[0]?.defaultSubcolumnSlug, 'cel');
		assert.equal(arcs[1]?.defaultSubcolumnSlug, 'b');
		assert.equal(defaultSubcolumnSlugFor(arcs[0]!), 'cel');
	});

	const [beat] = await reader.readBeats();
	assert.deepEqual(beat?.cells['arc_merharin_Kłamstwo'], ['Pierwszy akapit', 'Drugi akapit']);
	assert.deepEqual(beat?.sekretPelne, ['S4']);
});

test('reader akceptuje warianty wielkości liter i Nazwa jako tytuł beatu', async () => {
	const files: FakeFile[] = [
		{
			path: 'K/Arcy/Merharin.md',
			basename: 'Merharin',
			frontmatter: {
				Class: 'Arc',
				Nazwa: 'Łuk Merharina',
				Kolor: '#123456',
				Stan: 'zatw',
				ColumnOrder: 2,
				podkolumny: [],
			},
		},
		{
			path: 'K/Beaty/01.md',
			basename: '01',
			frontmatter: { Class: 'Beat', Nazwa: 'The Hook', Order: 1 },
		},
	];
	const reader = new PlotGridReader(fakeApp(files), 'K');
	const [arc] = await reader.readArcs();
	const [beat] = await reader.readBeats();

	assert.equal(arc?.nazwa, 'Łuk Merharina');
	assert.equal(arc?.kolor, '#123456');
	assert.equal(arc?.stan, 'zatw');
	assert.equal(arc?.columnOrder, 2);
	assert.equal(beat?.name, 'The Hook');
	assert.ok(reader.readFrontmatterKeyChanges().some(plan =>
		plan.filePath === files[0]!.path && plan.changes.some(change => change.from === 'Nazwa' && change.to === 'nazwa'),
	));
});

test('reader honoruje field_map_<Pole> z książki', async () => {
	const files: FakeFile[] = [{
		path: 'K/Beaty/01.md',
		basename: '01',
		frontmatter: { Class: 'Beat', Order: 1, 'Napięcie': 7 },
	}];
	const reader = new PlotGridReader(fakeApp(files), 'K', {
		systemFieldMap: { StoryTension: 'Napięcie' },
	});

	assert.equal((await reader.readBeats())[0]?.tension, 7);
});

test('reader czyta definicje z mapy YAML razem ze statusem, lustrem i uwagami', async () => {
	const files: FakeFile[] = [{
		path: 'K/Arcy/Luk.md',
		basename: 'Luk',
		frontmatter: {
			Class: 'Arc',
			id: 'merharin',
			nazwa: 'Łuk Merharina',
			podkolumny: ['Rana', 'Kłamstwo'],
			definicje: {
				Rana: 'Rodzice giną przy awarii bariery.',
				Kłamstwo: 'Moja wina, że inni giną.',
			},
			aspekty_stan: { Rana: 'PEWNE', Kłamstwo: 'ROBOCZE' },
			lustro: { Kłamstwo: 'Ten sam korzeń po obu stronach.' },
			uwagi: { Kłamstwo: '[?] Potwierdzić brzmienie.' },
		},
		content: '# Łuk Merharina\n',
	}];
	const reader = new PlotGridReader(fakeApp(files), 'K');
	const [arc] = await reader.readArcs();

	assert.equal(arc?.definitions['Kłamstwo'], 'Moja wina, że inni giną.');
	assert.equal(arc?.definitionMeta?.['Rana']?.stan, 'PEWNE');
	assert.equal(arc?.definitionMeta?.['Kłamstwo']?.uwagi, '[?] Potwierdzić brzmienie.');
	assert.equal(arc?.lustro?.['Kłamstwo'], 'Ten sam korzeń po obu stronach.');
});

test('reader nadaje pierwszeństwo folderom z pliku książki', async () => {
	const files: FakeFile[] = [
		{
			path: 'K/Vlastni/01.md',
			basename: '01',
			frontmatter: { Class: 'Beat', Order: 1 },
		},
		{
			path: 'K/Beaty/02.md',
			basename: '02',
			frontmatter: { Class: 'Beat', Order: 2 },
		},
	];
	const reader = new PlotGridReader(fakeApp(files), 'K', {
		folders: { beats: ['Vlastni'] },
	});

	assert.deepEqual((await reader.readBeats()).map(beat => beat.name), ['01']);
});

test('reader mapuje atrybuty wiersza, tryb block i zbiera extraFields', async () => {
	const files: FakeFile[] = [{
		path: 'K/Beaty/04 - Hook.md',
		basename: '04 - Hook',
		frontmatter: {
			Class: 'Beat',
			title: '0.01 The Hook',
			Order: 4,
			Act: 1,
			FazaLokacja: 'Poza barierami',
			PewneWydarzenia: 'Pierwszy akapit\nDrugi akapit',
			DoWymyslenia: '[?] Kto jest delegatem?',
		},
	}];
	const reader = new PlotGridReader(fakeApp(files), 'K', {
		fieldMappings: [
			{ pole: 'FazaLokacja', typ: 'attribute', cel: 'FazaLokacja', etykieta: 'Faza / lokacja', pokazWTabeli: true },
			{ pole: 'PewneWydarzenia', typ: 'cell', cel: 'mechanic_wydarzenia', trybTekstu: 'block' },
		],
	});

	const [beat] = await reader.readBeats();
	assert.equal(beat?.mappedAttributes?.['FazaLokacja']?.label, 'Faza / lokacja');
	assert.equal(beat?.mappedAttributes?.['FazaLokacja']?.value, 'Poza barierami');
	assert.deepEqual(beat?.cells['mechanic_wydarzenia'], ['Pierwszy akapit\nDrugi akapit']);
	assert.equal(beat?.extraFields?.['DoWymyslenia'], '[?] Kto jest delegatem?');
});

test('reader wczytuje rozszerzone pola sekretów (Odsłony) i fallback tytułu', () => {
	const files: FakeFile[] = [
		{
			path: 'K/Sekrety/S1 - Zasada.md',
			basename: 'S1 - Zasada',
			frontmatter: {
				Class: 'Secret',
				Etap: 'Zasada',
				prawda: 'Czytelnik poznaje organizację stopniowo.',
				Jak: 'Wzór: Daredevil.',
				StatusZrodla: 'PEWNE',
			},
		},
		{
			path: 'K/Sekrety/S4 - Odsłona 1.md',
			basename: 'S4 - Odsłona 1',
			frontmatter: {
				Class: 'Secret',
				Etap: '1',
				PytanieCzytelnika: 'Czego chce organizacja?',
				Beat: 'Hook, Calling',
				WymiarIUwagi: 'Wymiar: cel',
				StatusZrodla: 'CZĘŚCIOWO',
			},
		},
	];

	const secrets = new PlotGridReader(fakeApp(files), 'K').readSecrets();
	assert.equal(secrets[0]?.tytul, 'Zasada');
	assert.equal(secrets[0]?.jak, 'Wzór: Daredevil.');
	assert.equal(secrets[0]?.statusZrodla, 'pewne');

	assert.equal(secrets[1]?.tytul, 'Czego chce organizacja?');
	assert.equal(secrets[1]?.beatRef, 'Hook, Calling');
	assert.equal(secrets[1]?.wymiarIUwagi, 'Wymiar: cel');
	assert.equal(secrets[1]?.statusZrodla, 'czesciowo');
});

test('reader wczytuje Class: Character razem z dynamicznymi polami RolaWLuku*', () => {
	const files: FakeFile[] = [{
		path: 'K/Postacie/Vaelthar.md',
		basename: 'Vaelthar',
		frontmatter: {
			Class: 'Character',
			name: 'Vaelthar (przywódca Zamaskowanych)',
			RolaWLukuMerharina: 'Antagonista w masce.',
			RolaWLukuVaelthara: 'Lustro Merharina.',
			PewneFakty: 'Manipulowany przez Cień.',
			StatusZrodla: 'CZĘŚCIOWO',
			DoWymyslenia: '[?] Pseudonim w pierwszej połowie.',
		},
	}];

	const [ch] = new PlotGridReader(fakeApp(files), 'K').readCharacters();
	assert.equal(ch?.name, 'Vaelthar (przywódca Zamaskowanych)');
	assert.equal(ch?.roleWLukach['RolaWLukuMerharina'], 'Antagonista w masce.');
	assert.equal(ch?.roleWLukach['RolaWLukuVaelthara'], 'Lustro Merharina.');
	assert.equal(ch?.statusZrodla, 'czesciowo');
	assert.equal(ch?.doWymyslenia, '[?] Pseudonim w pierwszej połowie.');
});

test('reader wczytuje tablicę Zastępuje w plikach Decision bez obcinania', () => {
	const files: FakeFile[] = [{
		path: 'K/Decyzje/42.md',
		basename: '42',
		frontmatter: {
			Class: 'Decision',
			Id: '42',
			Pytanie: 'Wydarzenie Hooka',
			Status: 'ROZSTRZYGNIĘTE',
			Data: '06-12-2026',
			Zastępuje: ['34', '35'],
		},
	}];

	const [dec] = new PlotGridReader(fakeApp(files), 'K').readDecisions();
	assert.deepEqual(dec?.zastepuje, ['34', '35']);
	assert.equal(dec?.data, '06-12-2026');
});
