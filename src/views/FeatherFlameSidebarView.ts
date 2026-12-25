import { ItemView, WorkspaceLeaf, TFile, TFolder, Menu, setIcon } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import {
	FEATHER_FLAME_SIDEBAR_VIEW_TYPE,
	FEATHER_FLAME_EVENT_AREA_CHANGED,
	FEATHER_FLAME_EVENT_TAB_CHANGED,
	FEATHER_FLAME_EVENT_SELECT_COLUMN,
	FEATHER_FLAME_EVENT_ARC_STUDIO_CHANGED,
	AREA_ORDER,
	TAB_FOLDER_MAP,
	type AreaId,
} from '../constants';
import { getActiveTab } from '../areas/AreaRouter';
import { renderStudioArcSidebar } from '../areas/worldbuilding/characterArcs/StudioArcSidebar';
import { renderProjectSelector } from './ProjectSelector';
import { FeatherFlameMainView } from './FeatherFlameMainView';
import { PlotGridReader, cellValue, visibleColumnSubcolumns } from '../services/PlotGridReader';
import { BOOK_ROLES } from '../models/BookConfig';
import { plural } from '../i18n';
import type { Beat } from '../models/Beat';
import type { Arc } from '../models/Arc';
import type { Subplot } from '../models/Subplot';
import type { Mechanic } from '../models/Mechanic';

type GridColumn = Arc | Subplot | Mechanic;
type ColumnType = 'arc' | 'subplot' | 'mechanic';

/** Dane potrzebne do karty pliku w podglądzie folderu. */
interface FileCardData {
	title: string;
	color: string;
	owner?: string;
	subcolumns: number;
	definitions: number;
	filled: number;
	total: number;
	/** Ustawione dla plików, które są kolumnami PlotGridu (Arc/Subplot/Mechanic). */
	columnType?: ColumnType;
}

const COLUMN_SELECT_TABS = new Set(['arcs', 'subplots', 'mechanics']);


function asText(value: unknown): string | undefined {
	if (typeof value === 'string' && value.trim()) return value.trim();
	if (Array.isArray(value) && typeof value[0] === 'string' && value[0].trim()) return value[0].trim();
	return undefined;
}

function asList(value: unknown): string[] {
	if (!value) return [];
	if (Array.isArray(value)) return value.map(String).map(s => s.trim()).filter(Boolean);
	const text = asText(value);
	return text ? [text] : [];
}

/** "[[Merharin|Merharin]]" → "Merharin". */
function linkAlias(value: string): string {
	const withAlias = value.match(/\[\[.*?\|(.*?)\]\]/);
	if (withAlias?.[1]) return withAlias[1].trim();
	const bare = value.match(/\[\[(.*?)\]\]/);
	if (bare?.[1]) {
		const parts = bare[1].split('/');
		return (parts[parts.length - 1] ?? bare[1]).trim();
	}
	return value.trim();
}

function normalizePath(path: string): string {
	return path.replace(/\\/g, '/').replace(/\/$/, '').toLowerCase();
}

export class FeatherFlameSidebarView extends ItemView {
	private plugin: FeatherFlamePlugin;
	private projectSelectorWrap: HTMLElement | null = null;
	private areaSidebarEl: HTMLElement | null = null;
	private navEl: HTMLElement | null = null;
	private backBtn: HTMLButtonElement | null = null;
	private crumbsEl: HTMLElement | null = null;
	private listEl: HTMLElement | null = null;
	/** Ścieżka folderu względem folderu bazowego zakładki (np. "Podfolder/Wnętrze"). */
	private currentFolderPath = '';
	/** Statystyki kolumn PlotGridu indeksowane ścieżką pliku. */
	private cardData: Map<string, FileCardData> = new Map();
	private refreshToken = 0;

	constructor(leaf: WorkspaceLeaf, plugin: FeatherFlamePlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return FEATHER_FLAME_SIDEBAR_VIEW_TYPE;
	}

	getDisplayText(): string {
		return 'Sidebar';
	}

	getIcon(): string {
		return 'layout-sidebar';
	}

