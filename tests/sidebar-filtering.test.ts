import test from 'node:test';
import assert from 'node:assert/strict';

import { TAB_FOLDER_MAP } from '../src/constants.ts';

test('TAB_FOLDER_MAP has expected folder mappings for subtabs', () => {
	// PlotGrid subtabs with assigned folders
	assert.ok(TAB_FOLDER_MAP['beats']?.includes('Beats'));
	assert.ok(TAB_FOLDER_MAP['scenes']?.includes('Scenes'));
	assert.ok(TAB_FOLDER_MAP['arcs']?.includes('Arcs'));
	assert.ok(TAB_FOLDER_MAP['subplots']?.includes('Subplots'));
	assert.ok(TAB_FOLDER_MAP['mechanics']?.includes('Mechanics'));
	assert.ok(TAB_FOLDER_MAP['secrets']?.includes('Secrets'));

	// Worldbuilding subtabs
	assert.ok(TAB_FOLDER_MAP['characters']?.includes('Characters'));
	assert.ok(TAB_FOLDER_MAP['locations']?.includes('Locations'));
	assert.ok(TAB_FOLDER_MAP['codex']?.includes('Codex'));

	// Subtabs without an assigned single folder (default view)
	assert.equal(TAB_FOLDER_MAP['plotgrid'], undefined);
	assert.equal(TAB_FOLDER_MAP['board'], undefined);
	assert.equal(TAB_FOLDER_MAP['timeline'], undefined);
	assert.equal(TAB_FOLDER_MAP['overview'], undefined);
});
