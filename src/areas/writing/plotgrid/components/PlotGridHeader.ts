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
	/** Custom tab wizard. */
	onCreateArea?: () => void;
	/** New owner in the custom tab folder. */
	onCreateOwner?: (areaId: string) => void;
	/** Book field mapping editor. */
	onMapFields?: () => void;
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
		item.setTitle('+ Tab…')
			.setIcon('plus-square')
			.onClick(() => callbacks.onCreateArea?.());
	});
	menu.addSeparator();

	if (state.activeTab === 'plotgrid') {
		menu.addItem(item => {
			item.setTitle('+ Column…')
				.setIcon('plus')
				.onClick(() => callbacks.onAddColumn?.());
		});
	}

	// Column visibility must also be accessible in Arcs/Subplots/Mechanics —
	// those views point here when all columns are hidden.
	menu.addItem(item => {
		item.setTitle('Column visibility…')
			.setIcon('columns')
			.onClick(() => callbacks.onFilterColumns(anchorEl));
	});

	// Field mapping also affects secrets and attributes — available from every tab.
	menu.addItem(item => {
		item.setTitle('Field mapping…')
			.setIcon('waypoints')
			.onClick(() => callbacks.onMapFields?.());
	});

	menu.addItem(item => {
		item.setTitle('Rescan')
			.setIcon('refresh-cw')
			.onClick(() => callbacks.onRescan());
	});

	if (callbacks.onZoomIn || callbacks.onZoomOut || callbacks.onResetZoom) {
		const zoomPct = Math.round(state.getZoom() * 100);
		menu.addSeparator();
		if (callbacks.onZoomIn) {
			menu.addItem(item => {
				item.setTitle('Zoom in grid')
					.setIcon('zoom-in')
					.onClick(() => callbacks.onZoomIn?.());
			});
		}
		if (callbacks.onZoomOut) {
			menu.addItem(item => {
				item.setTitle('Zoom out grid')
					.setIcon('zoom-out')
					.onClick(() => callbacks.onZoomOut?.());
			});
		}
		if (callbacks.onResetZoom && zoomPct !== 100) {
			menu.addItem(item => {
				item.setTitle(`Reset zoom (${zoomPct}%)`)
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
		item.setTitle('New column…')
			.setIcon('columns')
			.onClick(() => callbacks.onAddColumn?.());
	});
	menu.addSeparator();
	const entities: Array<{ title: string; icon: string; run: () => void }> = [
		{ title: 'New beat',      icon: 'milestone',          run: () => callbacks.onNewBeat?.() },
		{ title: 'New scene',     icon: 'clapperboard',       run: () => callbacks.onNewScene?.() },
		{ title: 'New arc',       icon: 'trending-up',        run: () => callbacks.onNewArc?.() },
		{ title: 'New subplot',   icon: 'git-branch',         run: () => callbacks.onNewSubplot?.() },
		{ title: 'New mechanic',  icon: 'sliders-horizontal', run: () => callbacks.onNewMechanic?.() },
		{ title: 'New secret',    icon: 'key',                run: () => callbacks.onNewSecret?.() },
		{ title: 'New character', icon: 'users',              run: () => callbacks.onNewCharacter?.() },
		{ title: 'New decision',  icon: 'list',               run: () => callbacks.onNewDecision?.() },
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
 * Builds topbar action controls and dropdown menus above the table.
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
			text: `Template: ${beatModelName}`,
		});
	}

	const iconsRow = rightCol.createDiv('ff-pg-toolbar-icons');

	const hasHidden = state.hiddenCols.size > 0 || state.hiddenSecrets;
	const filterBtn = iconsRow.createEl('button', {
		cls: `ff-pg-icon-btn${hasHidden ? ' is-active' : ''}`,
		attr: {
			type: 'button',
			'aria-label': 'Column visibility',
			title: 'Column visibility',
		},
	});
	setIcon(filterBtn, 'list-filter');
	filterBtn.addEventListener('click', () => callbacks.onFilterColumns(filterBtn));

	const mapBtn = iconsRow.createEl('button', {
		cls: 'ff-pg-icon-btn',
		attr: {
			type: 'button',
			'aria-label': 'Field mapping',
			title: 'Book field mapping',
		},
	});
	setIcon(mapBtn, 'waypoints');
	mapBtn.addEventListener('click', () => callbacks.onMapFields?.());

	const rescanBtn = iconsRow.createEl('button', {
		cls: 'ff-pg-icon-btn',
		attr: {
			type: 'button',
			'aria-label': 'Rescan',
			title: 'Rescan book files',
		},
	});
	setIcon(rescanBtn, 'refresh-cw');
	rescanBtn.addEventListener('click', () => callbacks.onRescan());

	const optionsBtn = iconsRow.createEl('button', {
		cls: 'ff-pg-icon-btn',
		attr: {
			type: 'button',
			'aria-label': 'View options',
			title: 'View options (dropdown)',
		},
	});
	setIcon(optionsBtn, 'sliders-horizontal');
	optionsBtn.addEventListener('click', (e: MouseEvent) => {
		showOptionsMenu(e, optionsBtn, state, callbacks);
	});

	// Blue split button with dropdown (Notion-style "New ▾")
	const primarySpec = isCustomTabId(state.activeTab)
		? {
			label: '+ Owner',
			run: (c: import('../tabRegistry').PrimaryActionCallbacks & { onCreateOwner?: (id: string) => void }) =>
				c.onCreateOwner?.(fromCustomTabId(state.activeTab) ?? ''),
		}
		: PRIMARY_ACTIONS[state.activeTab as CorePlotGridTabId]
			?? PRIMARY_ACTIONS.plotgrid
			?? { label: 'New', run: (c: import('../tabRegistry').PrimaryActionCallbacks) => c.onNewBeat?.() };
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
			'aria-label': 'More create options',
			title: 'Create a new item or column',
		},
	});
	setIcon(caretBtn, 'chevron-down');
	caretBtn.addEventListener('click', (e: MouseEvent) => {
		e.stopPropagation();
		showCreateMenu(e, callbacks);
	});
}

/**
 * PlotGrid header above the table: pill-style tabs on the left and controls/dropdown on the right.
 */
export function renderPlotGridHeader(
	container: HTMLElement,
	state: PlotGridState,
	project: FeatherFlameProject,
	callbacks: PlotGridHeaderCallbacks,
): HTMLElement {
	const header = container.createDiv('ff-pg-header ff-pg-header-compact ff-pg-header-notion');

	// 1. Left: tab bar with icons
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
				'aria-label': 'New tab',
				title: 'Add your own tab (a new folder in the book)',
			},
		});
		setIcon(addTabBtn, 'plus');
		addTabBtn.addEventListener('click', () => callbacks.onCreateArea?.());
	}

	// 2. Right: action buttons, view options and New ▾ button
	const rightCol = header.createDiv('ff-pg-header-right-actions');
	renderPlotGridTopbarControls(rightCol, state, project, callbacks);

	return header;
}