	async onOpen(): Promise<void> {
		this.containerEl.addClass('feather-flame-leaf-content');
		const viewHeader = this.containerEl.querySelector('.view-header') as HTMLElement | null;
		if (viewHeader) viewHeader.style.display = 'none';

		const container = (this.containerEl.children[1] || this.containerEl) as HTMLElement;
		container.empty();
		container.addClass('feather-flame-sidebar');
		container.addClass('feather-flame-file-browser');

		// ── Sekcja 1: Inner Sidebar (Projekt + Obszary) ───────────────
		const innerSidebarEl = container.createDiv('feather-flame-inner-sidebar');

		this.projectSelectorWrap = innerSidebarEl.createDiv('feather-flame-project-selector-wrapper');
		this.renderProjectSelector();

		this.areaSidebarEl = innerSidebarEl.createDiv('feather-flame-area-sidebar');
		this.renderAreaSidebar(this.plugin.areaManager.getCurrentAreaId());

		// ── Sekcja 2: Nawigacja po folderach zamiast drzewa ───────────
		const browserSection = container.createDiv('feather-flame-browser-section');
		const header = browserSection.createDiv('feather-flame-browser-header');
		this.navEl = header.createDiv('feather-flame-browser-nav');
		this.backBtn = this.navEl.createEl('button', {
			cls: 'feather-flame-browser-back is-hidden',
			attr: { type: 'button', 'aria-label': 'Back', 'data-tooltip-position': 'top' },
		});
		setIcon(this.backBtn.createSpan({ cls: 'feather-flame-browser-back-chevron' }), 'chevron-left');
		this.backBtn.addEventListener('click', () => this.goBack());
		this.crumbsEl = this.navEl.createDiv('feather-flame-browser-crumbs');

		this.listEl = browserSection.createDiv('feather-flame-browser-list');
		void this.refreshFileTree();

		// ── Obsługa zdarzeń w workspace ──────────────────────────────
		this.registerEvent(
			this.app.workspace.on(FEATHER_FLAME_EVENT_AREA_CHANGED as any, ((areaId: AreaId) => {
				this.setAreaActive(areaId);
				this.resetNavigation();
				void this.refreshFileTree();
			}) as any),
		);

		this.registerEvent(
			this.app.workspace.on(FEATHER_FLAME_EVENT_TAB_CHANGED as any, () => {
				this.resetNavigation();
				void this.refreshFileTree();
			}),
		);

		this.registerEvent(
			this.app.workspace.on(FEATHER_FLAME_EVENT_ARC_STUDIO_CHANGED as any, () => {
				const areaId = this.plugin.areaManager.getCurrentAreaId();
				const tabId = this.plugin.areaManager.getActiveTabForArea(areaId);
				if (areaId === 'worldbuilding' && tabId === 'characters') {
					void this.refreshFileTree();
				}
			}),
		);

		this.registerEvent(
			this.app.workspace.on('feather-flame:project-changed' as any, () => {
				this.resetNavigation();
				this.renderProjectSelector();
				this.renderAreaSidebar(this.plugin.areaManager.getCurrentAreaId());
				void this.refreshFileTree();
			}),
		);

		this.registerEvent(this.app.vault.on('create', () => void this.refreshFileTree()));
		this.registerEvent(this.app.vault.on('delete', () => void this.refreshFileTree()));
		this.registerEvent(this.app.vault.on('rename', () => void this.refreshFileTree()));
		this.registerEvent(
			this.app.workspace.on('active-leaf-change', (leaf) => {
				if (leaf?.view instanceof FeatherFlameMainView) {
					const areaId = leaf.view.areaId;
					if (areaId && areaId !== this.plugin.areaManager.getCurrentAreaId()) {
						this.plugin.areaManager.setCurrentArea(areaId);
					}
				}
				this.highlightActiveFile();
			}),
		);
	}

	async onClose(): Promise<void> {
		this.projectSelectorWrap = null;
		this.areaSidebarEl = null;
		this.navEl = null;
		this.backBtn = null;
		this.crumbsEl = null;
		this.listEl = null;
		this.cardData.clear();
	}

	// ── Project Selector ─────────────────────────────────────────

	private renderProjectSelector(): void {
		if (!this.projectSelectorWrap) return;
		this.projectSelectorWrap.empty();
		renderProjectSelector(this.projectSelectorWrap, this.plugin, () => {
			this.resetNavigation();
			this.renderAreaSidebar(this.plugin.areaManager.getCurrentAreaId());
			void this.refreshFileTree();
		});
	}

	// ── Area Sidebar ─────────────────────────────────────────────

