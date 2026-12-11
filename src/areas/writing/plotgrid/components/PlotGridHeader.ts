import { Menu, setIcon } from 'obsidian';
import type { PlotGridState, PlotGridTabId } from '../state/PlotGridState';
import type { FeatherFlameProject } from '../../../../models/Project';

export interface PlotGridHeaderCallbacks {
	onTabChange: (tabId: PlotGridTabId) => void;
	onRescan: () => void;
	onFilterColumns: (anchorEl: HTMLElement) => void;
	onNewBeat?: () => void;
	onNewScene?: () => void;
	onNewArc?: () => void;
	onNewSubplot?: () => void;
	onNewMechanic?: () => void;
	onNewSecret?: () => void;
	onNewCharacter?: () => void;
	onAddColumn?: () => void;
	onNewDecision?: () => void;
	/** Edytor mapowania pól książki na siatkę. */
	onMapFields?: () => void;
	/** Narzędzie migracji „Napraw strukturę". */
	onFixStructure?: () => void;
	onZoomIn?: () => void;
	onZoomOut?: () => void;
	onResetZoom?: () => void;
}

const TAB_DEFS: Array<{ id: PlotGridTabId; label: string; icon: string }> = [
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

interface PrimaryActionSpec {
	label: string;
	run: (callbacks: PlotGridHeaderCallbacks) => void;
}

const PRIMARY_ACTIONS: Record<PlotGridTabId, PrimaryActionSpec> = {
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

function showOptionsMenu(
	event: MouseEvent,
	anchorEl: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridHeaderCallbacks,
): void {
	const menu = new Menu();

	if (state.activeTab === 'plotgrid') {
		menu.addItem(item => {
			item.setTitle('+ Kolumna...')
				.setIcon('plus')
				.onClick(() => callbacks.onAddColumn?.());
		});
		menu.addItem(item => {
			item.setTitle('Widoczność kolumn...')
				.setIcon('columns')
				.onClick(() => callbacks.onFilterColumns(anchorEl));
		});
	}

	if (state.activeTab === 'plotgrid' || state.activeTab === 'beats' || state.activeTab === 'arcs') {
		menu.addItem(item => {
			item.setTitle('Mapowanie pól...')
				.setIcon('waypoints')
				.onClick(() => callbacks.onMapFields?.());
		});
	}

	if (callbacks.onFixStructure) {
		menu.addItem(item => {
			item.setTitle('Napraw strukturę...')
				.setIcon('wrench')
				.onClick(() => callbacks.onFixStructure?.());
		});
	}

	menu.addItem(item => {
		item.setTitle('Skanuj ponownie')
			.setIcon('refresh-cw')
			.onClick(() => callbacks.onRescan());
	});

	if (callbacks.onZoomIn || callbacks.onZoomOut || callbacks.onResetZoom) {
		const zoomPct = Math.round(state.getZoom() * 100);
		menu.addSeparator();
		if (callbacks.onZoomIn) {
			menu.addItem(item => {
				item.setTitle('Powiększ siatkę')
					.setIcon('zoom-in')
					.onClick(() => callbacks.onZoomIn?.());
			});
		}
		if (callbacks.onZoomOut) {
			menu.addItem(item => {
				item.setTitle('Pomniejsz siatkę')
					.setIcon('zoom-out')
					.onClick(() => callbacks.onZoomOut?.());
			});
		}
		if (callbacks.onResetZoom && zoomPct !== 100) {
			menu.addItem(item => {
				item.setTitle(`Resetuj zoom (${zoomPct}%)`)
					.setIcon('maximize-2')
					.onClick(() => callbacks.onResetZoom?.());
			});
		}
	}

	menu.showAtMouseEvent(event);
}

function showCreateMenu(event: MouseEvent, callbacks: PlotGridHeaderCallbacks): void {
	const menu = new Menu();
	menu.addItem(item => {
		item.setTitle('Nowa kolumna...')
			.setIcon('columns')
			.onClick(() => callbacks.onAddColumn?.());
	});
	menu.addSeparator();
	const entities: Array<{ title: string; icon: string; run: () => void }> = [
		{ title: 'Nowy Beat',     icon: 'milestone',          run: () => callbacks.onNewBeat?.() },
		{ title: 'Nowa Scena',    icon: 'clapperboard',       run: () => callbacks.onNewScene?.() },
		{ title: 'Nowy Arc',      icon: 'trending-up',        run: () => callbacks.onNewArc?.() },
		{ title: 'Nowy Subplot',  icon: 'git-branch',         run: () => callbacks.onNewSubplot?.() },
		{ title: 'Nowy Mechanic', icon: 'sliders-horizontal', run: () => callbacks.onNewMechanic?.() },
		{ title: 'Nowy Secret',   icon: 'key',                run: () => callbacks.onNewSecret?.() },
		{ title: 'Nowa Postać',   icon: 'users',              run: () => callbacks.onNewCharacter?.() },
		{ title: 'Nowa Decyzja',  icon: 'list',               run: () => callbacks.onNewDecision?.() },
	];
	for (const entry of entities) {
		menu.addItem(item => {
			item.setTitle(entry.title)
				.setIcon(entry.icon)
				.onClick(entry.run);
		});
	}
	menu.showAtMouseEvent(event);
}

/**
 * Buduje kontrolki akcji i dropdown menu po prawej stronie nad tabelą (styl Notion).
 */
export function renderPlotGridTopbarControls(
	rightCol: HTMLElement,
	state: PlotGridState,
	project: FeatherFlameProject,
	callbacks: PlotGridHeaderCallbacks,
): void {
	if (state.activeTab === 'beats') {
		const beatModelName = project.beatModelName ?? 'Hero\'s Journey';
		rightCol.createDiv({
			cls: 'ff-pg-pill-btn is-static ff-pg-header-meta-pill',
			text: `Szablon: ${beatModelName}`,
		});
	}

	const iconsRow = rightCol.createDiv('ff-pg-toolbar-icons');

	if (state.activeTab === 'plotgrid') {
		const hasHidden = state.hiddenCols.size > 0 || state.hiddenSecrets;
		const filterBtn = iconsRow.createEl('button', {
			cls: `ff-pg-icon-btn${hasHidden ? ' is-active' : ''}`,
			attr: {
				type: 'button',
				'aria-label': 'Widoczność kolumn',
				title: 'Widoczność kolumn',
			},
		});
		setIcon(filterBtn, 'list-filter');
		filterBtn.addEventListener('click', () => callbacks.onFilterColumns(filterBtn));
	}

	if (state.activeTab === 'plotgrid' || state.activeTab === 'beats' || state.activeTab === 'arcs') {
		const mapBtn = iconsRow.createEl('button', {
			cls: 'ff-pg-icon-btn',
			attr: {
				type: 'button',
				'aria-label': 'Mapowanie pól',
				title: 'Mapowanie pól książki',
			},
		});
		setIcon(mapBtn, 'waypoints');
		mapBtn.addEventListener('click', () => callbacks.onMapFields?.());
	}

	const rescanBtn = iconsRow.createEl('button', {
		cls: 'ff-pg-icon-btn',
		attr: {
			type: 'button',
			'aria-label': 'Skanuj ponownie',
			title: 'Skanuj ponownie pliki książki',
		},
	});
	setIcon(rescanBtn, 'refresh-cw');
	rescanBtn.addEventListener('click', () => callbacks.onRescan());

	const optionsBtn = iconsRow.createEl('button', {
		cls: 'ff-pg-icon-btn',
		attr: {
			type: 'button',
			'aria-label': 'Opcje widoku',
			title: 'Opcje widoku (dropdown)',
		},
	});
	setIcon(optionsBtn, 'sliders-horizontal');
	optionsBtn.addEventListener('click', (e: MouseEvent) => {
		showOptionsMenu(e, optionsBtn, state, callbacks);
	});

	// Niebieski przycisk split z dropdownem (styl Notion „New ▾")
	const primarySpec = PRIMARY_ACTIONS[state.activeTab] ?? PRIMARY_ACTIONS.plotgrid;
	const splitWrap = rightCol.createDiv('ff-pg-new-split-btn');
	const primaryBtn = splitWrap.createEl('button', {
		cls: 'ff-pg-new-primary-btn',
		text: primarySpec.label,
		attr: { type: 'button' },
	});
	primaryBtn.addEventListener('click', () => primarySpec.run(callbacks));

	const caretBtn = splitWrap.createEl('button', {
		cls: 'ff-pg-new-caret-btn',
		attr: {
			type: 'button',
			'aria-label': 'Więcej opcji tworzenia',
			title: 'Utwórz nowy element lub kolumnę',
		},
	});
	setIcon(caretBtn, 'chevron-down');
	caretBtn.addEventListener('click', (e: MouseEvent) => {
		e.stopPropagation();
		showCreateMenu(e, callbacks);
	});
}

/**
 * Nagłówek PlotGridu nad tabelą: zakładki w stylu pigułek po lewej oraz kontrolki i dropdown po prawej.
 */
export function renderPlotGridHeader(
	container: HTMLElement,
	state: PlotGridState,
	project: FeatherFlameProject,
	callbacks: PlotGridHeaderCallbacks,
): HTMLElement {
	const header = container.createDiv('ff-pg-header ff-pg-header-compact ff-pg-header-notion');

	// 1. Lewa strona: Pasek Zakładek z ikonami (jak w Notion)
	const nav = header.createEl('nav', { cls: 'ff-pg-tabs-bar', attr: { role: 'tablist' } });
	for (const tab of TAB_DEFS) {
		const isActive = tab.id === state.activeTab;
		const tabBtn = nav.createEl('button', {
			cls: `ff-pg-tab-btn${isActive ? ' is-active' : ''}`,
			attr: {
				type: 'button',
				role: 'tab',
				'aria-selected': String(isActive),
			},
		});
		setIcon(tabBtn.createSpan({ cls: 'ff-pg-tab-icon' }), tab.icon);
		tabBtn.createSpan({ cls: 'ff-pg-tab-label', text: tab.label });
		tabBtn.addEventListener('click', () => {
			if (state.activeTab !== tab.id) {
				callbacks.onTabChange(tab.id);
			}
		});
	}

	// 2. Prawa strona: Przyciski funkcyjne, dropdown opcji i przycisk Nowy ▾
	const rightCol = header.createDiv('ff-pg-header-right-actions');
	renderPlotGridTopbarControls(rightCol, state, project, callbacks);

	return header;
}
