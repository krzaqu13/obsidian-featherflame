export const FEATHER_FLAME_MAIN_VIEW_TYPE = 'feather-flame-main';
export const FEATHER_FLAME_SIDEBAR_VIEW_TYPE = 'feather-flame-sidebar';
export const FEATHER_FLAME_INNER_SIDEBAR_VIEW_TYPE = FEATHER_FLAME_SIDEBAR_VIEW_TYPE;
export const FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE = FEATHER_FLAME_SIDEBAR_VIEW_TYPE;
export const FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE_LEGACY = 'feather-flame-file-browser';

export const FEATHER_FLAME_EVENT_AREA_CHANGED = 'feather-flame:area-changed';
export const FEATHER_FLAME_EVENT_TAB_CHANGED = 'feather-flame:tab-changed';
export const FEATHER_FLAME_EVENT_DATA_CHANGED = 'feather-flame:data-changed';
/** Selects a PlotGrid column from a file path. */
export const FEATHER_FLAME_EVENT_SELECT_COLUMN = 'feather-flame:select-column';
/** Notifies the left sidebar when Character Arc Studio data or selection changes. */
export const FEATHER_FLAME_EVENT_ARC_STUDIO_CHANGED = 'feather-flame:arc-studio-changed';
export const FEATHER_FLAME_PLOTGRID_DETAILS_VIEW_TYPE = 'feather-flame-plotgrid-details';

export type AreaId = 'home' | 'writing' | 'worldbuilding' | 'plotgrid' | 'connections' | 'dashboard';

export const AREA_ORDER: AreaId[] = [
	'home',
	'writing',
	'worldbuilding',
	'plotgrid',
	'connections',
	'dashboard',
];

export const TAB_FOLDER_MAP: Record<string, string[]> = {
	beats: ['Beats'],
	scenes: ['Scenes'],
	arcs: ['Arcs'],
	subplots: ['Subplots'],
	mechanics: ['Mechanics'],
	secrets: ['Secrets'],
	decisions: ['Decisions'],
	characters: ['Characters'],
	locations: ['Locations'],
	codex: ['Codex'],
};
