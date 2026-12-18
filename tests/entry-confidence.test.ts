import test from 'node:test';
import assert from 'node:assert/strict';

import {
	DEFAULT_ENTRY_CONFIDENCE,
	ENTRY_CONFIDENCE_ORDER,
	parseEntryConfidence,
	weakestConfidence,
} from '../src/models/EntryConfidence.ts';

test('parseEntryConfidence accepts English levels and short codes', () => {
	assert.equal(parseEntryConfidence('approved'), 'approved');
	assert.equal(parseEntryConfidence('APPROVED'), 'approved');
	assert.equal(parseEntryConfidence('A'), 'approved');
	assert.equal(parseEntryConfidence('partial'), 'partial');
	assert.equal(parseEntryConfidence('PT'), 'partial');
	assert.equal(parseEntryConfidence('proposed'), 'proposed');
	assert.equal(parseEntryConfidence('PR'), 'proposed');
	assert.equal(parseEntryConfidence('open'), 'open');
	assert.equal(parseEntryConfidence('?'), 'open');
	assert.equal(parseEntryConfidence('unknown'), undefined);
});

test('weakestConfidence follows the weakest-wins rule', () => {
	assert.equal(weakestConfidence(['approved', 'partial']), 'partial');
	assert.equal(weakestConfidence(['approved', 'proposed', 'open']), 'open');
	assert.equal(weakestConfidence([]), undefined);
	assert.deepEqual(ENTRY_CONFIDENCE_ORDER, ['approved', 'partial', 'proposed', 'open']);
	assert.equal(DEFAULT_ENTRY_CONFIDENCE, 'proposed');
});
