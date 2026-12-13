import { Menu, setIcon } from 'obsidian';
import type { PlotGridState, PlotGridTabId } from '../state/PlotGridState';
import type { FeatherFlameProject } from '../../../../models/Project';
import {
	buildPlotGridTabs,
	PRIMARY_ACTIONS,
	fromCustomTabId,
	isCustomTabId,
	type CorePlotGridTabId,
} from '../tabRegistry';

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
	/** Kreator własnej zakładki (Etap 8.6). */
	onCreateArea?: () => void;
	/** Nowy właściciel w folderze własnej zakładki. */
	onCreateOwner?: (areaId: string) => void;
	/** Edytor mapowania pól książki na siatkę. */
	onMapFields?: () => void;
	/** Narzędzie migracji „Napraw strukturę". */
	onFixStructure?: () => void;
	onZoomIn?: () => void;
	onZoomOut?: () => void;
	onResetZoom?: () => void;
}

function showOptionsMenu(
	event: MouseEvent,
	anchorEl: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridHeaderCallbacks,
): void {
	const menu = new Menu();

	menu.addItem(item => {
		item.setTitle('+ Zakładka...')
			.setIcon('plus-square')
			.onClick(() => callbacks.onCreateArea?.());
	});
	menu.addSeparator();

	if (state.activeTab === 'plotgrid') {
		menu.addItem(item => {
			item.setTitle('+ Kolumna...')
				.setIcon('plus')
				.onClick(() => callbacks.onAddColumn?.());
		});
	}

	// Widoczność kolumn musi być dostępna także w Arcs/Subplots/Mechanics —
	// tamte widoki odsyłają do tego menu, gdy wszystkie kolumny są ukryte.
	menu.addItem(item => {
		item.setTitle('Widoczność kolumn...')
			.setIcon('columns')
			.onClick(() => callbacks.onFilterColumns(anchorEl));
	});

	// Mapowanie dotyczy także sekretów i atrybutów — musi być dostępne ze wszystkich zakładek.
	menu.addItem(item => {
		item.setTitle('Mapowanie pól...')
			.setIcon('waypoints')
			.onClick(() => callbacks.onMapFields?.());
	});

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
	const primarySpec = isCustomTabId(state.activeTab)
		? {
			label: '+ Właściciel',
			run: (c: import('../tabRegistry').PrimaryActionCallbacks & { onCreateOwner?: (id: string) => void }) =>
				c.onCreateOwner?.(fromCustomTabId(state.activeTab) ?? ''),
		}
		: PRIMARY_ACTIONS[state.activeTab as CorePlotGridTabId]
			?? PRIMARY_ACTIONS.plotgrid
			?? { label: 'Nowy', run: (c: import('../tabRegistry').PrimaryActionCallbacks) => c.onNewBeat?.() };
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
	for (const tab of buildPlotGridTabs(state.customAreas)) {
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

	if (callbacks.onCreateArea) {
		const addTabBtn = nav.createEl('button', {
			cls: 'ff-pg-tab-add-btn',
			attr: {
				type: 'button',
				'aria-label': 'Nowa zakładka',
				title: 'Dodaj własną zakładkę (nowy folder w książce)',
			},
		});
		setIcon(addTabBtn, 'plus');
		addTabBtn.addEventListener('click', () => callbacks.onCreateArea?.());
	}

	// 2. Prawa strona: Przyciski funkcyjne, dropdown opcji i przycisk Nowy ▾
	const rightCol = header.createDiv('ff-pg-header-right-actions');
	renderPlotGridTopbarControls(rightCol, state, project, callbacks);

	return header;
}
