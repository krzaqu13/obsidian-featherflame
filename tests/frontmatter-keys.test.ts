import test from 'node:test';
import assert from 'node:assert/strict';

import {
	findFrontmatterKeyChanges,
	frontmatterValue,
	normalizeFrontmatterKeys,
} from '../src/services/frontmatterKeys.ts';
import { validatePlotGrid } from '../src/areas/writing/PlotGridValidator.ts';

test('frontmatterValue ignoruje wielkość liter, ale faworyzuje wariant kanoniczny', () => {
	const frontmatter = {
		Nazwa: 'starsza nazwa',
		nazwa: 'nazwa kanoniczna',
	};

	assert.equal(frontmatterValue(frontmatter, ['nazwa', 'name']), 'nazwa kanoniczna');
	assert.equal(frontmatterValue({ Nazwa: 'tytuł' }, ['nazwa']), 'tytuł');
});

test('normalizacja przenosi aliasy do klucza kanonicznego i zachowuje jego istniejącą wartość', () => {
	const frontmatter: Record<string, unknown> = {
		Class: 'Arc',
		Nazwa: 'alias',
		nazwa: 'kanoniczna',
		Kolor: '#123456',
	};
	const changes = findFrontmatterKeyChanges(frontmatter, 'Arc');

	assert.deepEqual(changes, [
		{ from: 'Nazwa', to: 'nazwa' },
		{ from: 'Kolor', to: 'kolor' },
	]);
	normalizeFrontmatterKeys(frontmatter, changes);

	assert.equal(frontmatter['nazwa'], 'kanoniczna');
	assert.equal(frontmatter['kolor'], '#123456');
	assert.equal('Nazwa' in frontmatter, false);
	assert.equal('Kolor' in frontmatter, false);
});

test('walidacja pokazuje aliasy frontmattera jako informację z akcją normalizacji', () => {
	const keyPlan = {
		filePath: 'K/Arcy/Merharin.md',
		changes: [{ from: 'Nazwa', to: 'nazwa' }],
	};
	const validation = validatePlotGrid([], [], [], [], [], [], [], [], [keyPlan]);
	const issue = validation.issues.find(item => item.source === keyPlan.filePath);

	assert.equal(issue?.severity, 'info');
	assert.equal(issue?.action, 'normalize-frontmatter');
	assert.match(issue?.detail ?? '', /Nazwa.*nazwa/);
});
