export const FEATHER_FLAME_MAIN_VIEW_TYPE = 'feather-flame-main';
export const FEATHER_FLAME_SIDEBAR_VIEW_TYPE = 'feather-flame-sidebar';
export const FEATHER_FLAME_INNER_SIDEBAR_VIEW_TYPE = FEATHER_FLAME_SIDEBAR_VIEW_TYPE;
export const FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE = FEATHER_FLAME_SIDEBAR_VIEW_TYPE;
export const FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE_LEGACY = 'feather-flame-file-browser';

export const FEATHER_FLAME_EVENT_AREA_CHANGED = 'feather-flame:area-changed';
export const FEATHER_FLAME_EVENT_TAB_CHANGED = 'feather-flame:tab-changed';
export const FEATHER_FLAME_EVENT_DATA_CHANGED = 'feather-flame:data-changed';
/** Wybiera kolumnę PlotGridu na podstawie ścieżki pliku (zamiast starego ff-pg-sidebar). */
export const FEATHER_FLAME_EVENT_SELECT_COLUMN = 'feather-flame:select-column';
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
	beats: ['Beats', 'beaty', 'rytm'],
	scenes: ['Scenes', 'sceny', 'rozdzialy', 'rozdziały'],
	arcs: ['Arcs', 'arcy', 'watki postaci', 'wątki postaci'],
	subplots: ['Subplots', 'subploty', 'watki', 'wątki'],
	mechanics: ['Mechanics', 'mechaniki'],
	secrets: ['Secrets', 'sekrety', 'tajemnice'],
	decisions: ['Decyzje', 'decisions', 'decyzje'],
	characters: ['Characters', 'postacie', 'postaci', 'bohaterowie'],
	locations: ['Locations', 'miejsca', 'lokacje'],
	codex: ['Codex', 'kodeks', 'encyklopedia', 'lore'],
};
