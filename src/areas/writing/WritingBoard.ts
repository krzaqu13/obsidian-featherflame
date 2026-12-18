import { setIcon, TFile } from 'obsidian';
import type FeatherFlamePlugin from '../../main';
import { SceneReader } from '../../services/SceneReader';
import { STATUS_ORDER, getStatusCfg } from '../../models/Scene';
import type { Scene, BoardColumn } from '../../models/Scene';
import { SceneDetails } from './SceneDetails';
import { plural } from '../../i18n';

export type BoardGroupBy = 'act' | 'status' | 'chapter';
export type BoardMode    = 'kanban' | 'corkboard';

export class WritingBoard {
	private plugin: FeatherFlamePlugin;
	private container: HTMLElement;
	private reader: SceneReader;
	private inspector: SceneDetails | null = null;
	private selectedScenePath: string | null = null;

	groupBy: BoardGroupBy = 'act';
	boardMode: BoardMode  = 'kanban';

	constructor(plugin: FeatherFlamePlugin, container: HTMLElement) {
		this.plugin    = plugin;
		this.container = container;
		this.reader    = new SceneReader(plugin.app);
	}

	render(): void {
		this.container.empty();

		// Guard: no book
		const project = this.plugin.projectManager.getActiveProject();
		if (!project) {
			this.renderNoProject();
			return;
		}
		// Guard: no folder
		if (!project.rootFolder) {
			this.renderNoFolder(project);
			return;
		}

		const scenes = this.reader.getAllScenes(this.plugin);
		if (scenes.length === 0) { this.renderEmpty(); return; }

		// Main container for the board + details panel
		const layoutWrapper = this.container.createDiv('feather-flame-board-layout');
		const boardArea = layoutWrapper.createDiv('feather-flame-board-main');
		const inspectorPanel = layoutWrapper.createDiv('feather-flame-inspector-panel');
		inspectorPanel.setCssStyles({ display: 'none' });

		this.inspector = new SceneDetails(inspectorPanel, this.plugin, {
			onEdit: (scene) => this.openScene(scene.filePath),
			onDelete: async (scene) => {
				await this.reader.deleteScene(scene.filePath);
				this.selectedScenePath = null;
				this.rerender();
			},
			onRefresh: () => this.rerender(),
			onStatusChange: async (scene, status) => {
				await this.reader.updateScene(scene.filePath, { status });
				this.rerender();
			},
			onClose: () => {
				this.selectedScenePath = null;
				this.updateCardSelection();
			},
		});

		this.renderBoard(boardArea, this.buildColumns(scenes));

		// Restore the selection and panel if it was open
		if (this.selectedScenePath) {
			const activeScene = scenes.find(s => s.filePath === this.selectedScenePath);
			if (activeScene) {
				this.inspector.show(activeScene);
				this.updateCardSelection();
			}
		}
	}

	rerender(): void {
		const prevSelected = this.selectedScenePath;
		this.render();
		if (prevSelected) {
			this.selectedScenePath = prevSelected;
			const scene = this.reader.getSceneByPath(this.plugin, prevSelected);
			if (scene && this.inspector) {
				this.inspector.show(scene);
				this.updateCardSelection();
			}
		}
	}

	private updateCardSelection(): void {
		const cards = this.container.querySelectorAll('.feather-flame-scene-card');
		cards.forEach((el) => {
			const cardEl = el as HTMLElement;
			if (cardEl.dataset.path === this.selectedScenePath) {
				cardEl.addClass('is-selected');
			} else {
				cardEl.removeClass('is-selected');
			}
		});
	}

	private openScene(filePath: string): void {
		const file = this.plugin.app.vault.getAbstractFileByPath(filePath);
		if (file instanceof TFile) {
			const leaf = this.plugin.app.workspace.getLeaf('tab');
			void leaf.openFile(file);
		} else {
			this.reader.openScene(filePath, true);
		}
	}

	// ── Grouping ──────────────────────────────────────────────────

	private buildColumns(scenes: Scene[]): BoardColumn[] {
		if (this.groupBy === 'status')  return this.groupByStatus(scenes);
		if (this.groupBy === 'chapter') return this.groupByChapter(scenes);
		return this.groupByAct(scenes);
	}

	private groupByAct(scenes: Scene[]): BoardColumn[] {
		return this.genericGroup(
			scenes,
			s => s.act !== undefined ? String(s.act) : 'No act',
			key => isNaN(parseFloat(key)) ? key : `Act ${key}`,
			'act-',
		);
	}

	private groupByChapter(scenes: Scene[]): BoardColumn[] {
		return this.genericGroup(
			scenes,
			s => s.chapter !== undefined ? String(s.chapter) : 'No chapter',
			key => isNaN(parseFloat(key)) ? key : `Chapter ${key}`,
			'ch-',
		);
	}

	private groupByStatus(scenes: Scene[]): BoardColumn[] {
		const map = new Map<string, Scene[]>();
		for (const s of STATUS_ORDER) map.set(s, []);
		for (const scene of scenes) {
			const key = scene.status ?? 'idea';
			if (!map.has(key)) map.set(key, []);
			map.get(key)!.push(scene);
		}
		return Array.from(map.entries())
			.filter(([, sc]) => sc.length > 0)
			.map(([key, sc]) => ({ id: `status-${key}`, title: getStatusCfg(key).label, scenes: sc }));
	}

