import test from 'node:test';
import assert from 'node:assert/strict';

import {
	analyzeSystemFields,
	buildFieldCreationPlan,
	buildFrontmatterDiff,
	buildRepairPlan,
	commonParentFolder,
	configFromDraftData,
	detectBeatModelNameFromFiles,
	fieldDecisionKey,
	generateBookFileContent,
	hasExistingBeatFiles,
	hasFieldKey,
	inferRoleAssignments,
	inferRoleFromClass,
	inferRoleFromFolderName,
	isCustomBeatPresetId,
	mergeAssignments,
	normalizeBeatPresetId,
	parseBookFile,
	pathIsInside,
	scanBook,
	updateBookFileContent,
} from '../src/services/bookSetupLogic.ts';
import { BOOK_ROLES, createEmptyBookConfig, createEmptyDraft, type FileEntry } from '../src/models/BookConfig.ts';
import { ALL_LIBRARY_ITEMS, createDefaultStoryBeatsSettings } from '../src/models/StoryBeatsPresets.ts';
import { ALL_STRUCTURE_PRESETS, createProfileFromPreset } from '../src/models/StructurePresets.ts';

const bookContent = [
	'---',
	'Class: Book',
	'schema_version: 1',
	'beats_system: save_the_cat',
	'folder_beats: Ksiega/Beats',
	'folder_scenes: Ksiega/Scenes',
	'field_map_StoryTension: Napięcie',
	'field_aliases:',
	'  - Napięcie',
	'---',
	'',
	'# Moja książka',
	'',
	'Notatka użytkownika.',
].join('\n');

test('parseBookFile reads roles and flat field_map_* keys', () => {
	const config = parseBookFile(bookContent);
	assert.ok(config);
	assert.equal(config.beats_system, 'save_the_cat');
	assert.equal(config.folders.beats, 'Ksiega/Beats');
	assert.equal(config.folders.scenes, 'Ksiega/Scenes');
	assert.equal(config.folders.arcs, null);
	assert.equal(config.systemFieldMap['StoryTension'], 'Napięcie');
	assert.deepEqual(config.fieldAliases, ['Napięcie']);
});

test('book file keeps view data previously stored in projects', () => {
	const config = createEmptyBookConfig();
	config.title = 'Test 3';
	config.icon = 'book-open';
	config.color = '#fff';
	config.beatModelName = 'Save the Cat';
	config.customBeats = [{ id: 'b1', name: 'Inciting', act: 1 }];

	const parsed = parseBookFile(generateBookFileContent(config, 'Test 3'))!;
	assert.equal(parsed.title, 'Test 3');
	assert.equal(parsed.icon, 'book-open');
	assert.equal(parsed.color, '#fff');
	assert.equal(parsed.beatModelName, 'Save the Cat');
	assert.deepEqual(parsed.customBeats, [{ id: 'b1', name: 'Inciting', act: 1 }]);
});

test('configFromDraftData keeps fields the wizard does not edit', () => {
	const base = createEmptyBookConfig();
	base.schema_version = 3;
	base.title = 'Istniejąca książka';
	base.icon = 'feather';
	base.color = '#123456';
	base.beatModelName = 'Własny model';
	base.customBeats = [{ id: 'b1', name: 'Hook', act: 1 }];
	base.fieldAliases = ['Napięcie'];
	base.customAreas = ['swiat'];
	base.customAreaFolders.swiat = 'Ksiega/Swiat';
	base.customAreaNames.swiat = 'Świat';
	base.customAreaColors.swiat = '#ff0000';
	base.folders.beats = 'Stare/Beaty';
	base.systemFieldMap.StoryTension = 'StareNapięcie';

	const assignments = BOOK_ROLES.map(role => ({ role, folderPath: `Nowe/${role}`, auto: false }));
	const next = configFromDraftData(base, assignments, 'blank', { StoryTension: 'Napięcie' });

	assert.equal(next.schema_version, 3);
	assert.equal(next.title, 'Istniejąca książka');
	assert.equal(next.icon, 'feather');
	assert.equal(next.color, '#123456');
	assert.equal(next.beatModelName, 'Własny model');
	assert.deepEqual(next.customBeats, [{ id: 'b1', name: 'Hook', act: 1 }]);
	assert.deepEqual(next.fieldAliases, ['Napięcie']);
	assert.deepEqual(next.customAreas, ['swiat']);
	assert.equal(next.customAreaFolders.swiat, 'Ksiega/Swiat');
	assert.equal(next.customAreaNames.swiat, 'Świat');
	assert.equal(next.customAreaColors.swiat, '#ff0000');

	// Formularz nadpisuje tylko to, co faktycznie edytuje.
	assert.equal(next.beats_system, 'blank');
	assert.equal(next.folders.beats, 'Nowe/beats');
	assert.deepEqual(next.systemFieldMap, { StoryTension: 'Napięcie' });

	// Poprzedni config nie jest mutowany.
	assert.equal(base.folders.beats, 'Stare/Beaty');
	assert.equal(base.systemFieldMap.StoryTension, 'StareNapięcie');
});

