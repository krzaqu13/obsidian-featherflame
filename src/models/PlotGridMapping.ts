import type { SecretEventKind } from './Secret';

/**
 * Maps an arbitrary beat frontmatter field onto a PlotGrid element.
 *
 * User files are the source of truth — field names are not imposed.
 * The user points at a field (`source`) and says where its value goes (`target`).
 */
export type PlotGridMappingType = 'cell' | 'secret' | 'attribute' | 'ignore';

/** Column type when `target` has no prefix yet. */
export type PlotGridColumnType = 'arc' | 'subplot' | 'mechanic';

/** How to interpret multiline text when mapping onto a cell. */
export type PlotGridTextMode = 'lines' | 'block';

export interface PlotGridFieldMapping {
	/** Frontmatter key in Beat files (data source). */
	source: string;
	/** What to do with the value: cell, secret event, beat attribute, or ignore. */
	type: PlotGridMappingType;
	/**
	 * Target. For `cell`: full cell key (`arc_merharin`, `mechanic_isolation`)
	 * or just the column id — then `columnType` is used. For `secret`: secret id.
	 * For `attribute`: attribute id/label (defaults to `source`).
	 */
	target: string;
	/** Optional subcolumn — appended to the cell key as `_<name>`. */
	subcolumn?: string;
	/** Column prefix when `target` has none. Default `mechanic`. */
	columnType?: PlotGridColumnType;
	/** Secret event kind — required when `type: 'secret'`. */
	event?: SecretEventKind;
	/** Label shown in the mapping editor, Beats table and inspector. */
	label?: string;
	/** `'lines'` splits on newlines into separate entries; `'block'` keeps one entry. */
	textMode?: PlotGridTextMode;
	/** For `type: 'attribute'`: show as a column in the Beats table (default true). */
	showInTable?: boolean;
}

/** Read options passed to `PlotGridReader`. */
export interface PlotGridReaderOptions {
	/** Role folders from the book file (`folder_<role>`) as paths relative to the root. */
	folders?: Partial<Record<string, string[]>>;
	/** System field mapping (from `field_map_<Field>`) onto user keys. */
	systemFieldMap?: Record<string, string>;
	/** Beat field mappings onto cells, attributes and secrets. */
	fieldMappings?: PlotGridFieldMapping[];
}

/** Beat frontmatter keys we do not suggest for mapping. */
export const BEAT_STRUCTURAL_KEYS = new Set([
	'class', 'id', 'title', 'name', 'order', 'act', 'range', 'purpose',
	'storytension', 'storypacing', 'pov', 'stakes', 'status',
	'secret_seed', 'secret_partial', 'secret_reveal', 'secret_undermine',
	'arc_positions', 'arc_anchors',
]);
