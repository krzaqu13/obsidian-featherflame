import { plural } from '../../i18n';
import type { Beat } from '../../models/Beat';
import type { Arc } from '../../models/Arc';
import type { Subplot } from '../../models/Subplot';
import type { Mechanic } from '../../models/Mechanic';
import type { Secret } from '../../models/Secret';
import type { Scene } from '../../models/Scene';
import type { Character } from '../../models/Character';
import type { Decision } from '../../models/Decision';
import { cellValue, columnSubcolumns, visibleColumnSubcolumns } from '../../services/PlotGridReader';
import { buildSectionId } from '../../services/beatSectionsLogic';
import type { PlotGridFieldMapping } from '../../models/PlotGridMapping';
import { resolveArcFoundationValue } from '../../services/arcDefinitionLogic';
import { resolveSecretReferencedBeatPaths } from '../../services/secretMatchingLogic';
import {
	findDecisionById,
	findDecisionDependencyCycles,
} from '../../services/openQuestionsLogic';

export interface ValidationIssue {
	severity: 'warn' | 'info';
	title: string;
	detail: string;
	/** File path or pattern (for display). */
	source: string;
}

export interface ValidationResult {
	issues: ValidationIssue[];
	/** Short descriptions of rules that passed. */
	ok: Array<{ title: string; detail: string }>;
}

type AnyColumn = Arc | Subplot | Mechanic;

/** Returns all unique secret IDs referenced in beats. */
function allSecretIds(beats: readonly Beat[]): Set<string> {
	const ids = new Set<string>();
	for (const b of beats) {
		for (const id of [
			...b.secretSeed,
			...b.secretPartial,
			...b.secretReveal,
			...b.secretUndermine,
		]) {
			if (id) ids.add(id);
		}
	}
	return ids;
}

/**
 * Returns the list of secret event kinds in the given beat.
 */
function kindsOfSecret(beat: Beat, secretId: string): string[] {
	const kinds: string[] = [];
	if (beat.secretSeed.includes(secretId))      kinds.push('seed');
	if (beat.secretPartial.includes(secretId))   kinds.push('partial');
	if (beat.secretReveal.includes(secretId))    kinds.push('reveal');
	if (beat.secretUndermine.includes(secretId)) kinds.push('undermine');
	return kinds;
}

/**
 * PlotGrid Validator.
 */
