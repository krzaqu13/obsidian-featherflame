import { Plugin, TFile } from 'obsidian';
import { DEFAULT_SETTINGS, FeatherFlameSettings, FeatherFlameSettingTab } from './settings';
import { createDefaultStructureSettings } from './models/StructurePresets';
import { createDefaultStoryBeatsSettings } from './models/StoryBeatsPresets';
import { AreaManager } from './services/AreaManager';
import { ProjectManager } from './services/ProjectManager';
import { SceneReader } from './services/SceneReader';
import { StructureManager } from './services/StructureManager';
import { BookService } from './services/BookService';
import { BookConfigService } from './services/BookConfigService';
import { FeatherFlameMainView } from './views/FeatherFlameMainView';
import { FeatherFlameSidebarView } from './views/FeatherFlameSidebarView';
import { PlotGridDetailsView } from './views/PlotGridDetailsView';
import {
	FEATHER_FLAME_MAIN_VIEW_TYPE,
	FEATHER_FLAME_SIDEBAR_VIEW_TYPE,
	FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE_LEGACY,
	FEATHER_FLAME_PLOTGRID_DETAILS_VIEW_TYPE,
	type AreaId,
} from './constants';

export default class FeatherFlamePlugin extends Plugin {
	settings!: FeatherFlameSettings;
	areaManager!: AreaManager;
	projectManager!: ProjectManager;
	sceneReader!: SceneReader;
	structureManager!: StructureManager;
	bookService!: BookService;
	bookConfigService!: BookConfigService;

	async onload() {
		await this.loadSettings();

		this.areaManager    = new AreaManager(this);
		this.projectManager = new ProjectManager(this);
		this.sceneReader    = new SceneReader(this.app);
		this.structureManager = new StructureManager(this);
		this.bookService    = new BookService(this.app, this);
		this.bookConfigService = new BookConfigService(this.app, this);

		// Dane starego magazynu projektów trafiają do plików książek jednorazowo.
		this.app.workspace.onLayoutReady(() => {
			void this.projectManager.importLegacyOnce()
				.then(() => this.bookConfigService.migrateActiveBookFlag());
		});

		this.registerEvent(this.app.vault.on('modify', file => {
			if (file instanceof TFile) this.structureManager.scheduleMappedBeatSync(file);
		}));
		this.registerEvent(this.app.vault.on('rename', (file, oldPath) => {
			if (file instanceof TFile) this.structureManager.scheduleMappedBeatSync(file, oldPath);
		}));
		this.registerEvent(this.app.vault.on('delete', file => {
			if (file instanceof TFile) this.structureManager.scheduleMappedBeatSync(file, file.path, true);
		}));
		this.registerEvent(this.app.metadataCache.on('changed', file => {
			if (file instanceof TFile) this.structureManager.scheduleMappedBeatSync(file);
		}));

		this.registerView(
			FEATHER_FLAME_MAIN_VIEW_TYPE,
			leaf => new FeatherFlameMainView(leaf, this),
		);
		this.registerView(
			FEATHER_FLAME_SIDEBAR_VIEW_TYPE,
			leaf => new FeatherFlameSidebarView(leaf, this),
		);
		this.registerView(
			FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE_LEGACY,
			leaf => new FeatherFlameSidebarView(leaf, this),
		);
		this.registerView(
			FEATHER_FLAME_PLOTGRID_DETAILS_VIEW_TYPE,
			leaf => new PlotGridDetailsView(leaf, this),
		);

		this.addRibbonIcon('feather', 'Otwórz FeatherFlame', () => {
			this.openFeatherFlameMainView();
		});

		this.addCommand({
			id: 'open-featherflame',
			name: 'Otwórz FeatherFlame',
			callback: () => this.openFeatherFlameMainView(),
			hotkeys: [{ modifiers: ['Mod', 'Shift'], key: 'f' }],
		});

		this.addCommand({
			id: 'open-feather-flame-sidebar',
			name: 'Otwórz Sidebar FeatherFlame',
			callback: () => this.openFeatherFlameSidebar(),
		});

		this.addSettingTab(new FeatherFlameSettingTab(this.app, this));
		console.log('FeatherFlame loaded.');
	}

	onunload() {
		console.log('FeatherFlame unloaded.');
	}

