import type { EntryConfidence } from './EntryConfidence';

/**
 * Secret — a narrative secret / reveal.
 * File in Secrets/ with Class: Secret.
 * File basename = secret id (e.g. "S1").
 */
export interface Secret {
	/** Full vault file path. */
	filePath: string;
	/** Secret id = file basename (e.g. "S1", "S3"). */
	id: string;
	/** Short secret title. */
	title: string;
	/** One sentence — what is true. Longer text lives in the note body. */
	truth: string;
	/** Character aliases who know the secret. */
	knownBy: string[];
	/**
	 * Alias of the beat that should hold the full reveal.
	 * E.g. "Climax 5" from [[Beats/Climax 5|Climax 5]].
	 */
	revealTarget?: string;
	/** Whether the secret is a twist. */
	twist: boolean;
	/**
	 * Whether a seed is required before the reveal.
	 * false = turns off the "reveal without seed" warning.
	 */
	seedRequired: boolean;
	/** Secret status: 'approved' | 'proposed' | 'open'. */
	status?: string;
	/** Reveal stage (e.g. "Rule", "Frame", "1".."6"). */
	stage?: string;
	/** Reader question that drives the reveal (`reader_question`). */
	readerQuestion?: string;
	/** How the reveal reaches the reader (`how`). */
	how?: string;
	/** Textual beat pointers from the secret file (e.g. "Hook, Calling, 8.01–12.01"). */
	beatRef?: string;
	/** Extra dimension notes (`dimension_notes`). */
	dimensionNotes?: string;
	/** Source confidence (`source_confidence`). */
	sourceConfidence?: EntryConfidence;
}

/** Kind of secret event on a beat. */
export type SecretEventKind = 'seed' | 'partial' | 'reveal' | 'undermine';

/** Single-letter event code on PlotGrid chips. */
export type SecretEventCode = 'S' | 'P' | 'R' | 'U';

export const SECRET_EVENT_LABELS: Record<SecretEventKind, string> = {
	seed: 'seed',
	partial: 'partial',
	reveal: 'full',
	undermine: 'undermine',
};

export const SECRET_EVENT_ORDER: SecretEventKind[] = ['seed', 'partial', 'reveal', 'undermine'];

export const SECRET_EVENT_CODES: Record<SecretEventKind, SecretEventCode> = {
	seed: 'S',
	partial: 'P',
	reveal: 'R',
	undermine: 'U',
};

export const SECRET_EVENT_CHIP_LABELS: Record<SecretEventKind, string> = {
	seed: 'Seed',
	partial: 'Partial',
	reveal: 'Full',
	undermine: 'Undermine',
};
