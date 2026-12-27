import { MarkdownView, Notice, Plugin, TFile } from 'obsidian';
import { plural } from './i18n';
import { DEFAULT_SETTINGS, FeatherFlameSettings, FeatherFlameSettingTab } from './settings';
import { createDefaultStructureSettings } from './models/StructurePresets';
import { createDefaultStoryBeatsSettings } from './models/StoryBeatsPresets';
import { AreaManager } from './services/AreaManager';
import { ProjectManager } from './services/ProjectManager';
import { SceneReader } from './services/SceneReader';
import { StructureManager } from './services/StructureManager';
import { BookService } from './services/BookService';
import { BookConfigService } from './services/BookConfigService';
import { PlotGridReader, columnSubcolumns } from './services/PlotGridReader';
import { PlotGridWriter } from './areas/plotgrid/plotGridWriter';
import { buildSectionId, parseSectionId, type ExpectedBeatSection } from './services/beatSectionsLogic';
import { BOOK_ROLES } from './models/BookConfig';
import { createBeatSectionEditorExtension } from './areas/writing/beatSectionEditorExtension';
import { FillBeatSectionsModal, type BeatSectionFillTarget } from './areas/plotgrid/components/FillBeatSectionsModal';
import { frontmatterValue } from './services/frontmatterKeys';
import { FeatherFlameMainView } from './views/FeatherFlameMainView';
import { FeatherFlameSidebarView } from './views/FeatherFlameSidebarView';
import { PlotGridDetailsView } from './areas/plotgrid/PlotGridDetailsView';
import type { ArcStudioSidebarBridge } from './areas/worldbuilding/characterArcs/arcStudioTypes';
import {
	FEATHER_FLAME_MAIN_VIEW_TYPE,
	FEATHER_FLAME_SIDEBAR_VIEW_TYPE,
	FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE_LEGACY,
	FEATHER_FLAME_PLOTGRID_DETAILS_VIEW_TYPE,
	type AreaId,
} from './constants';

export interface CharactersFocusTarget {
	ownerName?: string;
	arcId?: string;
}

export default class FeatherFlamePlugin extends Plugin {
	settings!: FeatherFlameSettings;
	areaManager!: AreaManager;
	projectManager!: ProjectManager;
	sceneReader!: SceneReader;
	structureManager!: StructureManager;
	bookService!: BookService;
	bookConfigService!: BookConfigService;
	beatSectionLabels = new Map<string, string>();
	private pendingCharactersFocus: CharactersFocusTarget | null = null;
	private pendingPlotGridArcId: string | null = null;
	private arcStudioSidebarBridge: ArcStudioSidebarBridge | null = null;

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

		this.addRibbonIcon('feather', 'Open FeatherFlame', () => {
			this.openFeatherFlameMainView();
		});

		this.addCommand({
			id: 'open-featherflame',
			name: 'Open FeatherFlame',
			callback: () => this.openFeatherFlameMainView(),
			hotkeys: [{ modifiers: ['Mod', 'Shift'], key: 'f' }],
		});

		this.addCommand({
			id: 'open-feather-flame-sidebar',
			name: 'Open FeatherFlame sidebar',
			callback: () => this.openFeatherFlameSidebar(),
		});

		this.registerEditorExtension(
			createBeatSectionEditorExtension(sectionId => {
				const mapped = this.beatSectionLabels.get(sectionId);
				if (mapped) return mapped;
				const parsed = parseSectionId(sectionId);
				if (!parsed) return sectionId;
				return parsed.subSlug ? `${parsed.ownerId} · ${parsed.subSlug}` : parsed.ownerId;
			}),
		);

		this.registerEvent(this.app.workspace.on('file-open', file => {
			if (file instanceof TFile) {
				void this.handleBeatFileOpen(file);
			}
		}));