test('updateBookFileContent after wizard edit keeps custom beats and custom areas', () => {
	const base = createEmptyBookConfig();
	base.title = 'Test';
	base.customBeats = [{ id: 'b1', name: 'Hook', act: 1 }];
	base.customAreas = ['swiat'];
	base.customAreaNames.swiat = 'Świat';
	base.customAreaFolders.swiat = 'Test/Swiat';
	base.customAreaColors.swiat = '#ff0000';
	const content = generateBookFileContent(base, 'Test');

	const next = configFromDraftData(base, [], base.beats_system, {});
	const parsed = parseBookFile(updateBookFileContent(content, next))!;

	assert.equal(parsed.title, 'Test');
	assert.deepEqual(parsed.customBeats, base.customBeats);
	assert.deepEqual(parsed.customAreas, ['swiat']);
	assert.equal(parsed.customAreaNames.swiat, 'Świat');
	assert.equal(parsed.customAreaFolders.swiat, 'Test/Swiat');
	assert.equal(parsed.customAreaColors.swiat, '#ff0000');
});

test('book file keeps active marker, structure profile and story beats', () => {
	const config = createEmptyBookConfig();
	config.active = true;
	config.structureProfile = createProfileFromPreset(ALL_STRUCTURE_PRESETS[0]!);
	config.storyBeats = createDefaultStoryBeatsSettings();
	const content = generateBookFileContent(config, 'Test');

	const parsed = parseBookFile(content)!;
	assert.equal(parsed.active, true);
	assert.equal(parsed.structureProfile?.id, config.structureProfile.id);
	assert.equal(parsed.structureProfile?.beats.length, config.structureProfile.beats.length);
	assert.equal(parsed.storyBeats?.activeTabId, config.storyBeats.activeTabId);
	assert.equal(parsed.storyBeats?.loadedTabs.length, config.storyBeats.loadedTabs.length);

	// Zdjęcie znacznika nie usuwa pozostałych danych domenowych.
	const deactivated = parseBookFile(updateBookFileContent(content, { ...config, active: false }))!;
	assert.equal(deactivated.active, false);
	assert.equal(deactivated.structureProfile?.id, config.structureProfile.id);
	assert.equal(deactivated.storyBeats?.loadedTabs.length, config.storyBeats.loadedTabs.length);
});

test('book file keeps hidden PlotGrid columns and secrets', () => {
	const config = createEmptyBookConfig();
	config.hiddenColumns = ['merharin', 'organizacja'];
	config.hiddenSecrets = true;
	const content = generateBookFileContent(config, 'Test');

	const parsed = parseBookFile(content)!;
	assert.deepEqual(parsed.hiddenColumns, ['merharin', 'organizacja']);
	assert.equal(parsed.hiddenSecrets, true);

	const cleared = parseBookFile(updateBookFileContent(content, {
		...config,
		hiddenColumns: [],
		hiddenSecrets: false,
	}))!;
	assert.deepEqual(cleared.hiddenColumns, []);
	assert.equal(cleared.hiddenSecrets, false);
});

test('parseBookFile rejects a non-book note and accepts legacy Class: Project', () => {
	assert.equal(parseBookFile('---\nClass: Scene\n---\n'), null);
	assert.ok(parseBookFile('---\nClass: Project\n---\n'));
});

