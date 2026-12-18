export type ColumnStatus = 'approved' | 'proposed' | 'open';

/** Subcolumn definition with a stable slug and display label. */
export interface SubcolumnDef {
	slug: string;
	label: string;
}

/** Confidence and notes attached to a subcolumn definition. */
export interface ArcDefinitionMeta {
	/** approved | partial | proposed | open */
	status?: string;
	/** Open question / note for the definition. */
	notes?: string;
}

/**
 * Arc — a grid column tied to a character.
 * File in Arcs/ with Class: Arc.
 */
export interface Arc {
	/** Full vault file path. */
	filePath: string;
	/** Unique id (lowercase ASCII, hyphens instead of spaces). */
	id: string;
	/** Display name of the column; also matched to Scene subplot fields. */
	name: string;
	/** Wiki-link alias of the owner character, e.g. "Merharin". */
	owner?: string;
	/** Column color as #rrggbb. */
	color: string;
	/** Column order in the grid. */
	columnOrder: number;
	/**
	 * Subcolumn display names in grid order.
	 * Empty list = a single `arc_<id>` cell with no subcolumn.
	 */
	subcolumnNames: string[];
	/** Subcolumn definitions (`slug | Label`) in display order. */
	subcolumns?: SubcolumnDef[];
	/** Subcolumns hidden in the grid — beat values stay untouched. */
	hiddenSubcolumns?: string[];
	/** Hidden subcolumn slugs from `hidden_subcolumns`. */
	hiddenSubcolumnSlugs?: string[];
	/** Default subcolumn for entries added from the whole column. */
	defaultSubcolumnSlug?: string;
	status: ColumnStatus;
	/**
	 * Subcolumn definitions from the ## Definitions section of the arc file.
	 * Key = subcolumn name, value = definition text.
	 */
	definitions: Record<string, string>;
	/** Status and notes for definitions, keyed by subcolumn name. */
	definitionMeta?: Record<string, ArcDefinitionMeta>;
	/** Confidence of each aspect from `definition_status`. */
	definitionStatus?: Record<string, string>;
	/** Reflection of the aspect in the mirror arc (`mirror`). */
	mirror?: Record<string, string>;
	/** Open questions next to aspects (`notes`). */
	notes?: Record<string, string>;

	ghost?: string;
	lie?: string;
	truth?: string;
	want?: string;
	need?: string;
	flaws?: string;
	handicaps?: string;
	limitations?: string;
}
