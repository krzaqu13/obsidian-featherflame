/**
 * Jeden rejestr zakładek PlotGridu.
 *
 * Przed 8.6 lista zakładek była kopiowana w PlotGridState, PlotGridHeader,
 * AreaRouter i w switchu kontrolera. Tutaj jest definicja kanoniczna —
 * zakładki własne obszaru (`area:<id>`) dochodzą z pliku książki.
 */

export type CorePlotGridTabId =
	| 'plotgrid'
	| 'beats'
	| 'scenes'
	| 'arcs'
	| 'subplots'
	| 'mechanics'
	| 'secrets'
	| 'characters'
	| 'decisions';

export type PlotGridTabId = CorePlotGridTabId | `area:${string}`;

/** Własny obszar zapisany w pliku książki (custom_areas + custom_area_*). */
export interface PlotGridCustomArea {
	id: string;
	name: string;
	folder: string;
	color?: string;
}

export interface PlotGridTabDef {
	id: PlotGridTabId;
	label: string;
	icon: string;
	color?: string;
	custom?: boolean;
}

export interface PrimaryActionCallbacks {
	onNewBeat?: () => void;
	onNewScene?: () => void;
	onNewArc?: () => void;
	onNewSubplot?: () => void;
	onNewMechanic?: () => void;
	onNewSecret?: () => void;
	onNewCharacter?: () => void;
	onNewDecision?: () => void;
}

export interface PrimaryActionSpec {
	label: string;
	run: (callbacks: PrimaryActionCallbacks) => void;
}

export const CORE_TAB_DEFS: PlotGridTabDef[] = [
	{ id: 'plotgrid',   label: 'PlotGrid',  icon: 'grid-3x3' },
	{ id: 'beats',      label: 'Beats',     icon: 'milestone' },
	{ id: 'scenes',     label: 'Scenes',    icon: 'clapperboard' },
	{ id: 'arcs',       label: 'Arcs',      icon: 'trending-up' },
	{ id: 'subplots',   label: 'Subplots',  icon: 'git-branch' },
	{ id: 'mechanics',  label: 'Mechanics', icon: 'sliders-horizontal' },
	{ id: 'secrets',    label: 'Secrets',   icon: 'key' },
	{ id: 'characters', label: 'Obsada',    icon: 'users' },
	{ id: 'decisions',  label: 'Decyzje',   icon: 'list' },
];

export const PRIMARY_ACTIONS: Partial<Record<CorePlotGridTabId, PrimaryActionSpec>> = {
	plotgrid:   { label: 'Nowy',         run: c => c.onNewBeat?.() },
	beats:      { label: 'Nowy beat',    run: c => c.onNewBeat?.() },
	scenes:     { label: 'Nowa scena',   run: c => c.onNewScene?.() },
	arcs:       { label: 'Nowy Arc',     run: c => c.onNewArc?.() },
	subplots:   { label: 'Nowy Subplot', run: c => c.onNewSubplot?.() },
	mechanics:  { label: 'Nowy Mechanic', run: c => c.onNewMechanic?.() },
	secrets:    { label: 'Nowy Secret',  run: c => c.onNewSecret?.() },
	characters: { label: 'Nowa postać',  run: c => c.onNewCharacter?.() },
	decisions:  { label: 'Nowa decyzja', run: c => c.onNewDecision?.() },
};

export function buildPlotGridTabs(areas: PlotGridCustomArea[] = []): PlotGridTabDef[] {
	return [
		...CORE_TAB_DEFS,
		...areas.map(area => ({
			id: toCustomTabId(area.id),
			label: area.name || area.id,
			icon: 'layout-dashboard',
			color: area.color,
			custom: true,
		})),
	];
}

export function toCustomTabId(areaId: string): `area:${string}` {
	return `area:${areaId}`;
}

export function fromCustomTabId(id: string): string | null {
	return id.startsWith('area:') ? id.slice('area:'.length) : null;
}

export function isCustomTabId(id: string): id is `area:${string}` {
	return id.startsWith('area:');
}

/** ID obszaru i nazwa folderu — małe litery ASCII, myślniki zamiast spacji. */
export function slugifyAreaName(name: string): string {
	return name
		.replace(/[Łł]/g, 'l')
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '') || 'obszar';
}
