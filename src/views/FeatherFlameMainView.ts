import { ItemView, WorkspaceLeaf, setIcon } from 'obsidian';
import { WritingBoard } from '../areas/writing/WritingBoard';
import type { BoardGroupBy, BoardMode } from '../areas/writing/WritingBoard';
import type FeatherFlamePlugin from '../main';
import {
	FEATHER_FLAME_MAIN_VIEW_TYPE,
	FEATHER_FLAME_EVENT_TAB_CHANGED,
	FEATHER_FLAME_EVENT_DATA_CHANGED,
} from '../constants';
import type { AreaId } from '../constants';
import { FeatherFlameLayout } from '../layout/FeatherFlameLayout';
import { TABS_BY_AREA, getActiveTab, type TabDef } from '../areas/AreaRouter';
import { WritingArea } from '../areas/writing/WritingArea';
import { WorldbuildingArea } from '../areas/worldbuilding/WorldbuildingArea';
import { PlotGridArea } from '../areas/plotgrid/PlotGridArea';
import { PlotlinesView } from '../areas/connections/PlotlinesView';
import { StoryGraphView } from '../areas/writing/StoryGraphView';

export class FeatherFlameMainView extends ItemView {
	private plugin: FeatherFlamePlugin;
	public areaId: AreaId = 'writing';

	private layout: FeatherFlameLayout | null = null;
	private topbarEl: HTMLElement | null = null;
	private mainEl: HTMLElement | null = null;
	private activeBoard: WritingBoard | null = null;
	private writingArea: WritingArea | null = null;
	private worldbuildingArea: WorldbuildingArea | null = null;
	private plotGridArea: PlotGridArea | null = null;
	private plotlinesArea: PlotlinesView | null = null;
	private storyGraphArea: StoryGraphView | null = null;

	constructor(leaf: WorkspaceLeaf, plugin: FeatherFlamePlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return FEATHER_FLAME_MAIN_VIEW_TYPE;
	}

	getDisplayText(): string {
		const config = this.plugin.areaManager?.getAreaConfig(this.areaId);
		return config ? config.label : 'FeatherFlame';
	}

	getIcon(): string {
		const config = this.plugin.areaManager?.getAreaConfig(this.areaId);
		return config?.icon ?? 'feather';
	}

	getState(): any {
		return { areaId: this.areaId };
	}

	async setState(state: any, result: any): Promise<void> {
		if (state?.areaId) {
			this.areaId = state.areaId;
			if (this.mainEl) {
				this.renderMain(this.areaId);
				this.renderTopbar(this.areaId);
			}
		}
		await super.setState(state, result);
	}

	async onOpen(): Promise<void> {
		this.containerEl.addClass('feather-flame-leaf-content');
		const viewHeader = this.containerEl.querySelector('.view-header') as HTMLElement | null;
		if (viewHeader) viewHeader.style.display = 'none';

		const container = (this.containerEl.children[1] || this.containerEl) as HTMLElement;
		container.empty();
		container.addClass('feather-flame-main-view');

		const rootEl = container.createDiv('feather-flame-root');
		this.layout = new FeatherFlameLayout(this.plugin, rootEl);
		this.topbarEl = this.layout.topbarEl;
		this.mainEl = this.layout.mainEl;
		this.writingArea = new WritingArea(this.plugin, () => {
			this.renderTopbar(this.areaId);
		});
		this.worldbuildingArea = new WorldbuildingArea(this.plugin, () => {
			this.renderTopbar(this.areaId);
		});
		this.plotGridArea = new PlotGridArea(this.plugin, () => {
			this.renderTopbar(this.areaId);
		});

		if (!this.areaId) {
			this.areaId = this.plugin.areaManager.getCurrentAreaId();
		}

		this.renderMain(this.areaId);
		this.renderTopbar(this.areaId);

		this.registerEvent(
			this.app.workspace.on(
				FEATHER_FLAME_EVENT_TAB_CHANGED as any,
				(({ areaId }: { areaId: AreaId; tabId: string }) => {
					if (areaId !== this.areaId) return;
					this.renderMain(this.areaId);
					this.renderTopbar(this.areaId);
				}) as any,
			),
		);

		this.registerEvent(
			this.app.workspace.on('feather-flame:project-changed' as any, () => {
				this.plotGridArea?.reload();
				this.worldbuildingArea?.reload();
				this.renderMain(this.areaId);
				this.renderTopbar(this.areaId);
			}),
		);

		this.registerEvent(
			this.app.workspace.on(FEATHER_FLAME_EVENT_DATA_CHANGED as any, () => {
				if (this.areaId !== 'plotgrid') this.plotGridArea?.invalidate();
				if (this.areaId !== 'worldbuilding') this.worldbuildingArea?.invalidate();
			}),
		);

		await this.plugin.openFeatherFlameSidebar();
	}

