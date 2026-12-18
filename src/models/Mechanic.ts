import type { SubcolumnDef } from './Arc';

/**
 * Mechanic — a technical (non-story) column.
 * File in Mechanics/ with Class: Mechanic.
 * Cell keys: `mechanic_<id>[_<subcolumn>]`.
 */
export interface Mechanic {
	filePath: string;
	id: string;
	name: string;
	color: string;
	columnOrder: number;
	subcolumnNames?: string[];
	subcolumns?: SubcolumnDef[];
	hiddenSubcolumns?: string[];
	hiddenSubcolumnSlugs?: string[];
	defaultSubcolumnSlug?: string;
}