		this.addCommand({
			id: 'fill-beat-sections',
			name: 'Fill in beat sections',
			checkCallback: (checking) => {
				const view = this.app.workspace.getActiveViewOfType(MarkdownView);
				const file = view?.file;
				if (!file || !this.isBeatFile(file)) return false;
				if (!checking) {
					void this.previewFillBeatSectionsForProject(file);
				}
				return true;
			},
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

	/** Przenosi użytkownika do widoku Świat → Postacie, opcjonalnie zaznaczając powiązaną postać lub łuk. */
	async openWorldbuildingCharacters(focus?: CharactersFocusTarget): Promise<void> {
		this.pendingCharactersFocus = focus ?? null;
		this.areaManager.setActiveTab('worldbuilding', 'characters');
		this.areaManager.setCurrentArea('worldbuilding');
		await this.openAreaView('worldbuilding');
	}

	consumePendingCharactersFocus(): CharactersFocusTarget | null {
		const focus = this.pendingCharactersFocus;
		this.pendingCharactersFocus = null;
		return focus;
	}

	/** Przenosi użytkownika do zakładki PlotGrid → Arcs dla wskazanego łuku. */
	async openPlotGridArc(arcId?: string): Promise<void> {
		this.pendingPlotGridArcId = arcId ?? null;
		this.areaManager.setActiveTab('plotgrid', 'arcs');
		this.areaManager.setCurrentArea('plotgrid');
		await this.openAreaView('plotgrid');
	}

	consumePendingPlotGridArcId(): string | null {
		const arcId = this.pendingPlotGridArcId;
		this.pendingPlotGridArcId = null;
		return arcId;
	}

	setArcStudioSidebarBridge(bridge: ArcStudioSidebarBridge | null): void {
		this.arcStudioSidebarBridge = bridge;
	}

	getArcStudioSidebarBridge(): ArcStudioSidebarBridge | null {
		return this.arcStudioSidebarBridge;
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

	private isBeatFile(file: TFile): boolean {
		const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
		const cls = fm ? frontmatterValue(fm, ['Class']) : undefined;
		return typeof cls === 'string' && cls.trim().toLowerCase() === 'beat';
	}

	private async collectExpectedBeatSections(file: TFile): Promise<ExpectedBeatSection[]> {
		const projects = this.projectManager.getProjects();
		const normalizedPath = file.path.toLowerCase();
		const project = projects.find(p => {
			const root = (p.rootFolder ?? '').replace(/\\/g, '/').replace(/\/$/, '').toLowerCase();
			return root && normalizedPath.startsWith(`${root}/`);
		}) ?? this.projectManager.getActiveProject();
		if (!project?.rootFolder) return [];

		const root = project.rootFolder.replace(/\\/g, '/').replace(/\/$/, '');
		const bookFile = this.bookConfigService.getBookFile(project.filePath);
		const bookConfig = bookFile ? this.bookConfigService.getConfigFromCache(bookFile) : null;
		const folders: Partial<Record<string, string[]>> = {};
		for (const role of BOOK_ROLES) {
			const folder = bookConfig?.folders?.[role];
			if (folder) folders[role] = [folder];
		}

		const reader = new PlotGridReader(this.app, root, {
			folders,
			systemFieldMap: bookConfig?.systemFieldMap,
			fieldMappings: bookConfig?.fieldMappings ?? [],
		});
		const arcs = await reader.readArcs();
		const subplots = reader.readSubplots();
		const mechanics = reader.readMechanics();

		const cols: Array<{ kind: 'arc' | 'subplot' | 'mechanic'; col: { id: string; name: string; columnOrder: number; subcolumnNames?: string[]; subcolumns?: Array<{ slug: string; label: string }> } }> = [
			...arcs.map(col => ({ kind: 'arc' as const, col })),
			...subplots.map(col => ({ kind: 'subplot' as const, col })),
			...mechanics.map(col => ({ kind: 'mechanic' as const, col })),
		].sort((a, b) => a.col.columnOrder - b.col.columnOrder);

		const expected: ExpectedBeatSection[] = [];
		for (const { kind, col } of cols) {
			const subs = columnSubcolumns(col as any);
			if (subs.length === 0) {
				const sectionId = buildSectionId(kind, col.id, null);
				this.beatSectionLabels.set(sectionId, col.name);
				expected.push({ sectionId, ownerLabel: col.name });
			} else {
				for (const sub of subs) {
					const sectionId = buildSectionId(kind, col.id, sub.slug);
					this.beatSectionLabels.set(sectionId, `${col.name} · ${sub.label}`);
					expected.push({ sectionId, ownerLabel: col.name, subLabel: sub.label });
				}
			}
		}
		return expected;
	}

	private async handleBeatFileOpen(file: TFile): Promise<void> {
		if (this.settings.fillBeatSectionsOnOpen !== true) return;
		if (!this.isBeatFile(file)) return;
		const fm = (this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) as Record<string, unknown>;
		const hasCellKeys = Object.keys(fm).some(k => {
			const lower = k.toLowerCase();
			return lower.startsWith('arc_') || lower.startsWith('subplot_')
				|| lower.startsWith('mechanic_');
		});
		const expected = await this.collectExpectedBeatSections(file);
		if (expected.length === 0 || hasCellKeys) return;
		await new PlotGridWriter(this.app, this).fillMissingSections(file.path, expected);
	}

	private async previewFillBeatSectionsForProject(file: TFile): Promise<void> {
		const expected = await this.collectExpectedBeatSections(file);
		if (expected.length === 0) {
			new Notice('No PlotGrid columns defined to fill in.');
			return;
		}

		const projects = this.projectManager.getProjects();
		const normalizedPath = file.path.toLowerCase();
		const project = projects.find(p => {
			const root = (p.rootFolder ?? '').replace(/\\/g, '/').replace(/\/$/, '').toLowerCase();
			return root && normalizedPath.startsWith(`${root}/`);
		}) ?? this.projectManager.getActiveProject();
		if (!project?.rootFolder) {
			new Notice('No book found for this beat.');
			return;
		}

		const root = project.rootFolder.replace(/\\/g, '/').replace(/\/$/, '');
		const bookFile = this.bookConfigService.getBookFile(project.filePath);
		const bookConfig = bookFile ? this.bookConfigService.getConfigFromCache(bookFile) : null;
		const folders: Partial<Record<string, string[]>> = {};
		for (const role of BOOK_ROLES) {
			const folder = bookConfig?.folders?.[role];
			if (folder) folders[role] = [folder];
		}
		const reader = new PlotGridReader(this.app, root, {
			folders,
			systemFieldMap: bookConfig?.systemFieldMap,
			fieldMappings: bookConfig?.fieldMappings ?? [],
		});
		const beats = await reader.readBeats();
		const targets: BeatSectionFillTarget[] = beats.flatMap(beat => {
			const existing = new Set(beat.bodySectionIds ?? []);
			const missingSections = expected.filter(section => !existing.has(section.sectionId)).length;
			return missingSections > 0
				? [{ filePath: beat.filePath, beatName: beat.name, missingSections }]
				: [];
		});
		if (targets.length === 0) {
			new Notice('All beats already have the required sections.');
			return;
		}

		new FillBeatSectionsModal(this.app, targets, async () => {
			const files = targets.map(target => {
				const targetFile = this.app.vault.getAbstractFileByPath(target.filePath);
				if (!(targetFile instanceof TFile)) {
					throw new Error(`Beat file not found: ${target.filePath}`);
				}
				return targetFile;
			});
			const writer = new PlotGridWriter(this.app, this);
			const backupsCreated = await writer.backup(files);
			if (backupsCreated !== files.length) {
				throw new Error(`Backup covered ${backupsCreated} of ${plural(files.length, 'beat')}. Saving was cancelled.`);
			}

			let updated = 0;
			for (const target of targets) {
				if (await writer.fillMissingSections(target.filePath, expected)) updated++;
			}
			return updated;
		}).open();
	}
}
