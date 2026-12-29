import test from 'node:test';
import assert from 'node:assert/strict';

import { BOOK_ROLES, type FileEntry } from '../src/models/BookConfig.ts';
import { buildRepairPlan, scanBook } from '../src/services/bookSetupLogic.ts';

test('Beat scan flags missing or empty ids and creates distinct ids in the repair plan', () => {
	const beats: FileEntry[] = [
		{
			path: 'Book/Beats/01 - Missing.md',
			frontmatter: { Class: 'Beat', id: '', name: 'Missing', Order: 1, 'Beat Model': 'Custom' },
		},
		{ path: 'Book/Beats/02 - Unmarked.md', frontmatter: { title: 'Unmarked' } },
		{ path: 'Book/Beats/03 - Scene.md', frontmatter: { Class: 'Scene', title: 'Scene' } },
	];
	const filesByRole = Object.fromEntries(BOOK_ROLES.map(role => [
		role,
		role === 'beats' ? beats : [],
	])) as Record<string, FileEntry[]>;

	const scan = scanBook(filesByRole as never);
	const missingId = scan.byRole.beats.find(entry => entry.path.endsWith('01 - Missing.md'))!;
	const unmarked = scan.byRole.beats.find(entry => entry.path.endsWith('02 - Unmarked.md'))!;
	const plan = buildRepairPlan(scan, 'beats');
	const plannedIds = plan.files.map(file => file.fixes.find(fix => fix.key === 'id')?.value);

	assert.equal(missingId.status, 'needs-update');
	assert.deepEqual(missingId.missingKeys, ['id']);
	assert.deepEqual(unmarked.missingKeys, ['id']);
	assert.equal(scan.byRole.beats.find(entry => entry.path.endsWith('03 - Scene.md'))?.status, 'decision');
	assert.equal(plan.files.length, 2);
	assert.notEqual(plannedIds[0], plannedIds[1]);
	for (const id of plannedIds) {
		assert.match(String(id), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
	}
});