	private renderAreaSidebar(currentAreaId: AreaId): void {
		if (!this.areaSidebarEl) return;
		this.areaSidebarEl.empty();
		for (const areaId of AREA_ORDER) {
			const config = this.plugin.areaManager.getAreaConfig(areaId);
			const btn = this.areaSidebarEl.createDiv({
				cls: `feather-flame-area-btn${areaId === currentAreaId ? ' is-active' : ''}`,
				attr: { 'aria-label': config.label, 'data-tooltip-position': 'right' },
			});
			setIcon(btn.createSpan({ cls: 'feather-flame-area-icon' }), config.icon);
			btn.addEventListener('click', async () => {
				this.plugin.areaManager.setCurrentArea(areaId);
				await this.plugin.openAreaView(areaId);
			});
		}
	}

	private setAreaActive(areaId: AreaId): void {
		if (!this.areaSidebarEl) return;
		this.areaSidebarEl.querySelectorAll('.feather-flame-area-btn').forEach((btn, index) => {
			btn.classList.toggle('is-active', AREA_ORDER[index] === areaId);
		});
	}

	// ── Nawigacja po folderach ───────────────────────────────────

	private resetNavigation(): void {
		this.currentFolderPath = '';
		this.cardData.clear();
	}

	private goToFolder(relativePath: string): void {
		this.currentFolderPath = relativePath;
		void this.refreshFileTree();
	}

	private goBack(): void {
		const separator = this.currentFolderPath.lastIndexOf('/');
		this.currentFolderPath = separator >= 0
			? this.currentFolderPath.slice(0, separator)
			: '';
		void this.refreshFileTree();
	}

	private renderBreadcrumbs(baseRelPath: string | null): void {
		if (!this.crumbsEl) return;
		this.crumbsEl.empty();
		if (this.backBtn) {
			this.backBtn.classList.toggle('is-hidden', !this.currentFolderPath);
		}

		const labels: string[] = [
			baseRelPath ? `Files: ${baseRelPath.split('/').pop() ?? baseRelPath}` : 'Files',
			...this.currentFolderPath.split('/').filter(Boolean),
		];

		labels.forEach((label, index) => {
			if (index > 0) {
				this.crumbsEl!.createSpan({ cls: 'feather-flame-browser-crumb-sep', text: '›' });
			}
			this.crumbsEl!.createSpan({ cls: 'feather-flame-browser-crumb', text: label });
		});
	}

	// ── Odświeżanie panelu ───────────────────────────────────────

