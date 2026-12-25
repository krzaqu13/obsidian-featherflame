import { ItemView, WorkspaceLeaf, setIcon } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import type { Character } from '../models/Character';
import { FEATHER_FLAME_PLOTGRID_DETAILS_VIEW_TYPE } from '../constants';
import type { PlotGridState } from '../areas/writing/plotgrid/state/PlotGridState';
import { renderPlotGridDrawer, type PlotGridDrawerCallbacks } from '../areas/writing/plotgrid/drawer/PlotGridDrawer';
import { renderPlotGridOverview } from '../areas/writing/plotgrid/components/PlotGridOverview';
import {
	renderStudioBeatInspector,
	type StudioBeatInspectorOptions,
} from '../areas/worldbuilding/characterArcs/StudioBeatInspector';

/**
 * Right Obsidian sidebar ("FeatherFlame sidebar") showing details of the current
 * PlotGrid selection or the Character Arc Studio beat inspector.
 */
export class PlotGridDetailsView extends ItemView {
	private plugin: FeatherFlamePlugin;
	private bodyEl: HTMLElement | null = null;
	private lastState: PlotGridState | null = null;
	private lastCallbacks: PlotGridDrawerCallbacks | null = null;

	constructor(leaf: WorkspaceLeaf, plugin: FeatherFlamePlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return FEATHER_FLAME_PLOTGRID_DETAILS_VIEW_TYPE;
	}

	getDisplayText(): string {
		return 'FeatherFlame sidebar';
	}

	getIcon(): string {
		return 'panel-right';
	}

	async onOpen(): Promise<void> {
		this.containerEl.addClass('feather-flame-plotgrid-details-leaf');
		const viewHeader = this.containerEl.querySelector('.view-header') as HTMLElement | null;
		if (viewHeader) viewHeader.style.display = 'none';

		const content = (this.containerEl.children[1] || this.containerEl) as HTMLElement;
		content.empty();
		content.addClass('ff-pg-details-sidebar');

		this.bodyEl = content;
		this.renderEmpty();
	}

	async onClose(): Promise<void> {
		this.bodyEl = null;
	}

	/**
	 * Updates sidebar contents based on the current PlotGrid state.
	 */
	updateContent(state: PlotGridState, callbacks: PlotGridDrawerCallbacks): void {
		if (!this.bodyEl) return;
		this.lastState = state;
		this.lastCallbacks = callbacks;
		this.bodyEl.empty();

		if (!state.selection) {
			renderPlotGridOverview(this.bodyEl, this.plugin.app, state, {
				onOpenSource: source => callbacks.onOpenFile(source),
				onShowBeat: callbacks.onShowBeat,
				onMapFields: callbacks.onMapFields,
				onOpenTab: callbacks.onOpenTab,
				onRefreshOverview: callbacks.onRefreshOverview,
			});
			return;
		}

		renderPlotGridDrawer(this.bodyEl, this.plugin.app, state, callbacks);
	}

	/**
	 * Shows the Character Arc Studio beat inspector in the right sidebar.
	 */
	updateArcInspector(opts: StudioBeatInspectorOptions): void {
		if (!this.bodyEl) return;
		const prevScroll = this.bodyEl.querySelector('.ff-arc-inspector')?.scrollTop ?? 0;
		this.bodyEl.empty();
		const host = this.bodyEl.createDiv('ff-wb-arc-studio ff-wb-arc-studio-inspector-host');
		const inspector = renderStudioBeatInspector(host, {
			...opts,
			inRightSidebar: true,
		});
		if (prevScroll > 0) {
			inspector.scrollTop = prevScroll;
		}
	}

	/**
	 * Shows a minimal panel for a character without an arc (no arc content).
	 */
	updateCharacterSummary(
		character: Character,
		callbacks: {
			onOpenFile: (filePath: string) => void;
			onCreateArc: (characterName: string) => void;
		},
	): void {
		if (!this.bodyEl) return;
		this.bodyEl.empty();
		const host = this.bodyEl.createDiv('ff-wb-arc-studio ff-wb-arc-studio-inspector-host');
		const aside = host.createEl('aside', { cls: 'ff-arc-inspector is-in-right-sidebar' });

		aside.createDiv({ cls: 'ff-arc-eyebrow', text: 'Character without arc' });
		aside.createEl('h2', { cls: 'ff-arc-beat-title', text: character.name });
		aside.createDiv({
			cls: 'ff-arc-beat-stats',
			text: 'This character does not have an arc yet.',
		});

		const actions = aside.createDiv('ff-arc-char-sidebar-actions');
		const openBtn = actions.createEl('button', {
			cls: 'ff-arc-btn-secondary',
			text: 'Open character file',
			attr: { type: 'button' },
		});
		openBtn.addEventListener('click', () => callbacks.onOpenFile(character.filePath));

		const createBtn = actions.createEl('button', {
			cls: 'ff-arc-btn-primary',
			text: 'Create arc',
			attr: { type: 'button' },
		});
		createBtn.addEventListener('click', () => callbacks.onCreateArc(character.name));
	}

	/**
	 * Shows an empty/neutral state in the right sidebar (e.g. when no arc is selected).
	 */
	showEmptyState(title = 'FeatherFlame sidebar', message?: string): void {
		if (!this.bodyEl) return;
		this.bodyEl.empty();
		this.renderEmpty(title, message);
	}

	/**
	 * Clears selection and shows the PlotGrid overview.
	 */
	clearContent(): void {
		if (!this.bodyEl) return;
		this.bodyEl.empty();
		if (this.lastState) {
			const callbacks = this.lastCallbacks;
			renderPlotGridOverview(this.bodyEl, this.plugin.app, this.lastState, {
				onOpenSource: source => callbacks?.onOpenFile(source),
				onShowBeat: callbacks?.onShowBeat,
				onMapFields: callbacks?.onMapFields,
				onOpenTab: callbacks?.onOpenTab,
				onRefreshOverview: callbacks?.onRefreshOverview,
			});
		} else {
			this.renderEmpty();
		}
	}

	private renderEmpty(
		title = 'FeatherFlame sidebar',
		message = 'Click a cell, column, beat, scene or secret in PlotGrid, or select a character arc to inspect details here.',
	): void {
		if (!this.bodyEl) return;
		const empty = this.bodyEl.createDiv('ff-pg-details-empty');
		const iconWrap = empty.createDiv('ff-pg-details-empty-icon');
		setIcon(iconWrap, 'panel-right');
		empty.createEl('h3', { text: title });
		empty.createEl('p', { text: message });
	}
}
