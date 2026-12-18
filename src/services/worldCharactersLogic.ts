import type { Arc } from '../models/Arc';
import type { Character } from '../models/Character';
import {
	collectArcAspectNames,
	resolveArcFoundationValue,
} from './arcDefinitionLogic';

export interface CharactersFocusTarget {
	ownerName?: string;
	arcId?: string;
}

export type CharactersSelection =
	| { kind: 'character'; filePath: string; arcId?: string }
	| { kind: 'arc'; arcId: string };

/** Zwraca łuki przypisane do danej postaci przez pole `owner`. */
export function findCharacterOwnedArcs(
	character: Pick<Character, 'name'>,
	arcs: Arc[],
): Arc[] {
	const normName = character.name.trim().toLowerCase();
	if (!normName) return [];
	return arcs.filter(arc => arc.owner?.trim().toLowerCase() === normName);
}

/** Zwraca łuki, których `owner` nie odpowiada żadnej postaci z listy `characters`. */
export function findUnownedArcs(
	characters: Array<Pick<Character, 'name'>>,
	arcs: Arc[],
): Arc[] {
	const knownNames = new Set(
		characters
			.map(ch => ch.name.trim().toLowerCase())
			.filter(Boolean),
	);
	return arcs.filter(arc => {
		const owner = arc.owner?.trim().toLowerCase();
		return !owner || !knownNames.has(owner);
	});
}

/** Rozstrzyga początkowe zaznaczenie po nawigacji z PlotGrid → Arcs do Świat → Postacie. */
export function resolveCharactersFocus(
	characters: Character[],
	arcs: Arc[],
	focus?: CharactersFocusTarget | null,
): CharactersSelection | null {
	if (!focus) return null;

	const targetArc = focus.arcId
		? arcs.find(arc => arc.id === focus.arcId)
		: undefined;

	const candidateOwner = targetArc?.owner ?? focus.ownerName;
	if (candidateOwner) {
		const normOwner = candidateOwner.trim().toLowerCase();
		const matchedChar = characters.find(
			ch => ch.name.trim().toLowerCase() === normOwner,
		);
		if (matchedChar) {
			return {
				kind: 'character',
				filePath: matchedChar.filePath,
				...(targetArc ? { arcId: targetArc.id } : {}),
			};
		}
	}

	if (targetArc) {
		return { kind: 'arc', arcId: targetArc.id };
	}

	return null;
}

/** Maps an aspect confidence status string to its CSS class slug. */
export function statusClassSlug(status: string): string {
	const norm = status.trim().toLowerCase();
	if (norm === 'approved') return 'approved';
	if (norm === 'partial') return 'partial';
	if (norm === 'proposed') return 'proposed';
	return 'open';
}

/** Returns true if the arc contains open `[?]` questions or working notes in its definitions. */
export function arcHasOpenQuestions(arc: Arc): boolean {
	for (const sub of collectArcAspectNames(arc)) {
		const meta = arc.definitionMeta?.[sub];
		const note = meta?.notes ?? arc.notes?.[sub];
		const text = arc.definitions?.[sub] ?? resolveArcFoundationValue(arc, sub)?.value ?? '';
		if (note || text.includes('[?]')) return true;
	}
	return false;
}
