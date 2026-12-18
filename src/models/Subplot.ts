import type { ColumnStatus, SubcolumnDef } from './Arc';

/**
 * Subplot — a plot thread without a character owner.
 * File in Subplots/ with Class: Subplot.
 */
export interface Subplot {
	filePath: string;
	id: string;
	name: string;
	color: string;
	columnOrder: number;
	/**
	 * Subcolumn display names (optional).
	 * Empty list = a single `subplot_<id>` cell.
	 */
	subcolumnNames: string[];
	subcolumns?: SubcolumnDef[];
	hiddenSubcolumns?: string[];
	hiddenSubcolumnSlugs?: string[];
	defaultSubcolumnSlug?: string;
	status: ColumnStatus;
	/** Short subplot description from the note body (first paragraph under frontmatter). */
	description: string;
}