	async onClose(): Promise<void> {
		this.writingArea?.destroy();
		this.worldbuildingArea?.destroy();
		this.storyGraphArea?.destroy();
		this.plotGridArea?.destroy();
		this.layout = null;
		this.topbarEl = null;
		this.mainEl = null;
		this.activeBoard = null;
		this.writingArea = null;
		this.worldbuildingArea = null;
		this.plotlinesArea = null;
		this.storyGraphArea = null;
		this.plotGridArea = null;
	}

	// ── Topbar z nawigacją wewnątrz karty area ────────────────────

	private getActiveTab(areaId: AreaId): TabDef | undefined {
		return getActiveTab(areaId, this.plugin.areaManager.getActiveTabForArea(areaId));
	}

	private renderTopbar(areaId: AreaId): void {
		if (!this.topbarEl) return;
		this.topbarEl.empty();
		const isPlotGrid = areaId === 'plotgrid';
		this.topbarEl.classList.toggle('is-hidden', isPlotGrid);
		if (isPlotGrid) return;

		const activeTab = this.getActiveTab(areaId);
		const isBoard       = areaId === 'writing' && activeTab?.id === 'board';
		const isTimeline    = areaId === 'writing' && activeTab?.id === 'timeline';
		const isManuscript  = areaId === 'writing' && activeTab?.id === 'manuscript';
		const isStoryGraph  = areaId === 'connections' && activeTab?.id === 'story-graph';
		const isPlotlines   = areaId === 'connections' && activeTab?.id === 'plotlines';

		const leftEl = this.topbarEl.createDiv('feather-flame-topbar-left');

		// Nawigacja wewnątrz poszczególnych kart area
		const tabs = TABS_BY_AREA[areaId] ?? [];
		if (tabs.length > 1) {
			const navEl = leftEl.createDiv('feather-flame-topbar-nav');
			for (const tab of tabs) {
				const isActive = tab.id === activeTab?.id;
				const btn = navEl.createDiv({
					cls: `feather-flame-topbar-tab-btn${isActive ? ' is-active' : ''}`,
					attr: { 'data-tab-id': tab.id },
				});
				if (tab.icon) {
					setIcon(btn.createSpan({ cls: 'feather-flame-topbar-tab-icon' }), tab.icon);
				}
				btn.createSpan({ cls: 'feather-flame-topbar-tab-label', text: tab.label });
				btn.addEventListener('click', () => {
					this.plugin.areaManager.setActiveTab(areaId, tab.id);
					this.renderMain(areaId);
					this.renderTopbar(areaId);
				});
			}
		} else if (tabs.length === 1) {
			leftEl.createSpan({ cls: 'feather-flame-topbar-title', text: tabs[0]?.label ?? '' });
		}

		const rightEl = this.topbarEl.createDiv('feather-flame-topbar-right');
		if (isBoard)      this.buildBoardControls(rightEl);
		if (isTimeline)   this.writingArea?.buildTimelineControls(rightEl);
		if (isManuscript) this.writingArea?.buildManuscriptControls(rightEl);
		if (areaId === 'worldbuilding' && activeTab) {
			this.worldbuildingArea?.buildTopbarControls(rightEl, activeTab.id);
		}
		if (isStoryGraph) this.storyGraphArea?.buildTopbarControls(rightEl);
		if (isPlotlines)  this.plotlinesArea?.buildTopbarControls(rightEl);
	}

