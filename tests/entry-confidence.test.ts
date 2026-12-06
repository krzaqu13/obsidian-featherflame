import test from 'node:test';
import assert from 'node:assert/strict';

import {
	DEFAULT_ENTRY_CONFIDENCE,
	ENTRY_CONFIDENCE_ORDER,
	parseEntryConfidence,
	weakestConfidence,
} from '../src/models/EntryConfidence.ts';

test('parseEntryConfidence accepts Polish, English and legacy aliases', () => {
	assert.equal(parseEntryConfidence('PEWNE'), 'pewne');
	assert.equal(parseEntryConfidence('zatw'), 'pewne');
	assert.equal(parseEntryConfidence('approved'), 'pewne');
	assert.equal(parseEntryConfidence('CZĘŚCIOWO'), 'czesciowo');
	assert.equal(parseEntryConfidence('partial'), 'czesciowo');
	assert.equal(parseEntryConfidence('ROBOCZE'), 'robocze');
	assert.equal(parseEntryConfidence('prop'), 'robocze');
	assert.equal(parseEntryConfidence('PUSTE'), 'puste');
	assert.equal(parseEntryConfidence('otwarte'), 'puste');
	assert.equal(parseEntryConfidence('?'), undefined);
});

test('weakestConfidence follows the weakest-wins rule', () => {
	assert.equal(weakestConfidence(['pewne', 'czesciowo']), 'czesciowo');
	assert.equal(weakestConfidence(['pewne', 'robocze', 'puste']), 'puste');
	assert.equal(weakestConfidence([]), undefined);
	assert.deepEqual(ENTRY_CONFIDENCE_ORDER, ['pewne', 'czesciowo', 'robocze', 'puste']);
	assert.equal(DEFAULT_ENTRY_CONFIDENCE, 'robocze');
});
