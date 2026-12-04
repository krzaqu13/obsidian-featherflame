import { ItemView, WorkspaceLeaf, TFile, TFolder, setIcon } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import {
	FEATHER_FLAME_SIDEBAR_VIEW_TYPE,
	FEATHER_FLAME_EVENT_AREA_CHANGED,
	FEATHER_FLAME_EVENT_TAB_CHANGED,
	AREA_ORDER,
	TAB_FOLDER_MAP,
	type AreaId,
} from '../constants';
import type { AreaConfig } from '../models/Area';
import { getActiveTab } from '../areas/AreaRouter';
import { renderProjectSelector } from './ProjectSelector';
import { FeatherFlameMainView } from './FeatherFlameMainView';

interface FileTreeNode {
	files: TFile[];
	children: Map<string, FileTreeNode>;
}

export class FeatherFlameSidebarView extends ItemView {
	private plugin: FeatherFlamePlugin;
	private projectSelectorWrap: HTMLElement | null = null;
	private areaSidebarEl: HTMLElement | null = null;
	private listEl: HTMLElement | null = null;
	private headerTitleEl: HTMLElement | null = null;
	private collapsedFoldersByKey: Map<string, Set<string>> = new Map();
	private initializedKeys: Set<string> = new Set();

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

		// ── Sekcja 2: Drzewo plików pod selektorem obszarów ────────────
		const browserSection = container.createDiv('feather-flame-browser-section');
		const header = browserSection.createDiv('feather-flame-browser-header');
		this.headerTitleEl = header.createSpan({ cls: 'feather-flame-browser-title', text: 'Pliki' });

		this.listEl = browserSection.createDiv('feather-flame-browser-list');
		this.refreshFileTree();

		// ── Obsługa zdarzeń w workspace ──────────────────────────────
		this.registerEvent(
			this.app.workspace.on(FEATHER_FLAME_EVENT_AREA_CHANGED as any, ((areaId: AreaId) => {
				this.setAreaActive(areaId);
				this.refreshFileTree();
			}) as any),
		);

		this.registerEvent(
			this.app.workspace.on(FEATHER_FLAME_EVENT_TAB_CHANGED as any, () => {
				this.refreshFileTree();
			}),
		);

		this.registerEvent(
			this.app.workspace.on('feather-flame:project-changed' as any, () => {
				this.collapsedFoldersByKey.clear();
				this.initializedKeys.clear();
				this.renderProjectSelector();
				const currentAreaId = this.plugin.areaManager.getCurrentAreaId();
				this.renderAreaSidebar(currentAreaId);
				this.refreshFileTree();
			}),
		);

