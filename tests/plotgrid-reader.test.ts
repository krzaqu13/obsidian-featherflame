import test from 'node:test';
import assert from 'node:assert/strict';

import { PlotGridReader } from '../src/services/PlotGridReader.ts';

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

test('reader stosuje mapowanie pól beatu do komórek i zdarzeń sekretów', () => {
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

	const [beat] = reader.readBeats();
	assert.deepEqual(beat?.cells['arc_merharin_Kłamstwo'], ['Pierwszy akapit', 'Drugi akapit']);
	assert.deepEqual(beat?.sekretPelne, ['S4']);
});

test('reader honoruje field_map_<Pole> z książki', () => {
	const files: FakeFile[] = [{
		path: 'K/Beaty/01.md',
		basename: '01',
		frontmatter: { Class: 'Beat', Order: 1, 'Napięcie': 7 },
	}];
	const reader = new PlotGridReader(fakeApp(files), 'K', {
		systemFieldMap: { StoryTension: 'Napięcie' },
	});

	assert.equal(reader.readBeats()[0]?.tension, 7);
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

test('reader nadaje pierwszeństwo folderom z pliku książki', () => {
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

	assert.deepEqual(reader.readBeats().map(beat => beat.name), ['01']);
});

test('reader mapuje atrybuty wiersza, tryb block i zbiera extraFields', () => {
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

	const [beat] = reader.readBeats();
	assert.equal(beat?.mappedAttributes?.['FazaLokacja']?.label, 'Faza / lokacja');
	assert.equal(beat?.mappedAttributes?.['FazaLokacja']?.value, 'Poza barierami');
	assert.deepEqual(beat?.cells['mechanic_wydarzenia'], ['Pierwszy akapit\nDrugi akapit']);
	assert.equal(beat?.extraFields?.['DoWymyslenia'], '[?] Kto jest delegatem?');
});