	async openAreaView(areaId: AreaId): Promise<void> {
		const leaves = this.app.workspace.getLeavesOfType(FEATHER_FLAME_MAIN_VIEW_TYPE);
		const existingLeaf = leaves.find(leaf => {
			const view = leaf.view;
			return view instanceof FeatherFlameMainView && view.areaId === areaId;
		});

		if (existingLeaf) {
			this.app.workspace.revealLeaf(existingLeaf);
			this.app.workspace.setActiveLeaf(existingLeaf, { focus: true });
			return;
		}

		const activeMainView = this.app.workspace.getActiveViewOfType(FeatherFlameMainView);
		const targetLeaf = activeMainView?.leaf ?? (leaves.length > 0 ? leaves[0] : null);
		if (targetLeaf) {
			await targetLeaf.setViewState({
				type: FEATHER_FLAME_MAIN_VIEW_TYPE,
				state: { areaId },
				active: true,
			});
			this.app.workspace.revealLeaf(targetLeaf);
			this.app.workspace.setActiveLeaf(targetLeaf, { focus: true });
			return;
		}

		const leaf = this.app.workspace.getLeaf('tab');
		await leaf.setViewState({
			type: FEATHER_FLAME_MAIN_VIEW_TYPE,
			state: { areaId },
			active: true,
		});
		this.app.workspace.revealLeaf(leaf);
	}

	async openFeatherFlameMainView(): Promise<void> {
		const areaId = this.areaManager.getCurrentAreaId();
		await this.openAreaView(areaId);
	}

	async openFeatherFlameSidebar(): Promise<void> {
		const existing = this.app.workspace.getLeavesOfType(FEATHER_FLAME_SIDEBAR_VIEW_TYPE)
			.concat(this.app.workspace.getLeavesOfType(FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE_LEGACY));
		if (existing.length > 0) {
			this.app.workspace.revealLeaf(existing[0]!);
			return;
		}
		const leaf = this.app.workspace.getLeftLeaf(false);
		if (!leaf) return;
		await leaf.setViewState({ type: FEATHER_FLAME_SIDEBAR_VIEW_TYPE, active: true });
	}

	async openFeatherFlameInnerSidebar(): Promise<void> {
		return this.openFeatherFlameSidebar();
	}

	async openFeatherFlameFileBrowser(): Promise<void> {
		return this.openFeatherFlameSidebar();
	}

	async openPlotGridDetails(): Promise<PlotGridDetailsView | null> {
		const existing = this.app.workspace.getLeavesOfType(FEATHER_FLAME_PLOTGRID_DETAILS_VIEW_TYPE);
		if (existing.length > 0) {
			this.app.workspace.revealLeaf(existing[0]!);
			return existing[0]!.view as PlotGridDetailsView;
		}
		const leaf = this.app.workspace.getRightLeaf(false);
		if (!leaf) return null;
		await leaf.setViewState({ type: FEATHER_FLAME_PLOTGRID_DETAILS_VIEW_TYPE, active: true });
		return leaf.view as PlotGridDetailsView;
	}

	getPlotGridDetailsView(): PlotGridDetailsView | null {
		const leaves = this.app.workspace.getLeavesOfType(FEATHER_FLAME_PLOTGRID_DETAILS_VIEW_TYPE);
		if (leaves.length > 0) return leaves[0]!.view as PlotGridDetailsView;
		return null;
	}

	closePlotGridDetails(): void {
		const leaves = this.app.workspace.getLeavesOfType(FEATHER_FLAME_PLOTGRID_DETAILS_VIEW_TYPE);
		for (const leaf of leaves) leaf.detach();
	}

	async loadSettings() {
		const loaded = (await this.loadData()) as Partial<FeatherFlameSettings>;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded);
		// Obiekty zagnieżdżone nie są scalane przez Object.assign. Kopiujemy je
		// jawnie, żeby mutacje w serwisach nie zmieniały współdzielonych domyślnych.
		this.settings.books = {
			activeBookPath: null,
			setupDraft: null,
			...this.settings.books,
		};
		this.settings.projectStructure = loaded.projectStructure
			? { ...loaded.projectStructure, profiles: [...(loaded.projectStructure.profiles ?? [])] }
			: createDefaultStructureSettings();
		this.settings.storyBeats = loaded.storyBeats
			? { ...loaded.storyBeats, loadedTabs: [...(loaded.storyBeats.loadedTabs ?? [])] }
			: createDefaultStoryBeatsSettings();
		this.settings.customBeatModels = [...(this.settings.customBeatModels ?? [])];
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
