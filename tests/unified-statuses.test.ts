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
		path: `K/Beats/${name}.md`,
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
			`- (${marker}) entry`,
			'<!-- firefly:section:arc_test:end -->',
		].join('\n'),
	};
}

test('beat derives status from its least certain cell entry unless an explicit override exists', async () => {
	const files = [
		beatFile('approved', 'A'),
		beatFile('proposed', 'PR'),
		beatFile('override', 'A', { status: 'proposed' }),
		beatFile('explicit', 'A', { Status: 'open' }),
	];
	const beats = await new PlotGridReader(fakeApp(files), 'K').readBeats();

	assert.equal(beats.find(beat => beat.name === 'approved')?.status, 'approved');
	assert.equal(beats.find(beat => beat.name === 'proposed')?.status, 'proposed');
	assert.equal(beats.find(beat => beat.name === 'override')?.status, 'proposed');
	assert.equal(beats.find(beat => beat.name === 'explicit')?.status, 'open');
});

test('confidence parser is case-insensitive and supports short codes', () => {
	assert.equal(parseEntryConfidence('PARTIAL'), 'partial');
	assert.equal(parseEntryConfidence('partial'), 'partial');
	assert.equal(parseEntryConfidence('PT'), 'partial');
});
