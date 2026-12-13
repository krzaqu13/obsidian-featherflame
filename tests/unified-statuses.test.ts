import test from 'node:test';
import assert from 'node:assert/strict';
import { PlotGridReader } from '../src/services/PlotGridReader.ts';
import { parseEntryConfidence } from '../src/models/EntryConfidence.ts';

interface FakeFile {
	path: string;
	basename: string;
	frontmatter: Record<string, unknown>;
	content: string;
}

function fakeApp(files: FakeFile[]): any {
	return {
		vault: {
			getMarkdownFiles: () => files,
			read: async (file: FakeFile) => file.content,
		},
		metadataCache: {
			getFileCache: (file: FakeFile) => ({ frontmatter: file.frontmatter }),
		},
	};
}

function beatFile(name: string, marker: string, status?: Record<string, unknown>): FakeFile {
	return {
		path: `K/Beaty/${name}.md`,
		basename: name,
		frontmatter: {
			Class: 'Beat',
			title: name,
			Order: 1,
			Act: 1,
			...status,
		},
		content: [
			'---',
			'Class: Beat',
			'---',
			'',
			'<!-- firefly:section:arc_test:start -->',
			`- (${marker}) wpis`,
			'<!-- firefly:section:arc_test:end -->',
		].join('\n'),
	};
}

test('beat derives status from its least certain cell entry unless a legacy override exists', async () => {
	const files = [
		beatFile('certain', 'P'),
		beatFile('draft', 'R'),
		beatFile('override', 'P', { stan: 'prop' }),
		beatFile('explicit', 'P', { Status: 'otwarte' }),
	];
	const beats = await new PlotGridReader(fakeApp(files), 'K').readBeats();

	assert.equal(beats.find(beat => beat.name === 'certain')?.status, 'pewne');
	assert.equal(beats.find(beat => beat.name === 'draft')?.status, 'robocze');
	assert.equal(beats.find(beat => beat.name === 'override')?.status, 'robocze');
	assert.equal(beats.find(beat => beat.name === 'explicit')?.status, 'puste');
});

test('confidence parser treats accented and unaccented labels as the same status', () => {
	assert.equal(parseEntryConfidence('CZĘŚCIOWO'), 'czesciowo');
	assert.equal(parseEntryConfidence('czesciowo'), 'czesciowo');
});