test('updateBookFileContent keeps body and foreign keys, drops stale config keys', () => {
	const config = parseBookFile(bookContent)!;
	const updated = updateBookFileContent(bookContent + '\n', {
		...config,
		folders: { ...config.folders, beats: 'Nowa/Beaty' },
		systemFieldMap: { StoryPacing: 'Tempo' },
	});

	assert.match(updated, /# Moja książka/);
	assert.match(updated, /Notatka użytkownika\./);
	assert.match(updated, /folder_beats: Nowa\/Beaty/);
	assert.match(updated, /field_map_StoryPacing: Tempo/);
	assert.doesNotMatch(updated, /field_map_StoryTension/);
});

test('generateBookFileContent emits Class: Book and role folders', () => {
	const config = createEmptyBookConfig();
	config.beats_system = 'blank';
	config.folders.beats = 'Ksiazka/Beats';
	const content = generateBookFileContent(config, 'Ksiazka');

	assert.match(content, /Class: Book/);
	assert.match(content, /folder_beats: Ksiazka\/Beats/);
	assert.match(content, /# Ksiazka/);
});

test('folder and class inference uses English names and case-insensitive matching', () => {
	assert.equal(inferRoleFromFolderName('Arcs'), 'arcs');
	assert.equal(inferRoleFromFolderName('BEATS'), 'beats');
	assert.equal(inferRoleFromClass('beat'), 'beats');
	assert.equal(inferRoleFromClass('Mechanic'), 'mechanics');
	assert.equal(inferRoleFromClass('Unknown'), null);
});

test('inferRoleAssignments uses both folder names and Class votes', () => {
	const folders = [
		{
			path: 'Book/Beats',
			name: 'Beats',
			files: [{ path: 'Book/Beats/01.md', frontmatter: { Class: 'Beat', Order: 1 } }],
		},
		{
			path: 'Book/Loose',
			name: 'Loose',
			files: [
				{ path: 'Book/Loose/a.md', frontmatter: { Class: 'Scene' } },
				{ path: 'Book/Loose/b.md', frontmatter: { Class: 'Scene' } },
				{ path: 'Book/Loose/c.md', frontmatter: { Class: 'Secret' } },
			],
		},
	];

	const suggestions = inferRoleAssignments(folders);
	assert.equal(suggestions.find(item => item.role === 'beats')?.folderPath, 'Book/Beats');
	assert.equal(suggestions.find(item => item.role === 'beats')?.reason, 'name');
	assert.equal(suggestions.find(item => item.role === 'scenes')?.folderPath, 'Book/Loose');
	assert.equal(suggestions.find(item => item.role === 'scenes')?.reason, 'class');
	assert.equal(suggestions.length, BOOK_ROLES.length);
});

test('scan folder overwrites assigned roles when folder name matches', () => {
	const folders = [
		{ path: 'Book/Beats', name: 'Beats', files: [] },
		{ path: 'Book/Scenes', name: 'Scenes', files: [] },
	];
	const suggestions = inferRoleAssignments(folders);
	const current = BOOK_ROLES.map(role => ({
		role,
		folderPath: role === 'beats' ? 'Stare/Beaty' : null,
		auto: false,
	}));

	const filledOnly = mergeAssignments(current, suggestions);
	assert.equal(filledOnly.find(item => item.role === 'beats')?.folderPath, 'Stare/Beaty');

	const rescanned = mergeAssignments(current, suggestions, [], true);
	const beats = rescanned.find(item => item.role === 'beats')!;
	assert.equal(beats.folderPath, 'Book/Beats');
	assert.equal(beats.auto, true);
	assert.equal(rescanned.find(item => item.role === 'scenes')?.folderPath, 'Book/Scenes');

	const cleared = mergeAssignments(current, suggestions, ['beats'], true);
	assert.equal(cleared.find(item => item.role === 'beats')?.folderPath, 'Stare/Beaty');
});

const beatFiles: FileEntry[] = [
	{ path: 'Book/Beats/01 - Inciting.md', frontmatter: { Class: 'Beat', id: 'inciting', Order: 1, 'Beat Model': 'Save the Cat', name: 'Inciting', Tension: 'high' } },
	{ path: 'Book/Beats/02 - Broken.md', frontmatter: { Class: 'Beat', Order: 2, name: 'Broken' } },
	{ path: 'Book/Beats/03 - Wrong.md', frontmatter: { Class: 'Scene', Order: 3 } },
	{ path: 'Book/Beats/04 - Plain.md', frontmatter: { Order: 4 } },
];

test('scanBook classifies ready, needs-update and decision', () => {
	const filesByRole = Object.fromEntries(BOOK_ROLES.map(role => [role, role === 'beats' ? beatFiles : []])) as Record<string, FileEntry[]>;
	const result = scanBook(filesByRole as never);

	const statuses = Object.fromEntries(result.byRole.beats.map(entry => [entry.path, entry.status]));
	assert.equal(statuses['Book/Beats/01 - Inciting.md'], 'ready');
	assert.equal(statuses['Book/Beats/02 - Broken.md'], 'needs-update');
	assert.equal(statuses['Book/Beats/03 - Wrong.md'], 'decision');
	assert.equal(statuses['Book/Beats/04 - Plain.md'], 'needs-update');
	assert.deepEqual(result.byRole.beats.find(entry => entry.path.endsWith('02 - Broken.md'))?.missingKeys, ['id', 'Beat Model']);
});

test('analyzeSystemFields resolves exact, saved and alias keys', () => {
	const list = [
		{ CustomTension: 'high', StoryPacing: 'fast', Act: '1' },
		{ tension: 'low', range: 'act-1' },
	];
	const analysis = analyzeSystemFields(list, { StoryTension: 'CustomTension' }, 'beats');
	const byField = Object.fromEntries(analysis.map(item => [item.field, item.detectedKey]));

	assert.equal(byField['StoryTension'], 'CustomTension');
	assert.equal(byField['StoryPacing'], 'StoryPacing');
	assert.equal(byField['Range'], 'range');
	assert.equal(byField['Beat Model'], null);
});

test('buildRepairPlan produces add-class and add-field diffs only for needs-update', () => {
	const filesByRole = Object.fromEntries(BOOK_ROLES.map(role => [role, role === 'beats' ? beatFiles : []])) as Record<string, FileEntry[]>;
	const plan = buildRepairPlan(scanBook(filesByRole as never), 'beats', { modelName: 'Save the Cat' });

	assert.equal(plan.files.length, 2);
	const plain = plan.files.find(file => file.path.endsWith('04 - Plain.md'))!;
	assert.ok(plain.fixes.some(fix => fix.kind === 'add-class' && fix.value === 'Beat'));
	assert.ok(plain.diff.some(line => line.startsWith('+ Class: Beat')));
});

test('new draft includes sample files for every class by default', () => {
	const draft = createEmptyDraft({ mode: 'create' });
	for (const role of BOOK_ROLES) {
		assert.equal(draft.includeSamples[role], true);
	}
	assert.deepEqual(draft.systemFieldDecisions, {});
});

test('buildFrontmatterDiff marks removed, added, used and unused fields', () => {
	const current = { Class: 'Scene', Order: 1, Draft: 'x', Old: 'z' };
	const next = { Class: 'Beat', Order: 1, Draft: 'x', New: 'y' };
	const lines = buildFrontmatterDiff(current, next, new Set(['Order']));

	assert.ok(lines.some(line => line.kind === 'removed' && line.text.includes('- Class: Scene')));
	assert.ok(lines.some(line => line.kind === 'removed' && line.text.includes('- Old: z')));
	assert.ok(lines.some(line => line.kind === 'added' && line.text.includes('+ Class: Beat')));
	assert.ok(lines.some(line => line.kind === 'added' && line.text.includes('+ New: y')));
	assert.ok(lines.some(line => line.kind === 'used' && line.text.includes('Order: 1')));
	assert.ok(lines.some(line => line.kind === 'unused' && line.text.includes('Draft: x')));
});

test('hasFieldKey recognizes aliases and ignores position', () => {
	assert.equal(hasFieldKey(['Tension'], 'StoryTension'), true);
	assert.equal(hasFieldKey(['story tension'], 'StoryTension'), true);
	assert.equal(hasFieldKey(['position'], 'StoryTension'), false);
});

test('buildFieldCreationPlan adds unmapped system fields to role files', () => {
	const filesByRole = Object.fromEntries(BOOK_ROLES.map(role => [role, role === 'beats' ? beatFiles : []])) as Record<string, FileEntry[]>;
	const scan = scanBook(filesByRole as never);
	const decisions = { [fieldDecisionKey('beats', 'StoryTension')]: 'create' as const };
	const plans = buildFieldCreationPlan(scan, decisions, {});

	assert.equal(plans.length, 1);
	assert.equal(plans[0]!.role, 'beats');
	// Files with alias Tension are skipped; files of another class are untouched.
	assert.deepEqual(plans[0]!.files.map(file => file.path.split('/').pop()), ['02 - Broken.md', '04 - Plain.md']);
	for (const file of plans[0]!.files) {
		assert.ok(file.fixes.some(fix => fix.kind === 'add-field' && fix.key === 'StoryTension'));
		assert.ok(file.diff.some(line => line.startsWith('+ StoryTension:')));
	}
});

test('buildFieldCreationPlan uses mapped key and honors ignore decisions', () => {
	const filesByRole = Object.fromEntries(BOOK_ROLES.map(role => [role, role === 'beats' ? beatFiles : []])) as Record<string, FileEntry[]>;
	const scan = scanBook(filesByRole as never);
	const key = fieldDecisionKey('beats', 'StoryTension');

	const mapped = buildFieldCreationPlan(scan, { [key]: 'create' }, { StoryTension: 'CustomTension' });
	assert.ok(mapped[0]!.files.every(file => file.fixes.every(fix => fix.key === 'CustomTension')));

	const ignored = buildFieldCreationPlan(scan, { [key]: 'ignore' }, {});
	assert.equal(ignored.length, 0);
});

test('path helpers normalize mixed separators', () => {
	assert.equal(pathIsInside('Ksiega\\Beats\\01.md', 'ksiega/beats'), true);
	assert.equal(pathIsInside('Inna/01.md', 'Ksiega/Beats'), false);
	assert.equal(commonParentFolder(['Book\\Beats', 'Book/Scenes'], 'fallback'), 'Book');
});

test('Custom beat preset has no predefined beat files and replaces Blank custom', () => {
	const custom = ALL_LIBRARY_ITEMS.find(item => item.id === 'custom');
	assert.ok(custom);
	assert.equal(custom.name, 'Custom');
	assert.deepEqual(custom.beats, []);
	assert.equal(ALL_LIBRARY_ITEMS.some(item => item.id === 'blank'), false);

	assert.equal(normalizeBeatPresetId('blank'), 'custom');
	assert.equal(normalizeBeatPresetId('custom'), 'custom');
	assert.equal(normalizeBeatPresetId('save_the_cat'), 'save_the_cat');
	assert.equal(isCustomBeatPresetId('blank'), true);
	assert.equal(isCustomBeatPresetId('custom'), true);
	assert.equal(isCustomBeatPresetId('save_the_cat'), false);
});

test('hasExistingBeatFiles detects beat files and ignores non-beat decision files', () => {
	const emptyScan = scanBook(Object.fromEntries(BOOK_ROLES.map(role => [role, []])) as never);
	assert.equal(hasExistingBeatFiles(emptyScan, 0), false);

	const onlyWrongClass = scanBook(Object.fromEntries(BOOK_ROLES.map(role => [
		role,
		role === 'beats' ? [{ path: 'Book/Beats/01.md', frontmatter: { Class: 'Scene' } }] : [],
	])) as never);
	assert.equal(hasExistingBeatFiles(onlyWrongClass, 0), false);

	const withBeats = scanBook(Object.fromEntries(BOOK_ROLES.map(role => [
		role,
		role === 'beats' ? [{ path: 'Book/Beats/01.md', frontmatter: { Order: 1 } }] : [],
	])) as never);
	assert.equal(hasExistingBeatFiles(withBeats, 0), true);
	assert.equal(hasExistingBeatFiles(emptyScan, 2), true);
});

test('detectBeatModelNameFromFiles reads Beat Model from existing files and configFromDraftData persists custom beats', () => {
	assert.equal(detectBeatModelNameFromFiles(beatFiles), 'Save the Cat');
	assert.equal(detectBeatModelNameFromFiles([{ path: 'Book/Beats/a.md', frontmatter: { Order: 1 } }]), undefined);

	const draft = createEmptyDraft({ mode: 'create' });
	assert.deepEqual(draft.customBeats, []);
	assert.equal(draft.customBeatModelName, 'Custom');

	const config = configFromDraftData(null, [], 'custom', {}, {
		beatModelName: 'Mój model',
		customBeats: [{ name: 'Prolog', act: 1, purpose: 'Start' }],
	});
	assert.equal(config.beats_system, 'custom');
	assert.equal(config.beatModelName, 'Mój model');
	assert.deepEqual(config.customBeats, [{ name: 'Prolog', act: 1, purpose: 'Start' }]);
});