	private async refreshFileTree(): Promise<void> {
		if (!this.listEl) return;
		const token = ++this.refreshToken;

		const project = this.plugin.projectManager.getActiveProject();
		if (!project?.rootFolder) {
			this.renderBreadcrumbs(null);
			this.listEl.empty();
			this.listEl.createDiv({
				cls: 'feather-flame-browser-empty',
				text: 'Select an active book in the book selector to browse files.',
			});
			return;
		}

		const projectRoot = project.rootFolder.replace(/\\/g, '/').replace(/\/$/, '');
		const currentAreaId = this.plugin.areaManager.getCurrentAreaId();
		const currentTabId = this.plugin.areaManager.getActiveTabForArea(currentAreaId);
		const activeTab = getActiveTab(currentAreaId, currentTabId);
		const baseRelPath = this.getAssignedFolderForTab(projectRoot, activeTab?.id ?? '');

		this.renderBreadcrumbs(baseRelPath);

		// In Worldbuilding -> Characters (root level), show Arc cards at the very top
		// and characters without arcs (plus any remaining files/subfolders) below.
		if (
			currentAreaId === 'worldbuilding'
			&& currentTabId === 'characters'
			&& !this.currentFolderPath
		) {
			const bridge = this.plugin.getArcStudioSidebarBridge();
			if (bridge) {
				this.listEl.empty();
				this.listEl.addClass('ff-wb-arc-studio-sidebar-host');
				const knownPaths = new Set<string>();
				for (const arc of bridge.arcs) {
					if (arc.filePath) knownPaths.add(normalizePath(arc.filePath));
				}
				for (const ch of bridge.characters) {
					knownPaths.add(normalizePath(ch.filePath));
				}

				const selectedArcId = bridge.selection?.kind === 'arc' ? bridge.selection.arcId : undefined;
				const selectedCharPath = bridge.selection?.kind === 'character' ? bridge.selection.filePath : undefined;

				renderStudioArcSidebar(this.listEl, {
					arcs: bridge.arcs,
					characters: bridge.characters,
					beats: bridge.beats,
					profile: bridge.profile,
					selectedArcId,
					selectedCharacterPath: selectedCharPath,
					inLeftSidebar: true,
					onSelectArc: (arcId) => bridge.onSelectArc(arcId),
					onSelectCharacter: (filePath) => bridge.onSelectCharacter(filePath),
					onCreateArcForCharacter: (name) => bridge.onCreateArcForCharacter(name),
					onArcContextMenu: (ev, arc) => {
						const file = this.app.vault.getAbstractFileByPath(arc.filePath);
						if (file instanceof TFile) {
							this.showFileMenu(ev, file, {
								title: arc.name,
								color: arc.color,
								owner: arc.owner,
								subcolumns: arc.subcolumnNames.length,
								definitions: Object.keys(arc.definitions ?? {}).length,
								filled: 0,
								total: 0,
								columnType: 'arc',
							});
						}
					},
					onCharacterContextMenu: (ev, ch) => {
						const file = this.app.vault.getAbstractFileByPath(ch.filePath);
						if (file instanceof TFile) {
							this.showFileMenu(ev, file, this.getGenericCardData(file));
						}
					},
				});

				// Keep any subfolders and non-character/non-arc files accessible below.
				const basePath = baseRelPath ? `${projectRoot}/${baseRelPath}` : projectRoot;
				const currentNorm = normalizePath(basePath);
				const extraFolders = this.app.vault.getAllLoadedFiles()
					.filter((item): item is TFolder =>
						item instanceof TFolder && normalizePath(item.parent?.path ?? '') === currentNorm)
					.sort((a, b) => a.name.localeCompare(b.name));
				const extraFiles = this.app.vault.getMarkdownFiles()
					.filter(file =>
						normalizePath(file.parent?.path ?? '') === currentNorm
						&& !knownPaths.has(normalizePath(file.path)))
					.sort((a, b) => a.basename.localeCompare(b.basename));

				if (extraFolders.length > 0 || extraFiles.length > 0) {
					this.listEl.createDiv({
						cls: 'ff-arc-eyebrow ff-arc-sidebar-extra-heading',
						text: 'Other files',
					});
					for (const folder of extraFolders) {
						this.renderFolderItem(folder, folder.name);
					}
					for (const file of extraFiles) {
						this.renderFileCard(file);
					}
				}
				return;
			}
		}

		this.listEl.removeClass('ff-wb-arc-studio-sidebar-host');

		// Statystyki kolumn (owner, podkolumny, definicje, komórki) liczymy
		// tym samym readerem co PlotGrid — karty są z nimi spójne.
		this.cardData = await this.loadCardData(project.filePath, projectRoot);
		if (token !== this.refreshToken) return;

		this.listEl.empty();
		const basePath = baseRelPath ? `${projectRoot}/${baseRelPath}` : projectRoot;
		const currentPath = this.currentFolderPath
			? `${basePath}/${this.currentFolderPath}`
			: basePath;
		const currentNorm = normalizePath(currentPath);

		const folders = this.app.vault.getAllLoadedFiles()
			.filter((item): item is TFolder =>
				item instanceof TFolder && normalizePath(item.parent?.path ?? '') === currentNorm)
			.sort((a, b) => a.name.localeCompare(b.name));

		const files = this.app.vault.getMarkdownFiles()
			.filter(file => normalizePath(file.parent?.path ?? '') === currentNorm)
			.sort((a, b) => a.basename.localeCompare(b.basename));

		if (folders.length === 0 && files.length === 0) {
			this.listEl.createDiv({
				cls: 'feather-flame-browser-empty',
				text: this.currentFolderPath
					? `Folder "${this.currentFolderPath}" is empty.`
					: 'No files or folders in this book.',
			});
			return;
		}

		for (const folder of folders) {
			const relativePath = this.currentFolderPath
				? `${this.currentFolderPath}/${folder.name}`
				: folder.name;
			this.renderFolderItem(folder, relativePath);
		}

		for (const file of files) {
			this.renderFileCard(file);
		}
	}

