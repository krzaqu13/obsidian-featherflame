import { ItemView, WorkspaceLeaf, setIcon } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import { FEATHER_FLAME_PLOTGRID_DETAILS_VIEW_TYPE } from '../constants';
import type { PlotGridState } from '../areas/writing/plotgrid/state/PlotGridState';
import { renderPlotGridDrawer, type PlotGridDrawerCallbacks } from '../areas/writing/plotgrid/drawer/PlotGridDrawer';
import { renderPlotGridOverview } from '../areas/writing/plotgrid/components/PlotGridOverview';

/**
 * Right Obsidian sidebar showing details of the current PlotGrid selection (cell, column, beat, scene, secret).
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
		return 'PlotGrid details';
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

	private renderEmpty(): void {
		if (!this.bodyEl) return;
		const empty = this.bodyEl.createDiv('ff-pg-details-empty');
		const iconWrap = empty.createDiv('ff-pg-details-empty-icon');
		setIcon(iconWrap, 'panel-right');
		empty.createEl('h3', { text: 'PlotGrid details' });
		empty.createEl('p', { text: 'Click a cell, column, beat, scene or secret in PlotGrid to see details in this panel.' });
	}
}