		this.registerEvent(this.app.vault.on('create', () => this.refreshFileTree()));
		this.registerEvent(this.app.vault.on('delete', () => this.refreshFileTree()));
		this.registerEvent(this.app.vault.on('rename', () => this.refreshFileTree()));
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
		this.listEl = null;
		this.headerTitleEl = null;
	}

	// ── Project Selector ─────────────────────────────────────────

	private renderProjectSelector(): void {
		if (!this.projectSelectorWrap) return;
		this.projectSelectorWrap.empty();
		renderProjectSelector(this.projectSelectorWrap, this.plugin, () => {
			this.collapsedFoldersByKey.clear();
			this.initializedKeys.clear();
			const currentAreaId = this.plugin.areaManager.getCurrentAreaId();
			this.renderAreaSidebar(currentAreaId);
			this.refreshFileTree();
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

	// ── File Tree (pod sekcją inner sidebar) ──────────────────────

	private refreshFileTree(): void {
		if (!this.listEl) return;
		this.listEl.empty();

		const project = this.plugin.projectManager.getActiveProject();
		if (!project?.rootFolder) {
			if (this.headerTitleEl) this.headerTitleEl.setText('Pliki');
			this.listEl.createDiv({
				cls: 'feather-flame-browser-empty',
				text: 'Wybierz aktywną książkę w selektorze projektów, aby przeglądać pliki.',
			});
			return;
		}

		const projectRoot = project.rootFolder.replace(/\\/g, '/').replace(/\/$/, '');
		const currentAreaId = this.plugin.areaManager.getCurrentAreaId();
		const currentTabId = this.plugin.areaManager.getActiveTabForArea(currentAreaId);
		const activeTab = getActiveTab(currentAreaId, currentTabId);
		const tabId = activeTab?.id ?? '';

		// Sprawdź czy podzakładka ma przypisany folder w książce
		const targetFolderRelPath = this.getAssignedFolderForTab(projectRoot, tabId);

		// Tytuł sekcji plików w sidebarze
		if (this.headerTitleEl) {
			if (targetFolderRelPath) {
				this.headerTitleEl.setText(`Pliki: ${targetFolderRelPath}`);
			} else if (activeTab?.label) {
				this.headerTitleEl.setText(`Pliki: ${activeTab.label}`);
			} else {
				this.headerTitleEl.setText(project.title ? `Pliki: ${project.title}` : 'Pliki');
			}
		}

		const { files, folders } = this.getProjectFilesAndFolders(projectRoot, targetFolderRelPath);

		if (files.length === 0 && folders.length === 0) {
			this.listEl.createDiv({
				cls: 'feather-flame-browser-empty',
				text: targetFolderRelPath
					? `Brak plików w folderze "${targetFolderRelPath}".`
					: `Brak plików w książce "${project.title}".`,
			});
			return;
		}

		const collapseKey = `${currentAreaId}:${tabId}`;
		if (!this.initializedKeys.has(collapseKey)) {
			this.initializeCollapsedFolders(collapseKey, files, projectRoot, targetFolderRelPath, folders);
			this.initializedKeys.add(collapseKey);
		}

		// Upewnij się, że przypisany folder jest automatycznie rozwinięty
		if (targetFolderRelPath) {
			const collapsed = this.collapsedFoldersByKey.get(collapseKey);
			if (collapsed) {
				collapsed.delete(targetFolderRelPath);
			}
		}

		this.renderTree(this.listEl, files, projectRoot, collapseKey, folders);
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

	private getProjectFilesAndFolders(
		projectRoot: string,
		targetFolderRelPath: string | null,
	): { files: TFile[]; folders: TFolder[] } {
		const normalizedRoot = projectRoot.replace(/\\/g, '/').replace(/\/$/, '').toLowerCase();
		const allMarkdown = this.app.vault.getMarkdownFiles();
		const allLoaded = this.app.vault.getAllLoadedFiles();
		const allFolders = allLoaded.filter((f): f is TFolder => f instanceof TFolder);

		const filterPrefix = targetFolderRelPath
			? `${normalizedRoot}/${targetFolderRelPath.toLowerCase()}/`
			: null;
		const exactTargetFolder = targetFolderRelPath
			? `${normalizedRoot}/${targetFolderRelPath.toLowerCase()}`
			: null;

		const files = allMarkdown.filter(f => {
			const p = f.path.replace(/\\/g, '/').toLowerCase();
			if (filterPrefix && exactTargetFolder) {
				return p.startsWith(filterPrefix) || p === exactTargetFolder;
			}
			return p.startsWith(normalizedRoot + '/') || p === normalizedRoot;
		});

		const folders = allFolders.filter(f => {
			const p = f.path.replace(/\\/g, '/').toLowerCase();
			if (filterPrefix && exactTargetFolder) {
				return p === exactTargetFolder || p.startsWith(filterPrefix);
			}
			return p.startsWith(normalizedRoot + '/');
		});

		return {
			files: files.sort((a, b) => a.path.localeCompare(b.path)),
			folders: folders.sort((a, b) => a.path.localeCompare(b.path)),
		};
	}

	private buildFileTree(files: TFile[], rootFolder: string, folders?: TFolder[]): FileTreeNode {
		const root: FileTreeNode = { files: [], children: new Map() };
		const normalizedRoot = rootFolder.replace(/\\/g, '/').replace(/\/$/, '');

		// Najpierw zarejestruj foldery
		if (folders) {
			for (const folder of folders) {
				const folderClean = folder.path.replace(/\\/g, '/');
				const relativePath = folderClean.slice(normalizedRoot.length + 1);
				if (!relativePath) continue;
				const parts = relativePath.split('/');
				let node = root;
				for (const part of parts) {
					if (!node.children.has(part)) {
						node.children.set(part, { files: [], children: new Map() });
					}
					node = node.children.get(part)!;
				}
			}
		}

		// Dodaj pliki
		for (const file of files) {
			const fileClean = file.path.replace(/\\/g, '/');
			const relativePath = rootFolder
				? fileClean.slice(normalizedRoot.length + 1)
				: fileClean;
			const parts = relativePath.split('/');
			let node = root;

			for (let i = 0; i < parts.length - 1; i++) {
				const folderName = parts[i]!;
				if (!node.children.has(folderName)) {
					node.children.set(folderName, { files: [], children: new Map() });
				}
				node = node.children.get(folderName)!;
			}
			node.files.push(file);
		}
		return root;
	}

	private initializeCollapsedFolders(
		collapseKey: string,
		files: TFile[],
		rootFolder: string,
		targetFolderRelPath: string | null,
		folders?: TFolder[],
	): void {
		const collapsed = new Set<string>();
		this.collapsedFoldersByKey.set(collapseKey, collapsed);
		const tree = this.buildFileTree(files, rootFolder, folders);
		this.collectFolderPaths(collapsed, tree, '');

		// Jeśli podzakładka ma przypisany folder, upewnij się że ten główny folder jest rozwinięty
		if (targetFolderRelPath) {
			collapsed.delete(targetFolderRelPath);
		}
	}

	private collectFolderPaths(set: Set<string>, node: FileTreeNode, prefix: string): void {
		for (const [name, child] of node.children.entries()) {
			const path = prefix ? `${prefix}/${name}` : name;
			set.add(path);
			this.collectFolderPaths(set, child, path);
		}
	}

	private renderTree(
		container: HTMLElement,
		files: TFile[],
		rootFolder: string,
		collapseKey: string,
		folders?: TFolder[],
	): void {
		const tree = this.buildFileTree(files, rootFolder, folders);
		this.renderTreeNode(container, tree, '', collapseKey);
	}

	private renderTreeNode(
		container: HTMLElement,
		node: FileTreeNode,
		folderPath: string,
		collapseKey: string,
	): void {
		const collapsed = this.collapsedFoldersByKey.get(collapseKey) ?? new Set();

		for (const file of node.files) {
			this.renderFileItem(container, file);
		}

		const sortedFolders = Array.from(node.children.keys()).sort((a, b) => a.localeCompare(b));

		for (const folderName of sortedFolders) {
			const child = node.children.get(folderName)!;
			const fullPath = folderPath ? `${folderPath}/${folderName}` : folderName;
			const isCollapsed = collapsed.has(fullPath);

			const folderEl = container.createDiv('feather-flame-folder-item');
			folderEl.setAttribute('data-folder-path', fullPath);

			const chevronEl = folderEl.createSpan({ cls: 'feather-flame-folder-chevron' });
			setIcon(chevronEl, isCollapsed ? 'chevron-right' : 'chevron-down');

			setIcon(folderEl.createSpan({ cls: 'feather-flame-folder-icon' }), 'folder');
			folderEl.createSpan({ cls: 'feather-flame-folder-name', text: folderName });

			folderEl.addEventListener('click', () => this.toggleFolder(fullPath, collapseKey));

			const childrenEl = container.createDiv('feather-flame-folder-children');
			if (isCollapsed) childrenEl.style.display = 'none';

			this.renderTreeNode(childrenEl, child, fullPath, collapseKey);
		}
	}

	private toggleFolder(folderPath: string, collapseKey: string): void {
		const collapsed = this.collapsedFoldersByKey.get(collapseKey);
		if (!collapsed) return;

		if (collapsed.has(folderPath)) {
			collapsed.delete(folderPath);
		} else {
			collapsed.add(folderPath);
		}
		this.refreshFileTree();
	}

	private renderFileItem(container: HTMLElement, file: TFile): void {
		const activeFile = this.app.workspace.getActiveFile();
		const isActive = activeFile?.path === file.path;

		const item = container.createDiv({
			cls: `feather-flame-file-item${isActive ? ' is-active' : ''}`,
			attr: { 'data-path': file.path },
		});

		setIcon(item.createSpan({ cls: 'feather-flame-file-icon' }), 'file-text');
		item.createSpan({ cls: 'feather-flame-file-name', text: file.basename });

		item.addEventListener('click', (e) => {
			this.app.workspace.openLinkText(file.path, '', e.ctrlKey || e.metaKey);
		});
	}

	private highlightActiveFile(): void {
		if (!this.listEl) return;
		const activeFile = this.app.workspace.getActiveFile();
		this.listEl.querySelectorAll('.feather-flame-file-item').forEach(el => {
			el.classList.toggle('is-active', el.getAttribute('data-path') === activeFile?.path);
		});
	}
}