	private buildBoardControls(rightEl: HTMLElement): void {
		const groupWrap = rightEl.createDiv('feather-flame-topbar-group');
		groupWrap.createSpan({ cls: 'feather-flame-topbar-group-label', text: 'Grupuj:' });
		const groupSelect = groupWrap.createEl('select', { cls: 'feather-flame-topbar-select' });
		for (const [value, label] of [['act','Akt'],['chapter','Rozdział'],['status','Status']] as const) {
			const opt = groupSelect.createEl('option', { text: label, value });
			if (value === (this.activeBoard?.groupBy ?? 'act')) opt.selected = true;
		}
		groupSelect.addEventListener('change', () => {
			if (!this.activeBoard) return;
			this.activeBoard.groupBy = groupSelect.value as BoardGroupBy;
			this.activeBoard.rerender();
		});

		rightEl.createDiv('feather-flame-topbar-separator');

		const modeWrap = rightEl.createDiv('feather-flame-topbar-mode-toggle');
		for (const [value, label, icon] of [['kanban','Kanban','columns-2'],['corkboard','Korkboard','layout-grid']] as const) {
			const isActive = (this.activeBoard?.boardMode ?? 'kanban') === value;
			const btn = modeWrap.createEl('button', {
				cls:  `feather-flame-topbar-mode-btn${isActive ? ' is-active' : ''}`,
				attr: { 'aria-label': label },
			});
			setIcon(btn.createSpan(), icon);
			btn.createSpan({ text: label });
			btn.addEventListener('click', () => {
				if (!this.activeBoard) return;
				this.activeBoard.boardMode = value as BoardMode;
				modeWrap.querySelectorAll('.feather-flame-topbar-mode-btn').forEach(b => b.classList.remove('is-active'));
				btn.classList.add('is-active');
				this.activeBoard.rerender();
			});
		}

		rightEl.createDiv('feather-flame-topbar-separator');

		const newBtn = rightEl.createEl('button', { cls: 'feather-flame-topbar-btn-primary' });
		setIcon(newBtn.createSpan(), 'plus');
		newBtn.createSpan({ text: 'Nowa scena' });
		newBtn.addEventListener('click', () => { /* TODO */ });
	}

	// ── Main ──────────────────────────────────────────────────────

	private renderMain(areaId: AreaId): void {
		if (!this.mainEl) return;
		if (this.storyGraphArea) {
			this.storyGraphArea.destroy();
			this.storyGraphArea = null;
		}
		this.plotlinesArea = null;
		this.activeBoard = null;
		this.mainEl.empty();
		this.mainEl.className = 'feather-flame-main';

		const activeTab = this.getActiveTab(areaId);
		if (!activeTab) {
			this.renderPlaceholder(this.mainEl, 'inbox', 'Brak zakładek', '');
			return;
		}

		if (areaId === 'writing') {
			this.writingArea?.renderMain(this.mainEl, activeTab.id);
			return;
		}

		if (areaId === 'worldbuilding') {
			this.worldbuildingArea?.renderMain(this.mainEl, activeTab.id);
			return;
		}

		if (areaId === 'plotgrid') {
			this.plotGridArea?.renderMain(this.mainEl, activeTab.id);
			return;
		}

		if (areaId === 'connections' && activeTab.id === 'story-graph') {
			this.storyGraphArea = new StoryGraphView(this.plugin, this.mainEl, () => {
				this.renderTopbar(areaId);
			});
			this.storyGraphArea.render();
			return;
		}

		if (areaId === 'connections' && activeTab.id === 'plotlines') {
			this.plotlinesArea = new PlotlinesView(this.plugin, this.mainEl, () => {
				this.renderTopbar(areaId);
			});
			this.plotlinesArea.render();
			return;
		}

		this.renderPlaceholder(
			this.mainEl, activeTab.icon, activeTab.label,
			`Zakładka "${activeTab.label}" do zaimplementowania.`,
		);
	}

	private renderPlaceholder(el: HTMLElement, icon: string, title: string, subtitle: string): void {
		const ph = el.createDiv('feather-flame-placeholder');
		setIcon(ph.createDiv({ cls: 'feather-flame-placeholder-icon' }), icon);
		ph.createEl('h2', { cls: 'feather-flame-placeholder-title', text: title });
		ph.createEl('p',  { cls: 'feather-flame-placeholder-subtitle', text: subtitle });
	}
}
