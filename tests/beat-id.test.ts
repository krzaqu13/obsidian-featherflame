import test from 'node:test';
import assert from 'node:assert/strict';

import { getEntitySpec } from '../src/areas/plotgrid/entitySpecs.ts';
import { createBeatId } from '../src/services/beatId.ts';

test('PlotGrid beat creator provides a generated id field', () => {
	const beat = getEntitySpec('Beat');
	const id = beat?.fields.find(field => field.key === 'id');

	assert.equal(id?.required, true);
	assert.match(String(id?.default), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
});

test('beat IDs are generated as UUIDs', () => {
	assert.match(createBeatId(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
});
