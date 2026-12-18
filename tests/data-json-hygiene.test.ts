import test from 'node:test';
import assert from 'node:assert/strict';

import type { FeatherFlameSettings } from '../src/settings.ts';
import type { StructureProfile } from '../src/models/StructureProfile.ts';
import {
	applySafeDataJsonRepairs,
	buildDataJsonHygienePlan,
} from '../src/services/dataJsonHygieneLogic.ts';

function profile(id: string): StructureProfile {
	return {
		id,
		name: 'Test Profile',
		version: 1,
		basedOn: 'template',
		acts: [{ id: 1, name: 'Act 1' }],
		beats: [{ key: 'hook', name: 'Hook', act: 1, order: 1 }],
		arcElements: [],
		fieldMap: {},
		folders: { beats: 'Beats', scenes: 'Scenes', arcs: 'Arcs', subplots: 'Subplots' },
		naming: { beatPattern: '{order} - {name}', orderPadding: 2 },
	};
}

test('data.json hygiene detects mixed alphabets and repairs NFC and duplicates only after confirmation', () => {
	const duplicateA = profile('profile-a');
	const duplicateB = profile('profile-b');
	const settings: FeatherFlameSettings = {
		plotGrid: {
			book: {
				columns: [
					{ id: 'A\u030A', name: 'Column', sourceKey: 'Arc_а' },
				],
				cells: {},
			},
		},
		projectStructure: {
			profiles: [duplicateA, duplicateB],
			activeProfileId: 'profile-b',
		},
	};

	const plan = buildDataJsonHygienePlan(settings);
	assert.ok(plan.issues.some(issue => issue.detail.toLowerCase().includes('mixes alphabets')));
	assert.equal(plan.repairCount, 2);

	const repaired = applySafeDataJsonRepairs(settings);
	assert.equal(repaired.plotGrid?.book?.columns[0]?.id, 'Å');
	assert.equal(repaired.plotGrid?.book?.columns[0]?.sourceKey, 'Arc_а');
	assert.deepEqual(repaired.projectStructure?.profiles.map(item => item.id), ['profile-b']);
	assert.equal(repaired.projectStructure?.activeProfileId, 'profile-b');
	assert.equal(settings.projectStructure?.profiles.length, 2);
});
