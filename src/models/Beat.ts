import type { EntryConfidence } from './EntryConfidence';

export type BeatStatus = 'approved' | 'proposed' | 'open';

export type BeatSectionIssueKind =
	| 'unclosed-start'
	| 'orphan-end'
	| 'duplicate-section'
	| 'unknown-status-prefix';

export interface BeatSectionIssue {
	kind: BeatSectionIssueKind;
	sectionId: string;
	line: number;
	detail: string;
}

export interface BeatMappedAttribute {
	/** Column/attribute label (e.g. “Phase / Location”). */
	label: string;
	/** Raw frontmatter value text. */
	value: string;
	/** Source key in the beat frontmatter (for inline writes). */
	sourceKey: string;
	/** Whether to show as a separate column in the Beats table. */
	showInTable: boolean;
}

export interface Beat {
	/** Full vault file path. */
	filePath: string;
	/** Stable identifier stored in the beat frontmatter. */
	id: string;
	/** Display name (basename or title/name from frontmatter). */
	name: string;
	/** Act (Act field in frontmatter). */
	act: number;
	/** Order within the act (Order field). */
	order: number;
	/** Tension range, e.g. "0-8" (Range field). */
	range?: string;
	/** Narrative purpose of the beat (Purpose field). */
	purpose?: string;
	/** Narrative tension 1–10 (StoryTension). */
	tension?: number;
	/** Narrative pacing 1–10 (StoryPacing). */
	pacing?: number;
	/** POV character wiki-link alias, e.g. "Merharin". */
	pov?: string;
	/** Stakes 0–5. */
	stakes?: number;
	/** Beat status. Default 'open'. */
	status: BeatStatus;
	/** Arc axis positions keyed by arc id, integers in range -5..+5 (0 = turning point). */
	arcPositions?: Record<string, number>;
	/** Arc anchor keys keyed by arc id (keys from StructureProfile.arcElements). */
	arcAnchors?: Record<string, string[]>;
	/**
	 * Secret events — `secret_seed` / `secret_partial` /
	 * `secret_reveal` / `secret_undermine`. Each array holds secret ids
	 * (Secret file basename), extracted from [[Secrets/S1|S1]] → "S1".
	 */
	secretSeed: string[];
	secretPartial: string[];
	secretReveal: string[];
	secretUndermine: string[];
	/**
	 * Grid cells from beat body sections.
	 * Key = `<kind>_<ownerId>[_<subSlug>]`.
	 */
	cells: Record<string, string[]>;
	/** Entry confidence levels, keyed like `cells`. */
	entryStatuses: Record<string, EntryConfidence[]>;
	/** Section ids present in the note body (firefly:section markers). */
	bodySectionIds?: string[];
	/** Syntax issues found while parsing beat body sections. */
	sectionIssues?: BeatSectionIssue[];
	/** Row attributes mapped by `plotgrid_field_map` (`type: 'attribute'`). */
	mappedAttributes?: Record<string, BeatMappedAttribute>;
	/** Extra frontmatter fields not handled built-in (inspector). */
	extraFields?: Record<string, string>;
}
