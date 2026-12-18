import type { EntryConfidence } from './EntryConfidence';

/**
 * Character — a person or group from the Cast sheet.
 * File in Characters/ with Class: Character.
 */
export interface Character {
	filePath: string;
	id: string;
	name: string;
	/** Approved or working facts (`approved_facts`). */
	approvedFacts?: string;
	/** Open questions / gaps (`open_questions`). */
	openQuestions?: string;
	/** Source confidence (`source_confidence`). */
	sourceConfidence?: EntryConfidence;
	/** Character roles in arcs (all `arc_role_<id>` keys). */
	arcRoles: Record<string, string>;
}