export function validatePlotGrid(
	beats: readonly Beat[],
	arcs: readonly Arc[],
	subplots: readonly Subplot[],
	mechanics: readonly Mechanic[],
	secrets: readonly Secret[],
	scenes: readonly Scene[],
	mappings: readonly PlotGridFieldMapping[] = [],
	characters: readonly Character[] = [],
	decisions: readonly Decision[] = [],
): ValidationResult {
	const issues: ValidationIssue[] = [];
	const ok: Array<{ title: string; detail: string }> = [];

	const secretById = new Map(secrets.map(s => [s.id, s]));
	const beatByName = new Map(beats.map(b => [b.name, b]));

	// Set of valid section IDs (with slugs) → used by V8
	const validSectionIds = new Set<string>();
	const validOwnerBaseIds = new Set<string>();
	for (const arc of arcs) {
		const subs = columnSubcolumns(arc);
		const baseId = buildSectionId('arc', arc.id, null);
		validOwnerBaseIds.add(baseId);
		if (subs.length === 0) validSectionIds.add(baseId);
		for (const sub of subs) {
			validSectionIds.add(buildSectionId('arc', arc.id, sub.slug));
		}
	}
	for (const sub of subplots) {
		const subs = columnSubcolumns(sub);
		const baseId = buildSectionId('subplot', sub.id, null);
		validOwnerBaseIds.add(baseId);
		if (subs.length === 0) validSectionIds.add(baseId);
		for (const s of subs) {
			validSectionIds.add(buildSectionId('subplot', sub.id, s.slug));
		}
	}
	for (const mech of mechanics) {
		const subs = columnSubcolumns(mech);
		const baseId = buildSectionId('mechanic', mech.id, null);
		validOwnerBaseIds.add(baseId);
		if (subs.length === 0) validSectionIds.add(baseId);
		for (const m of subs) {
			validSectionIds.add(buildSectionId('mechanic', mech.id, m.slug));
		}
	}

	// ---- Secret validations ------------------------------------------------

	const referencedIds = allSecretIds(beats);

	// V1: Secret referenced in secret_* without a Secret file
	const secretsWithoutFile: string[] = [];
	for (const id of referencedIds) {
		if (!secretById.has(id)) {
			secretsWithoutFile.push(id);
			const where = beats
				.filter(b => kindsOfSecret(b, id).length > 0)
				.map(b => `${b.name} (${kindsOfSecret(b, id).join(', ')})`)
				.join('; ');
			issues.push({
				severity: 'warn',
				title: `Missing secret file: ${id}`,
				detail: `Referenced by: ${where}. Without the file there is no truth, known-by list or reveal target.`,
				source: `Secrets/${id}.md`,
			});
		}
	}
	if (secretsWithoutFile.length === 0) {
		ok.push({
			title: 'All secrets have a file',
			detail: 'Every id in secret_* matches a file in Secrets/.',
		});
	}

	// V2: reveal_target is required and must point to an existing beat
	for (const s of secrets) {
		if (!s.revealTarget) {
			issues.push({
				severity: s.sourceConfidence === 'open' ? 'info' : 'warn',
				title: `Missing reveal beat: ${s.id}`,
				detail: 'The secret has no reveal_target.',
				source: s.filePath,
			});
		} else if (!beatByName.has(s.revealTarget)) {
			issues.push({
				severity: 'warn',
				title: `Reveal target is not a beat: ${s.id}`,
				detail: `reveal_target points to “${s.revealTarget}”, but there is no such beat.`,
				source: s.filePath,
			});
		}
	}

	// D1-D4: decision dependency and status consistency
	const looksLikeDecisionId = (value: string): boolean =>
		/^#?\d+(?:\.\d+)?$/.test(value.trim()) || /^D\d+$/i.test(value.trim());
	for (const decision of decisions) {
		for (const id of [...decision.dependsOn, ...decision.supersedes]) {
			if (!findDecisionById(decisions, id)) {
				issues.push({
					severity: 'warn',
					title: `No decision with id ${id}`,
					detail: `Decision #${decision.id} refers to a missing decision in its dependency or supersedes field.`,
					source: decision.filePath,
				});
			}
		}
		for (const id of decision.unlocks.filter(looksLikeDecisionId)) {
			if (!findDecisionById(decisions, id)) {
				issues.push({
					severity: 'warn',
					title: `No unlocked decision with id ${id}`,
					detail: `Decision #${decision.id} points to a missing decision in its unlocks field.`,
					source: decision.filePath,
				});
			}
		}
		if (decision.status === 'resolved') {
			for (const id of decision.dependsOn) {
				const dependency = findDecisionById(decisions, id);
				if (dependency && dependency.status !== 'resolved') {
					issues.push({
						severity: 'warn',
						title: `Resolved decision depends on an open one: ${decision.id}`,
						detail: `Decision #${decision.id} is resolved, but dependency #${dependency.id} has status ${dependency.status}.`,
						source: decision.filePath,
					});
				}
			}
		}
		if (decision.status === 'open') {
			for (const dependent of decisions) {
				if (dependent.status !== 'resolved') continue;
				if (dependent.dependsOn.some(id => findDecisionById(decisions, id)?.id === decision.id)) {
					issues.push({
						severity: 'warn',
						title: `Open decision has a resolved dependent: ${decision.id}`,
						detail: `Decision #${dependent.id} is resolved although it depends on open decision #${decision.id}.`,
						source: decision.filePath,
					});
				}
			}
		}
	}
	for (const cycle of findDecisionDependencyCycles(decisions)) {
		issues.push({
			severity: 'warn',
			title: `Decision dependency cycle: ${cycle.join(' → ')}`,
			detail: 'Remove at least one dependency from this cycle.',
			source: 'Decisions/*.md',
		});
	}

	// V3: Secret without a full reveal
	for (const s of secrets) {
		const hasFull = beats.some(b => b.secretReveal.includes(s.id));
		if (!hasFull) {
			const refPaths = resolveSecretReferencedBeatPaths(s, beats);
			const isDraftOrRef = s.sourceConfidence === 'open' || refPaths.size > 0;
			issues.push({
				severity: isDraftOrRef ? 'info' : 'warn',
				title: `Missing full reveal: ${s.id}`,
				detail: refPaths.size > 0
					? 'The secret points to beats via beats/reveal_target, but no beat has a secret_reveal marker yet.'
					: 'The secret has a file, but no beat has a secret_reveal marker.',
				source: s.filePath,
			});
		}
	}

	// V4: Full reveal without an earlier seed
	for (const s of secrets) {
		if (!s.seedRequired) continue;
		const revealBeat = beats.find(b => b.secretReveal.includes(s.id))
			?? (s.revealTarget ? beatByName.get(s.revealTarget) : undefined);
		if (!revealBeat) continue;
		const seeded = beats.some(
			b => b.order <= revealBeat.order && b.secretSeed.includes(s.id),
		);
		if (!seeded) {
			issues.push({
				severity: 'warn',
				title: `Full reveal without a seed: ${s.id}`,
				detail: `Reveal beat “${revealBeat.name}” has no earlier seed. If this is intended, set seed_required: false in the secret file.`,
				source: revealBeat.filePath,
			});
		}
	}

	// V5: Multiple full reveals in a single beat
	for (const b of beats) {
		if (b.secretReveal.length > 1) {
			issues.push({
				severity: 'warn',
				title: `Several full reveals in one beat: ${b.name}`,
				detail: `${plural(b.secretReveal.length, 'full reveal')} (${b.secretReveal.join(', ')}). Rule “one reveal at a time” — consider splitting into more beats.`,
				source: b.filePath,
			});
		}
	}

	// V6: Full reveal before reveal_target
	for (const s of secrets) {
		if (!s.revealTarget) continue;
		const targetBeat = beatByName.get(s.revealTarget);
		if (!targetBeat) continue;
		const fullBeat = beats.find(b => b.secretReveal.includes(s.id));
		if (fullBeat && fullBeat.order < targetBeat.order) {
			issues.push({
				severity: 'warn',
				title: `Full reveal before target: ${s.id}`,
				detail: `Full reveal in “${fullBeat.name}” (Order ${fullBeat.order}), but reveal_target is “${s.revealTarget}” (Order ${targetBeat.order}).`,
				source: s.filePath,
			});
		}
	}

	// ---- Column validations ------------------------------------------------

	// V7: Empty subcolumn (declared, but no beat has entries)
	for (const arc of arcs) {
		const visible = visibleColumnSubcolumns(arc);
		const subs = visible.length > 0 ? visible : [null];
		for (const sub of subs) {
			const filled = beats.some(b => cellValue(b, arc.id, sub?.slug ?? null, 'arc').length > 0);
			if (!filled) {
				issues.push({
					severity: 'info',
					title: `Empty column: ${sub?.label ?? arc.name}`,
					detail: `The column exists (${sub ? `subcolumn in arc “${arc.name}”` : `arc “${arc.name}”`}), but no beat has content in it.`,
					source: arc.filePath,
				});
			}
		}
	}
	for (const sub of subplots) {
		const visible = visibleColumnSubcolumns(sub);
		const subs = visible.length > 0 ? visible : [null];
		for (const s of subs) {
			const filled = beats.some(b => cellValue(b, sub.id, s?.slug ?? null, 'subplot').length > 0);
			if (!filled) {
				issues.push({
					severity: 'info',
					title: `Empty column: ${s?.label ?? sub.name}`,
					detail: `Subplot “${sub.name}” has no content in any beat.`,
					source: sub.filePath,
				});
			}
		}
	}

	// V8: Section marker validation in beat bodies
	const unknownIds: string[] = [];
	for (const b of beats) {
		for (const issue of b.sectionIssues ?? []) {
			if (issue.kind === 'unclosed-start' || issue.kind === 'orphan-end') {
				issues.push({
					severity: 'warn',
					title: `Broken section marker in beat: ${b.name}`,
					detail: `${issue.detail} (line ${issue.line}). Run the “Fill in beat sections” command.`,
					source: b.filePath,
				});
			} else if (issue.kind === 'duplicate-section') {
				issues.push({
					severity: 'warn',
					title: `Duplicate section in beat: ${b.name}`,
					detail: `${issue.detail} (line ${issue.line}).`,
					source: b.filePath,
				});
			} else if (issue.kind === 'unknown-status-prefix') {
				issues.push({
					severity: 'info',
					title: `Unknown status prefix in beat: ${b.name}`,
					detail: `${issue.detail} (line ${issue.line}).`,
					source: b.filePath,
				});
			}
		}

		for (const secId of b.bodySectionIds ?? []) {
			if (validSectionIds.has(secId)) continue;
			if (validOwnerBaseIds.has(secId) && (b.cells[secId]?.length ?? 0) > 0) continue;
			if (!unknownIds.includes(secId)) unknownIds.push(secId);
			issues.push({
				severity: 'warn',
				title: `Unknown section identifier: ${secId}`,
				detail: `Beat “${b.name}” contains section ${secId}, which matches no column or subcolumn.`,
				source: b.filePath,
			});
		}
	}
	if (unknownIds.length === 0) {
		ok.push({
			title: 'Unknown cell sections: 0',
			detail: 'Every section in beats matches a column or subcolumn in the owner file.',
		});
	}

	// V9: Scene with Subplot not matching any Arc/Subplot name
	const knownNames = new Set([
		...arcs.map(a => a.name),
		...subplots.map(s => s.name),
	]);
	const badSceneSubplots: string[] = [];
	for (const scene of scenes) {
		for (const sp of (scene.subplots ?? [])) {
			if (!knownNames.has(sp)) {
				badSceneSubplots.push(`${scene.title}: “${sp}”`);
				issues.push({
					severity: 'warn',
					title: `Scene with unknown Subplot: ${scene.title}`,
					detail: `Subplot value “${sp}” matches no name field in Arc/Subplot files.`,
					source: scene.filePath,
				});
			}
		}
	}
	if (badSceneSubplots.length === 0 && scenes.length > 0) {
		ok.push({
			title: 'Scenes: Subplot fields match',
			detail: 'All Subplot values in scenes match arc or subplot names.',
		});
	}

	// V11: Beats without StoryTension
	const missingTension = beats.filter(b => b.tension == null).length;
	if (missingTension > 0) {
		issues.push({
			severity: 'info',
			title: `Missing StoryTension in ${missingTension} of ${plural(beats.length, 'beat')}`,
			detail: "The tension chart's Y axis has data only for beats with StoryTension.",
			source: 'Beats/*.md',
		});
	} else if (beats.length > 0) {
		ok.push({
			title: 'Tension: all beats filled in',
			detail: 'Every beat has a StoryTension value.',
		});
	}

	// V12: duplicate field mappings
	const seenSources = new Set<string>();
	const duplicatedSources = new Set<string>();
	for (const mapping of mappings) {
		const key = mapping.source.toLowerCase();
		if (seenSources.has(key)) duplicatedSources.add(key);
		seenSources.add(key);
	}
	if (duplicatedSources.size > 0) {
		issues.push({
			severity: 'warn',
			title: 'Duplicate field mappings',
			detail: `Fields mapped more than once: ${[...duplicatedSources].join(', ')}. The value goes to every target.`,
			source: 'Class: Book → plotgrid_field_map',
		});
	}

	// V13: Arc subcolumn without its own definition
	const missingDefinitions: string[] = [];
	for (const arc of arcs) {
		for (const sub of arc.subcolumnNames) {
			if (arc.hiddenSubcolumns?.includes(sub)) continue;
			const hasDef = Boolean(arc.definitions?.[sub]?.trim());
			const hasFoundation = Boolean(resolveArcFoundationValue(arc, sub));
			if (!hasDef && !hasFoundation) missingDefinitions.push(`${arc.name} → ${sub}`);
		}
	}
	if (missingDefinitions.length > 0) {
		issues.push({
			severity: 'info',
			title: `Missing definition for ${plural(missingDefinitions.length, 'subcolumn')}`,
			detail: missingDefinitions.slice(0, 6).join('; '),
			source: 'Arcs/*.md',
		});
	} else if (arcs.length > 0) {
		ok.push({
			title: 'Subcolumn definitions: complete',
			detail: 'Every visible arc subcolumn has its own definition.',
		});
	}

	// V14: Arc owners (Arc.owner) in cast (Class: Character)
	if (characters.length > 0) {
		const charNames = new Set(characters.map(c => c.name.trim().toLowerCase()));
		const charIds = new Set(characters.map(c => c.id.trim().toLowerCase()));
		for (const arc of arcs) {
			if (!arc.owner) continue;
			const ownerNorm = arc.owner.trim().toLowerCase();
			if (!charNames.has(ownerNorm) && !charIds.has(ownerNorm)) {
				issues.push({
					severity: 'info',
					title: `Arc owner not in cast: ${arc.owner}`,
					detail: `Arc “${arc.name}” points to “${arc.owner}”, but there is no matching Class: Character file.`,
					source: arc.filePath,
				});
			}
		}
	}

	return { issues, ok };
}
