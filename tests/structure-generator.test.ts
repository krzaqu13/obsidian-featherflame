import test from 'node:test';
import assert from 'node:assert/strict';

import { StructureManager } from '../src/services/StructureManager.ts';
import { SANDERSON_9_DEFAULT } from '../src/models/StructurePresets.ts';

const manager = new StructureManager({
	settings: {
		defaultArea: 'writing',
		projectStructure: {
			profiles: [SANDERSON_9_DEFAULT],
			activeProfileId: SANDERSON_9_DEFAULT.id,
			storageMode: 'manifest',
		},
	},
} as any);

test('buildPlan creates expected folders and beat files', () => {
	const plan = manager.buildPlan(SANDERSON_9_DEFAULT, 'New book', ['Protagonist', 'Antagonist']);
	assert.ok(plan.some(item => item.path.endsWith('/Beats')));
	assert.ok(plan.some(item => item.path.includes('/Beats/01 Hook.md')));
	assert.ok(plan.some(item => item.kind === 'arc' && item.name === 'Arc - Protagonist'));
	assert.ok(plan.some(item => item.kind === 'arc' && item.name === 'Arc - Antagonist'));
});

test('buildPlan uses active project root folder when provided', () => {
	const plan = manager.buildPlan(
		SANDERSON_9_DEFAULT,
		'New book',
		['Protagonist', 'Antagonist'],
		'Project/New book',
	);
	assert.ok(plan.some(item => item.path.startsWith('Project/New book/Beats')));
	assert.ok(plan.some(item => item.path.startsWith('Project/New book/Arcs/Arc - Protagonist.md')));
});

test('normalizeName strips invalid characters and mixed scripts are detected', () => {
	assert.equal(StructureManager.normalizeName('  Nowa książka  '), 'Nowa książka');
	assert.equal(StructureManager.detectMixedScripts('Merharinа'), true);
});