	private genericGroup(
		scenes: Scene[],
		getKey: (s: Scene) => string,
		getTitle: (key: string) => string,
		prefix: string,
	): BoardColumn[] {
		const map = new Map<string, Scene[]>();
		for (const scene of scenes) {
			const key = getKey(scene);
			if (!map.has(key)) map.set(key, []);
			map.get(key)!.push(scene);
		}
		const sorted = Array.from(map.keys()).sort((a, b) => {
			const na = parseFloat(a), nb = parseFloat(b);
			if (!isNaN(na) && !isNaN(nb)) return na - nb;
			if (!isNaN(na)) return -1;
			if (!isNaN(nb)) return  1;
			return a.localeCompare(b);
		});
		return sorted.map(key => ({ id: `${prefix}${key}`, title: getTitle(key), scenes: map.get(key)! }));
	}

	// ── Rendering ─────────────────────────────────────────────────

	private renderBoard(boardArea: HTMLElement, columns: BoardColumn[]): void {
		const board = boardArea.createDiv('feather-flame-board');
		for (const col of columns) this.renderColumn(board, col);
	}

	private renderColumn(board: HTMLElement, col: BoardColumn): void {
		const colEl  = board.createDiv('feather-flame-board-column');
		const header = colEl.createDiv('feather-flame-board-column-header');
		header.createSpan({ cls: 'feather-flame-board-column-title', text: col.title });
		header.createSpan({ cls: 'feather-flame-board-column-count', text: String(col.scenes.length) });
		const list = colEl.createDiv('feather-flame-board-column-list');
		for (const scene of col.scenes) this.renderCard(list, scene);
	}

	private renderCard(container: HTMLElement, scene: Scene): void {
		const cfg  = getStatusCfg(scene.status);
		const card = container.createDiv('feather-flame-scene-card');
		card.dataset.path = scene.filePath;
		card.style.setProperty('--card-status-color', cfg.color);

		if (this.selectedScenePath === scene.filePath) {
			card.addClass('is-selected');
		}

		const body   = card.createDiv('feather-flame-scene-card-body');
		const header = body.createDiv('feather-flame-scene-card-header');

		header.createSpan({ cls: 'feather-flame-scene-card-seq', text: this.formatSeq(scene) });
		const icon = header.createSpan({ cls: 'feather-flame-scene-card-status-icon' });
		setIcon(icon, cfg.icon);
		icon.style.color = cfg.color;

		body.createDiv({ cls: 'feather-flame-scene-card-title', text: scene.title || 'Untitled' });

		const textContent = scene.synopsis || scene.summary;
		if (textContent) {
			const max  = 120;
			const text = textContent.length > max
				? textContent.slice(0, max).trimEnd() + '…'
				: textContent;
			body.createDiv({ cls: 'feather-flame-scene-card-synopsis', text });
		}

		const footer = body.createDiv('feather-flame-scene-card-footer');
		if (scene.wordcount !== undefined)
			footer.createSpan({ cls: 'feather-flame-scene-card-wordcount', text: plural(scene.wordcount, 'word') });
		if (scene.pov)
			footer.createSpan({ cls: 'feather-flame-scene-card-pov', text: scene.pov });

		// Single click → opens the scene details (inspector)
		card.addEventListener('click', (e) => {
			e.stopPropagation();
			this.selectedScenePath = scene.filePath;
			this.updateCardSelection();
			this.inspector?.show(scene);
		});

		// Double click → opens the scene file in a new tab
		card.addEventListener('dblclick', (e) => {
			e.stopPropagation();
			this.openScene(scene.filePath);
		});
	}

	// ── Empty states ──────────────────────────────────────────────

	private renderNoProject(): void {
		const ph = this.container.createDiv('feather-flame-placeholder');
		setIcon(ph.createDiv({ cls: 'feather-flame-placeholder-icon' }), 'folder-open');
		ph.createEl('h2', { cls: 'feather-flame-placeholder-title', text: 'No active book' });
		ph.createEl('p',  { cls: 'feather-flame-placeholder-subtitle', text: 'Select or create a book in the selector on the left.' });
	}

	private renderNoFolder(project: { title: string }): void {
		const ph = this.container.createDiv('feather-flame-placeholder');
		setIcon(ph.createDiv({ cls: 'feather-flame-placeholder-icon' }), 'folder-x');
		ph.createEl('h2', { cls: 'feather-flame-placeholder-title', text: 'No book folder' });
		ph.createEl('p',  { cls: 'feather-flame-placeholder-subtitle', text: `Book “${project.title}” has no folder set. Set it in Manage books.` });
	}

	private renderEmpty(): void {
		const ph = this.container.createDiv('feather-flame-placeholder');
		setIcon(ph.createDiv({ cls: 'feather-flame-placeholder-icon' }), 'columns-2');
		ph.createEl('h2', { cls: 'feather-flame-placeholder-title', text: 'No scenes' });
		ph.createEl('p',  { cls: 'feather-flame-placeholder-subtitle', text: 'Add files with frontmatter type: scene or Class: Scene to the book folder.' });
	}

	private formatSeq(scene: Scene): string {
		const act = scene.act      !== undefined ? String(scene.act).padStart(2, '0')      : '??';
		const seq = scene.sequence !== undefined ? String(scene.sequence).padStart(2, '0') : (scene.id ? String(scene.id) : '??');
		return `${act}·${seq}`;
	}
}