	private getAssignedFolderForTab(projectRoot: string, tabId: string): string | null {
		const candidates = TAB_FOLDER_MAP[tabId.toLowerCase()];
		if (!candidates) {
			// np. 'plotgrid', 'board', 'timeline', 'overview', 'stats' itp. -> domyślny widok bez filtra
			return null;
		}

		// 1. Sprawdź dokładną ścieżkę w vaulcie
		for (const cand of candidates) {
			const fullPath = `${projectRoot}/${cand}`;
			const item = this.app.vault.getAbstractFileByPath(fullPath);
			if (item instanceof TFolder) {
				return cand;
			}
		}

		// 2. Sprawdź case-insensitive wśród bezpośrednich podfolderów projectRoot
		const projectFolder = this.app.vault.getAbstractFileByPath(projectRoot);
		if (projectFolder instanceof TFolder) {
			const match = projectFolder.children.find(
				(c): c is TFolder =>
					c instanceof TFolder &&
					candidates.some(cand => cand.toLowerCase() === c.name.toLowerCase())
			);
			if (match) {
				return match.name;
			}
		}

		return candidates[0] ?? null;
	}

	// ── Statystyki do kart ───────────────────────────────────────

	private async loadCardData(bookPath: string, projectRoot: string): Promise<Map<string, FileCardData>> {
		const result = new Map<string, FileCardData>();
		const bookFile = this.plugin.bookConfigService?.getBookFile(bookPath);
		const bookConfig = bookFile
			? this.plugin.bookConfigService.getConfigFromCache(bookFile)
			: null;

		const folders: Partial<Record<string, string[]>> = {};
		for (const role of BOOK_ROLES) {
			const folder = bookConfig?.folders?.[role];
			if (folder) folders[role] = [folder];
		}

		const reader = new PlotGridReader(this.app, projectRoot, {
			folders,
			systemFieldMap: bookConfig?.systemFieldMap,
			fieldMappings: bookConfig?.fieldMappings ?? [],
		});

		const beats = await reader.readBeats();
		const arcs = await reader.readArcs();
		const subplots = reader.readSubplots();
		const mechanics = reader.readMechanics();

		this.addColumnStats(result, arcs, beats, 'arc');
		this.addColumnStats(result, subplots, beats, 'subplot');
		this.addColumnStats(result, mechanics, beats, 'mechanic');
		return result;
	}

	private addColumnStats(
		target: Map<string, FileCardData>,
		columns: GridColumn[],
		beats: Beat[],
		columnType: ColumnType,
	): void {
		for (const column of columns) {
			const visible = visibleColumnSubcolumns(column);
			const leaves: Array<string | null> = visible.length > 0 ? visible.map(s => s.slug) : [null];

			let filled = 0;
			for (const beat of beats) {
				for (const sub of leaves) {
					if (cellValue(beat, column.id, sub, columnType).length > 0) filled++;
				}
			}

			target.set(column.filePath, {
				title: column.name,
				color: column.color,
				owner: 'owner' in column ? column.owner : undefined,
				subcolumns: visible.length,
				definitions: 'definitions' in column
					? Object.keys(column.definitions ?? {}).length
					: 0,
				filled,
				total: beats.length * leaves.length,
				columnType,
			});
		}
	}

	private getGenericCardData(file: TFile): FileCardData {
		const fm = (this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) as Record<string, unknown>;
		const title = asText(fm['name']) ?? asText(fm['title']) ?? asText(fm['Title']) ?? file.basename;
		const owner = asText(fm['owner']) ?? asText(fm['Owner']);
		const definitions = fm['definitions'];
		return {
			title,
			color: asText(fm['color']) ?? '#c9a24a',
			owner: owner ? linkAlias(owner) : undefined,
			subcolumns: asList(fm['subcolumns']).length,
			definitions: definitions && typeof definitions === 'object' && !Array.isArray(definitions)
				? Object.keys(definitions as Record<string, unknown>).length
				: 0,
			filled: 0,
			total: 0,
		};
	}

	// ── Renderowanie ─────────────────────────────────────────────

