import type { FeatherFlameSettings } from '../settings';
import type { StructureProfile } from '../models/StructureProfile';

export interface DataJsonHygieneIssue {
	severity: 'warn' | 'info';
	path: string;
	detail: string;
	repairable: boolean;
}

export interface DataJsonHygienePlan {
	issues: DataJsonHygieneIssue[];
	repairCount: number;
}

function isMixedAlphabet(value: string): boolean {
	const hasLatin = /[A-Za-z\u00c0-\u024f]/.test(value);
	const hasCyrillic = /[\u0400-\u052f]/.test(value);
	const hasGreek = /[\u0370-\u03ff]/.test(value);
	return Number(hasLatin) + Number(hasCyrillic) + Number(hasGreek) > 1;
}

function profileContent(profile: StructureProfile): string {
	return JSON.stringify({
		name: profile.name,
		version: profile.version,
		acts: profile.acts,
		beats: profile.beats,
		arcElements: profile.arcElements,
		fieldMap: profile.fieldMap,
		folders: profile.folders,
		naming: profile.naming,
	});
}

function duplicateProfileGroups(profiles: StructureProfile[]): StructureProfile[][] {
	const groups = new Map<string, StructureProfile[]>();
	for (const profile of profiles) {
		const key = `${profile.basedOn}\u0000${profileContent(profile)}`;
		const group = groups.get(key) ?? [];
		group.push(profile);
		groups.set(key, group);
	}
	return Array.from(groups.values()).filter(group => group.length > 1);
}

function profileIssues(profile: StructureProfile, path: string): DataJsonHygieneIssue[] {
	const issues: DataJsonHygieneIssue[] = [];
	const beats = [...profile.beats].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
	const seenKeys = new Set<string>();
	const seenNames = new Set<string>();
	for (const [index, beat] of beats.entries()) {
		const key = beat.key?.trim().toLowerCase();
		const name = beat.name.trim().toLowerCase();
		if (!key) {
			issues.push({ severity: 'warn', path: `${path}.beats[${index}].key`, detail: 'Missing beat key.', repairable: false });
		} else if (seenKeys.has(key)) {
			issues.push({ severity: 'warn', path: `${path}.beats[${index}].key`, detail: `Duplicate beat key “${beat.key}”.`, repairable: false });
		}
		if (key) seenKeys.add(key);
		if (!name) {
			issues.push({ severity: 'warn', path: `${path}.beats[${index}].name`, detail: 'Beat name is empty.', repairable: false });
		} else if (seenNames.has(name)) {
			issues.push({ severity: 'warn', path: `${path}.beats[${index}].name`, detail: `Duplicate beat name “${beat.name}”.`, repairable: false });
		}
		if (name) seenNames.add(name);
		if ((beat.order ?? 0) !== index + 1) {
			issues.push({ severity: 'warn', path: `${path}.beats`, detail: `Order must be contiguous: expected ${index + 1}, found ${beat.order ?? 'missing'}.`, repairable: false });
			break;
		}
	}

	let previousAct = -Infinity;
	let previousRangeStart = -Infinity;
	let previousRangeEnd = -Infinity;
	for (const beat of beats) {
		const range = beat.range?.match(/^\s*(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)\s*%?\s*$/);
		const start = range ? Number(range[1]) : undefined;
		const end = range ? Number(range[2]) : undefined;
		if (
			beat.act < previousAct
			|| (start !== undefined && (start < previousRangeStart || end! < previousRangeEnd))
		) {
			issues.push({
				severity: 'warn',
				path: `${path}.beats`,
				detail: `Act and ranges do not increase together at beat “${beat.name}”.`,
				repairable: false,
			});
			break;
		}
		previousAct = beat.act;
		if (start !== undefined && end !== undefined) {
			previousRangeStart = start;
			previousRangeEnd = end;
		}
	}
	return issues;
}

function mismatchedPurpose(name: string, purpose: string): boolean {
	const beatName = name.toLowerCase();
	const description = purpose.toLowerCase();
	const resolution = /resolution|denouement|epilogue/.test(beatName);
	return resolution && /break(?:ing)? up|split(?:ting)? up|separat/.test(description);
}

export function buildDataJsonHygienePlan(settings: FeatherFlameSettings): DataJsonHygienePlan {
	const issues: DataJsonHygieneIssue[] = [];
	let repairCount = 0;
	for (const [stateId, state] of Object.entries(settings.plotGrid ?? {})) {
		for (const [index, column] of (state.columns ?? []).entries()) {
			for (const field of ['id', 'sourceKey'] as const) {
				const value = column[field];
				if (!value) continue;
				if (isMixedAlphabet(value)) {
					issues.push({
						severity: 'warn',
						path: `plotGrid.${stateId}.columns[${index}].${field}`,
						detail: `Value “${value}” mixes alphabets. Unicode normalization cannot safely replace homoglyphs.`,
						repairable: false,
					});
				}
				if (value !== value.normalize('NFC')) {
					issues.push({
						severity: 'info',
						path: `plotGrid.${stateId}.columns[${index}].${field}`,
						detail: 'Text is not normalized to Unicode NFC; will be fixed on confirm.',
						repairable: true,
					});
					repairCount++;
				}
			}
		}
	}

	const profiles = settings.projectStructure?.profiles ?? [];
	for (const group of duplicateProfileGroups(profiles)) {
		issues.push({
			severity: 'warn',
			path: 'projectStructure.profiles',
			detail: `Identical profiles “${group[0]?.name}” (${group.map(profile => profile.id).join(', ')}); can be merged on confirm.`,
			repairable: true,
		});
		repairCount += group.length - 1;
	}
	profiles.forEach((profile, index) => {
		issues.push(...profileIssues(profile, `projectStructure.profiles[${index}]`));
	});

	for (const [tabIndex, tab] of (settings.storyBeats?.loadedTabs ?? []).entries()) {
		for (const [beatIndex, beat] of tab.beats.entries()) {
			if (beat.purpose && mismatchedPurpose(beat.name, beat.purpose)) {
				issues.push({
					severity: 'warn',
					path: `storyBeats.loadedTabs[${tabIndex}].beats[${beatIndex}]`,
					detail: `Beat description “${beat.name}” may not match its purpose (“${beat.purpose}”). Review manually.`,
					repairable: false,
				});
			}
		}
	}

	return { issues, repairCount };
}

export function applySafeDataJsonRepairs(settings: FeatherFlameSettings): FeatherFlameSettings {
	const repaired = JSON.parse(JSON.stringify(settings)) as FeatherFlameSettings;
	for (const state of Object.values(repaired.plotGrid ?? {})) {
		for (const column of state.columns ?? []) {
			column.id = column.id.normalize('NFC');
			if (column.sourceKey) column.sourceKey = column.sourceKey.normalize('NFC');
		}
	}

	const structure = repaired.projectStructure;
	if (structure) {
		const groups = duplicateProfileGroups(structure.profiles);
		for (const group of groups) {
			const keep = group.find(profile => profile.id === structure.activeProfileId) ?? group[0];
			if (!keep) continue;
			const duplicateIds = new Set(group.filter(profile => profile !== keep).map(profile => profile.id));
			structure.profiles = structure.profiles.filter(profile => !duplicateIds.has(profile.id));
			if (structure.activeProfileId && duplicateIds.has(structure.activeProfileId)) {
				structure.activeProfileId = keep.id;
			}
		}
	}
	return repaired;
}
