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

test('reader parses arc_positions and arc_anchors without leaking to extraFields', async () => {
	const files: FakeFile[] = [{
		path: 'K/Beats/01 - Prolog.md',
		basename: '01 - Prolog',
		frontmatter: {
			Class: 'Beat',
			title: 'Prolog',
			Act: 1,
			Order: 1,
			arc_positions: {
				merharin: -3,
				mentor: 0,
				clamped_high: 9,
				clamped_low: -12,
				invalid: 'nope',
			},
			arc_anchors: {
				merharin: ['ghost', 'lieActive', 'ghost', ''],
				mentor: 'truthContact',
				empty_arc: [],
			},
			CustomNote: 'keep me',
		},
	}];

	const [beat] = await new PlotGridReader(fakeApp(files), 'K').readBeats();
	assert.deepEqual(beat?.arcPositions, {
		merharin: -3,
		mentor: 0,
		'clamped-high': 5,
		'clamped-low': -5,
	});
	assert.deepEqual(beat?.arcAnchors, {
		merharin: ['ghost', 'lieActive'],
		mentor: ['truthContact'],
	});
	assert.deepEqual(beat?.extraFields, { CustomNote: 'keep me' });
});

test('reader omits arcPositions and arcAnchors when absent on beat', async () => {
	const files: FakeFile[] = [{
		path: 'K/Beats/02 - Hook.md',
		basename: '02 - Hook',
		frontmatter: {
			Class: 'Beat',
			title: 'Hook',
			Act: 1,
			Order: 2,
		},
	}];

	const [beat] = await new PlotGridReader(fakeApp(files), 'K').readBeats();
	assert.equal(beat?.arcPositions, undefined);
	assert.equal(beat?.arcAnchors, undefined);
});