	private renderFolderItem(folder: TFolder, relativePath: string): void {
		if (!this.listEl) return;
		const item = this.listEl.createDiv('feather-flame-folder-item');
		item.setAttribute('data-folder-path', relativePath);
		setIcon(item.createSpan({ cls: 'feather-flame-folder-chevron' }), 'chevron-right');
		setIcon(item.createSpan({ cls: 'feather-flame-folder-icon' }), 'folder');
		item.createSpan({ cls: 'feather-flame-folder-name', text: folder.name });

		const fileCount = this.app.vault.getMarkdownFiles()
			.filter(file => normalizePath(file.parent?.path ?? '') === normalizePath(folder.path)).length;
		if (fileCount > 0) {
			item.createSpan({ cls: 'feather-flame-folder-count', text: String(fileCount) });
		}

		item.addEventListener('click', () => this.goToFolder(relativePath));
	}

	private renderFileCard(file: TFile): void {
		if (!this.listEl) return;
		const data = this.cardData.get(file.path) ?? this.getGenericCardData(file);
		const isActive = this.app.workspace.getActiveFile()?.path === file.path;

		const card = this.listEl.createDiv({
			cls: `feather-flame-file-card${isActive ? ' is-active' : ''}`,
			attr: { 'data-path': file.path },
		});

		const head = card.createDiv('feather-flame-file-card-head');
		const colorEl = head.createSpan({ cls: 'feather-flame-file-card-color' });
		colorEl.style.background = data.color;
		head.createSpan({ cls: 'feather-flame-file-card-title', text: data.title });

		const info = [
			data.owner ? `owner: ${data.owner}` : null,
			data.subcolumns > 0 ? `subcolumns: ${data.subcolumns}` : 'no subcolumns',
			data.definitions > 0 ? `definitions: ${data.definitions}` : null,
		].filter(Boolean);
		if (info.length > 0) {
			card.createDiv({ cls: 'feather-flame-file-card-subinfo', text: info.join(' · ') });
		}
		if (data.total > 0) {
			card.createDiv({
				cls: 'feather-flame-file-card-progress',
				text: `${data.filled} of ${plural(data.total, 'cell')} filled in`,
			});
		}

		card.addEventListener('click', (event: MouseEvent) => {
			if (data.columnType && this.isColumnSelectTab()) {
				this.selectColumnInPlotGrid(file);
				return;
			}
			this.openFile(file, event.ctrlKey || event.metaKey);
		});

		card.addEventListener('contextmenu', (event: MouseEvent) => {
			event.preventDefault();
			event.stopPropagation();
			this.showFileMenu(event, file, data);
		});
	}

	private isColumnSelectTab(): boolean {
		const areaId = this.plugin.areaManager.getCurrentAreaId();
		if (areaId !== 'plotgrid') return false;
		const tabId = this.plugin.areaManager.getActiveTabForArea(areaId);
		return COLUMN_SELECT_TABS.has(tabId);
	}

	private selectColumnInPlotGrid(file: TFile): void {
		this.app.workspace.trigger(
			FEATHER_FLAME_EVENT_SELECT_COLUMN as any,
			{ filePath: file.path } as any,
		);
	}

	private openFile(file: TFile, newTab: boolean = false): void {
		void this.app.workspace.openLinkText(file.path, '', newTab);
	}

	private showFileMenu(event: MouseEvent, file: TFile, data: FileCardData): void {
		const menu = new Menu();
		menu.addItem(item => item
			.setTitle('Open file')
			.setIcon('file-text')
			.onClick(() => this.openFile(file, true)));
		menu.addItem(item => item
			.setTitle('Open in split')
			.setIcon('columns-2')
			.onClick(() => void this.app.workspace.openLinkText(file.path, '', 'split')));
		menu.addItem(item => item
			.setTitle('Open in new window')
			.setIcon('window')
			.onClick(() => void this.app.workspace.openLinkText(file.path, '', 'window')));
		menu.addSeparator();
		if (data.columnType) {
			menu.addItem(item => item
				.setTitle('Select in PlotGrid')
				.setIcon('layout-grid')
				.onClick(() => this.selectColumnInPlotGrid(file)));
		}
		menu.addItem(item => item
			.setTitle('Copy file path')
			.setIcon('link')
			.onClick(() => void navigator.clipboard.writeText(file.path)));
		menu.showAtMouseEvent(event);
	}

	private highlightActiveFile(): void {
		if (!this.listEl) return;
		const activePath = this.app.workspace.getActiveFile()?.path;
		this.listEl.querySelectorAll('.feather-flame-file-card').forEach(el => {
			el.classList.toggle('is-active', el.getAttribute('data-path') === activePath);
		});
	}
}
