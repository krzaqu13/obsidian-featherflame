import test from 'node:test';
import assert from 'node:assert/strict';

import {
	frontmatterValue,
	hasFrontmatterKey,
} from '../src/services/frontmatterKeys.ts';

test('frontmatterValue is case-insensitive and prefers canonical order', () => {
	const frontmatter = {
		Name: 'legacy case',
		name: 'canonical name',
	};

	assert.equal(frontmatterValue(frontmatter, ['name', 'title']), 'canonical name');
	assert.equal(frontmatterValue({ Title: 'Scene Title' }, ['title']), 'Scene Title');
	assert.equal(hasFrontmatterKey(frontmatter, 'NAME'), true);
	assert.equal(hasFrontmatterKey(frontmatter, 'missing'), false);
});
