import type {
	ArcElementDef,
	BeatDef,
	FieldMap,
	ProjectStructureSettings,
	StructurePresetDefinition,
	StructureProfile,
} from './StructureProfile';

export const DEFAULT_FIELD_MAP: FieldMap = {
	'Class': 'Class',
	'Beat Model': 'Beat Model',
	'Act': 'Act',
	'Range': 'Range',
	'Order': 'Order',
	'StoryTension': 'StoryTension',
	'StoryPacing': 'StoryPacing',
	'Purpose': 'Purpose',
	'Arc': 'Arc',
	'Character': 'Character',
	'Color': 'Color',
	'Lie': 'Lie',
	'Truth': 'Truth',
	'Want': 'Want',
	'Need': 'Need',
	'Ghost': 'Ghost',
	'LieActive': 'LieActive',
	'LieTested': 'LieTested',
	'TruthContact': 'TruthContact',
	'TruthAccepted': 'TruthAccepted',
};

export const SANDERSON_9_BEATS: BeatDef[] = [
	{ key: 'hook', name: 'Hook', act: 1, range: '0-10', purpose: 'Hook the reader and pull them in.', enabled: true, order: 1 },
	{ key: 'call', name: 'Call', act: 1, range: '10-20', purpose: 'The journey begins and the conflict is introduced.', enabled: true, order: 2 },
	{ key: 'new-world', name: 'New World', act: 1, range: '20-35', purpose: 'The protagonist enters a new reality with new rules.', enabled: true, order: 3 },
	{ key: 'threat', name: 'Threat', act: 2, range: '35-50', purpose: 'Pressure and conflict rise.', enabled: true, order: 4 },
	{ key: 'midpoint', name: 'Midpoint', act: 2, range: '50-60', purpose: 'A turning point where the truth is recognized.', enabled: true, order: 5 },
	{ key: 'escalation', name: 'Escalation', act: 2, range: '60-75', purpose: 'Stakes rise and action becomes necessary.', enabled: true, order: 6 },
	{ key: 'lowest-point', name: 'Lowest Point', act: 3, range: '75-85', purpose: 'A fall and loss of hope.', enabled: true, order: 7 },
	{ key: 'climax', name: 'Climax / Catharsis', act: 3, range: '85-92', purpose: 'The decisive confrontation and final choice.', enabled: true, order: 8 },
	{ key: 'resolution', name: 'Resolution — New Normal', act: 3, range: '92-100', purpose: 'Consequences, closure and transformation.', enabled: true, order: 9 },
];

export const SANDERSON_9_ARC_ELEMENTS: ArcElementDef[] = [
	{ key: 'lie', name: 'Lie', kind: 'text' },
	{ key: 'truth', name: 'Truth', kind: 'text' },
	{ key: 'want', name: 'Want', kind: 'text' },
	{ key: 'need', name: 'Need', kind: 'text' },
	{ key: 'ghost', name: 'Ghost', kind: 'anchor', multi: false },
	{ key: 'lieActive', name: 'Lie active', kind: 'anchor', multi: true },
	{ key: 'lieTested', name: 'Lie tested', kind: 'anchor', multi: true },
	{ key: 'truthContact', name: 'First contact with Truth', kind: 'anchor', multi: true },
	{ key: 'truthAccepted', name: 'Truth accepted', kind: 'anchor', multi: true },
];

export const SANDERSON_9_DEFAULT: StructurePresetDefinition = {
	id: 'sanderson-9',
	name: 'Sanderson — 9 points',
	version: 1,
	basedOn: 'sanderson-9',
	description: "A structure based on Sanderson's 9-point narrative: setup, rising conflict, midpoint, greatest fall and resolution.",
	acts: [
		{ id: 1, name: 'Act I' },
		{ id: 2, name: 'Act II' },
		{ id: 3, name: 'Act III' },
	],
	beats: SANDERSON_9_BEATS,
	arcElements: SANDERSON_9_ARC_ELEMENTS,
	fieldMap: DEFAULT_FIELD_MAP,
	folders: {
		beats: 'Beats',
		scenes: 'Scenes',
		arcs: 'Arcs',
		subplots: 'Subplots',
	},
	naming: {
		beatPattern: '{order} {name}',
		orderPadding: 2,
	},
};

export const EMPTY_STRUCTURE_PRESET: StructurePresetDefinition = {
	id: 'empty-structure',
	name: 'Empty',
	version: 1,
	basedOn: 'empty-structure',
	description: 'An empty project structure with no predefined beats. Build your own narrative path.',
	acts: [
		{ id: 1, name: 'Act I' },
		{ id: 2, name: 'Act II' },
		{ id: 3, name: 'Act III' },
	],
	beats: [],
	arcElements: [],
	fieldMap: DEFAULT_FIELD_MAP,
	folders: {
		beats: 'Beats',
		scenes: 'Scenes',
		arcs: 'Arcs',
		subplots: 'Subplots',
	},
	naming: {
		beatPattern: '{order} {name}',
		orderPadding: 2,
	},
};

export const ALL_STRUCTURE_PRESETS: StructurePresetDefinition[] = [
	SANDERSON_9_DEFAULT,
	EMPTY_STRUCTURE_PRESET,
];

export function cloneStructureProfile(profile: StructureProfile): StructureProfile {
	return JSON.parse(JSON.stringify(profile)) as StructureProfile;
}

export function createProfileFromPreset(preset: StructurePresetDefinition): StructureProfile {
	const base = cloneStructureProfile(preset);
	base.id = `${preset.id}-${Date.now().toString(36)}`;
	base.basedOn = preset.id;
	base.createdAt = Date.now();
	base.updatedAt = Date.now();
	base.beats = base.beats.map((beat, index) => ({
		...beat,
		key: beat.key ?? `beat-${index + 1}`,
		enabled: beat.enabled ?? true,
		order: beat.order ?? index + 1,
	}));
	return base;
}

export function createDefaultStructureSettings(): ProjectStructureSettings {
	const defaultProfile = createProfileFromPreset(SANDERSON_9_DEFAULT);
	return {
		profiles: [defaultProfile],
		activeProfileId: defaultProfile.id,
		storageMode: 'manifest',
	};
}
