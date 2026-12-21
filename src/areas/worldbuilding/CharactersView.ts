import { Notice, setIcon } from 'obsidian';
import type FeatherFlamePlugin from '../../main';
import type { Arc } from '../../models/Arc';
import type { Beat } from '../../models/Beat';
import { BOOK_ROLES } from '../../models/BookConfig';
import type { Character } from '../../models/Character';
import type { ArcElementDef, StructureProfile } from '../../models/StructureProfile';
import {
	FEATHER_FLAME_EVENT_ARC_STUDIO_CHANGED,
	FEATHER_FLAME_EVENT_DATA_CHANGED,
} from '../../constants';
import { PlotGridReader } from '../../services/PlotGridReader';
import {
	getArcFoundationFieldText,
	getProfileAnchors,
	sortBeatsForAxis,
	toggleArcAnchor,
	validateArcAxis,
	type ArcFoundationFieldMeta,
} from '../../services/arcAxisLogic';
import { collectArcAspectNames } from '../../services/arcDefinitionLogic';
import { ArcDefinitionWriter } from '../../services/arcDefinitionWriter';
import {
	saveBeatArcAnchors,
	saveBeatArcPosition,
	saveFrontmatterField,
} from '../../services/frontmatterFieldWriter';
import {
	findCharacterOwnedArcs,
	resolveCharactersFocus,
	type CharactersFocusTarget,
} from '../../services/worldCharactersLogic';
import { ArcDefinitionModal } from '../writing/plotgrid/components/ArcDefinitionModal';
import { CreateEntityModal } from '../writing/plotgrid/components/CreateEntityModal';
import { getEntitySpec } from '../writing/plotgrid/entitySpecs';
import { renderArcStudioLayout } from './characterArcs/ArcStudioLayout';
import type { ArcStudioMode } from './characterArcs/StudioHeaderBar';
import type { CharactersStudioSelection } from './characterArcs/arcStudioTypes';
import { downloadArcChartSvg } from './characterArcs/arcChartExport';

export class CharactersView {
	private plugin: FeatherFlamePlugin;
	private container: HTMLElement;
	private onStateChange?: () => void;
	private readonly arcDefinitionWriter: ArcDefinitionWriter;

	private characters: Character[] = [];
	private arcs: Arc[] = [];
	private beats: Beat[] = [];
	private activeProfile?: StructureProfile;

	// Session state (not persisted in data.json)
	private selection: CharactersStudioSelection | null = null;
	private selectedBeatPath?: string;
	private studioMode: ArcStudioMode = 'chart';
	private showTension = false;
	private showPacing = false;
	private comparisonArcId?: string;
	private pendingFocus: CharactersFocusTarget | null = null;
	private didAutoOpenRightSidebar = false;

	public isLoaded = false;
	private loading = false;

	constructor(
		plugin: FeatherFlamePlugin,
		container: HTMLElement,
		onStateChange?: () => void,
	) {
		this.plugin = plugin;
		this.container = container;
		this.onStateChange = onStateChange;
		this.arcDefinitionWriter = new ArcDefinitionWriter(plugin.app, plugin);
	}

	setContainer(container: HTMLElement): void {
		this.container = container;
	}

	invalidate(): void {
		this.isLoaded = false;
	}

	render(): void {
		const focus = this.plugin.consumePendingCharactersFocus();
		if (focus) {
			if (this.isLoaded) {
				this.applyFocus(focus);
			} else {
				this.pendingFocus = focus;
			}
		}

		this.container.empty();
		this.container.addClass('ff-wb-characters-root');

		const project = this.plugin.projectManager.getActiveProject();
		if (!project?.rootFolder) {
			this.plugin.setArcStudioSidebarBridge(null);
			this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_ARC_STUDIO_CHANGED as any);
			this.renderSetupNotice('Select an active book in settings to browse characters and their arcs.');
			return;
		}

		if (!this.isLoaded) {
			if (!this.loading) {
				this.loading = true;
				void this.loadData().finally(() => {
					this.loading = false;
				});
			}
			return;
		}

		this.renderContent();
	}

	async reload(): Promise<void> {
		this.isLoaded = false;
		if (this.loading) return;
		this.loading = true;
		try {
			await this.loadData();
		} finally {
			this.loading = false;
		}
	}

	buildTopbarControls(rightEl: HTMLElement): void {
		rightEl.empty();

		const activeArc = this.getActiveArc();
		const plotgridBtn = rightEl.createEl('button', {
			cls: 'feather-flame-topbar-mode-btn',
			attr: {
				type: 'button',
				title: 'Go to the Arcs table in PlotGrid',
			},
		});
		setIcon(plotgridBtn.createSpan(), 'trending-up');
		plotgridBtn.createSpan({ text: 'PlotGrid: Arcs' });
		plotgridBtn.addEventListener('click', () => {
			void this.plugin.openPlotGridArc(activeArc?.id);
		});

		const inspectorBtn = rightEl.createEl('button', {
			cls: 'feather-flame-topbar-icon-btn',
			attr: {
				type: 'button',
				'aria-label': 'FeatherFlame sidebar',
				title: 'Otwórz prawy panel FeatherFlame sidebar',
			},
		});
		setIcon(inspectorBtn, 'panel-right');
		inspectorBtn.addEventListener('click', () => {
			void this.plugin.openPlotGridDetails().then(() => this.syncRightSidebar());
		});

		const refreshBtn = rightEl.createEl('button', {
			cls: 'feather-flame-topbar-icon-btn',
			attr: {
				type: 'button',
				'aria-label': 'Rescan',
				title: 'Refresh characters, arcs, and beats',
			},
		});
		setIcon(refreshBtn, 'refresh-cw');
		refreshBtn.addEventListener('click', () => {
			new Notice('Refreshing characters and arcs...');
			void this.reload();
		});

		rightEl.createDiv('feather-flame-topbar-separator');

		const newCharBtn = rightEl.createEl('button', {
			cls: 'feather-flame-topbar-btn-primary',
			attr: { type: 'button' },
		});
		setIcon(newCharBtn.createSpan(), 'plus');
		newCharBtn.createSpan({ text: 'Nowa postać' });
		newCharBtn.addEventListener('click', () => this.openCreateEntity('Character'));
	}

	private async loadData(): Promise<void> {
		const project = this.plugin.projectManager.getActiveProject();
		if (!project?.rootFolder) return;

		const root = project.rootFolder.replace(/\\/g, '/').replace(/\/$/, '');
		const bookFile = this.plugin.bookConfigService.getBookFile(project.filePath);
		const bookConfig = bookFile ? this.plugin.bookConfigService.getConfigFromCache(bookFile) : null;
		const folders: Partial<Record<string, string[]>> = {};
		for (const role of BOOK_ROLES) {
			const folder = bookConfig?.folders?.[role];
			if (folder) folders[role] = [folder];
		}

		const reader = new PlotGridReader(this.plugin.app, root, {
			folders,
			systemFieldMap: bookConfig?.systemFieldMap,
			fieldMappings: bookConfig?.fieldMappings ?? [],
		});

		this.characters = reader.readCharacters();
		this.arcs = await reader.readArcs();
		this.beats = sortBeatsForAxis(await reader.readBeats());
		this.activeProfile = this.plugin.structureManager?.getActiveProfile();
		this.isLoaded = true;

		if (this.pendingFocus) {
			const focus = this.pendingFocus;
			this.pendingFocus = null;
			this.applyFocus(focus);
		}

		this.ensureValidSelection();
		this.renderContent();
		this.onStateChange?.();
	}

	private applyFocus(focus: CharactersFocusTarget): void {
		const resolved = resolveCharactersFocus(this.characters, this.arcs, focus);
		if (!resolved) return;
		if (resolved.kind === 'arc') {
			this.selection = { kind: 'arc', arcId: resolved.arcId };
			return;
		}
		if (resolved.arcId) {
			this.selection = { kind: 'arc', arcId: resolved.arcId };
			return;
		}
		const ch = this.characters.find(c => c.filePath === resolved.filePath);
		if (!ch) return;
		const owned = findCharacterOwnedArcs(ch, this.arcs);
		if (owned[0]) {
			this.selection = { kind: 'arc', arcId: owned[0].id };
		} else {
			this.selection = { kind: 'character', filePath: ch.filePath };
		}
	}

	private ensureValidSelection(): void {
		const sel = this.selection;
		if (sel?.kind === 'arc' && this.arcs.some(a => a.id === sel.arcId)) {
			// Valid arc selection
		} else if (sel?.kind === 'character' && this.characters.some(c => c.filePath === sel.filePath)) {
			// Valid character-without-arc selection
		} else if (this.arcs[0]) {
			this.selection = { kind: 'arc', arcId: this.arcs[0].id };
		} else if (this.characters[0]) {
			this.selection = { kind: 'character', filePath: this.characters[0].filePath };
		} else {
			this.selection = null;
		}

		const activeArcId = this.selection?.kind === 'arc' ? this.selection.arcId : undefined;
		if (this.comparisonArcId === activeArcId || !this.arcs.some(a => a.id === this.comparisonArcId)) {
			this.comparisonArcId = undefined;
		}
		if (!this.selectedBeatPath || !this.beats.some(b => b.filePath === this.selectedBeatPath)) {
			this.selectedBeatPath = this.beats[0]?.filePath;
		}
	}

	private getActiveArc(): Arc | undefined {
		const sel = this.selection;
		if (sel?.kind !== 'arc') return undefined;
		return this.arcs.find(a => a.id === sel.arcId);
	}

	private getActiveCharacter(): Character | undefined {
		const sel = this.selection;
		if (sel?.kind !== 'character') return undefined;
		return this.characters.find(c => c.filePath === sel.filePath);
	}

	private publishLeftSidebar(): void {
		this.plugin.setArcStudioSidebarBridge({
			arcs: this.arcs,
			characters: this.characters,
			beats: this.beats,
			profile: this.activeProfile,
			selection: this.selection,
			onSelectArc: (arcId) => {
				this.selection = { kind: 'arc', arcId };
				this.studioMode = 'chart';
				if (this.comparisonArcId === arcId) this.comparisonArcId = undefined;
				this.renderContent();
			},
			onSelectCharacter: (filePath) => {
				this.selection = { kind: 'character', filePath };
				this.studioMode = 'chart';
				this.renderContent();
			},
			onCreateArcForCharacter: (name) => {
				this.openCreateEntity('Arc', name);
			},
		});
		this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_ARC_STUDIO_CHANGED as any);
	}

	private syncRightSidebar(): void {
		const detailsView = this.plugin.getPlotGridDetailsView();
		if (!detailsView) {
			if (!this.didAutoOpenRightSidebar) {
				this.didAutoOpenRightSidebar = true;
				void this.plugin.openPlotGridDetails().then(opened => {
					if (opened) this.populateRightSidebar(opened);
				});
			}
			return;
		}
		this.didAutoOpenRightSidebar = true;
		this.populateRightSidebar(detailsView);
	}

	private populateRightSidebar(detailsView: NonNullable<ReturnType<FeatherFlamePlugin['getPlotGridDetailsView']>>): void {
		const activeArc = this.getActiveArc();
		if (activeArc) {
			const activeBeat = this.beats.find(b => b.filePath === this.selectedBeatPath) ?? this.beats[0];
			const anchors = getProfileAnchors(this.activeProfile);
			const validations = validateArcAxis(activeArc, this.beats, this.activeProfile);

			detailsView.updateArcInspector({
				arc: activeArc,
				beat: activeBeat,
				anchors,
				validations,
				onSetPosition: (beatFilePath, val) => {
					void this.handleSetBeatPosition(beatFilePath, val);
				},
				onClearPosition: (beatFilePath) => {
					void this.handleClearBeatPosition(beatFilePath);
				},
				onToggleAnchor: (beatFilePath, anchorDef) => {
					void this.handleToggleAnchor(beatFilePath, anchorDef);
				},
				onJumpToBeat: (beatFilePath) => {
					this.selectedBeatPath = beatFilePath;
					this.renderContent();
					this.scrollSelectedBeatIntoView();
				},
			});
			return;
		}

		const activeChar = this.getActiveCharacter();
		if (activeChar) {
			detailsView.updateCharacterSummary(activeChar, {
				onOpenFile: (filePath) => {
					void this.plugin.app.workspace.openLinkText(filePath, '', false);
				},
				onCreateArc: (name) => this.openCreateEntity('Arc', name),
			});
			return;
		}

		detailsView.showEmptyState(
			'FeatherFlame sidebar',
			'Wybierz łuk w lewym panelu, aby zobaczyć inspektor beatu i walidacje.',
		);
	}

	private renderContent(): void {
		const scrollTop = this.container.querySelector('.ff-wb-arc-studio')?.scrollTop ?? 0;
		this.container.empty();
		this.container.addClass('ff-wb-characters-root');

		const studioEl = renderArcStudioLayout(this.container, {
			arcs: this.arcs,
			characters: this.characters,
			beats: this.beats,
			profile: this.activeProfile,
			selection: this.selection,
			selectedBeatPath: this.selectedBeatPath,
			mode: this.studioMode,
			showTension: this.showTension,
			showPacing: this.showPacing,
			comparisonArcId: this.comparisonArcId,
			onModeChange: (mode) => {
				this.studioMode = mode;
				this.renderContent();
			},
			onSelectBeat: (beatFilePath) => {
				this.selectedBeatPath = beatFilePath;
				this.renderContent();
				this.scrollSelectedBeatIntoView();
			},
			onSetBeatPosition: (beatFilePath, value) => {
				void this.handleSetBeatPosition(beatFilePath, value);
			},
			onToggleAnchor: (beatFilePath, anchorDef) => {
				void this.handleToggleAnchor(beatFilePath, anchorDef);
			},
			onEditFoundationField: (arc, field) => {
				this.openFoundationModal(arc, field);
			},
			onCreateArc: (defaultOwner) => {
				this.openCreateEntity('Arc', defaultOwner);
			},
			onOpenCharacterFile: (filePath) => {
				void this.plugin.app.workspace.openLinkText(filePath, '', false);
			},
			onToggleTension: () => {
				this.showTension = !this.showTension;
				this.renderContent();
			},
			onTogglePacing: () => {
				this.showPacing = !this.showPacing;
				this.renderContent();
			},
			onComparisonChange: (arcId) => {
				this.comparisonArcId = arcId;
				this.renderContent();
			},
			onExportChart: () => {
				this.handleExportChart();
			},
		});

		if (scrollTop > 0) {
			studioEl.scrollTop = scrollTop;
		}

		this.publishLeftSidebar();
		this.syncRightSidebar();
	}

	private scrollSelectedBeatIntoView(): void {
		const selectedX = this.container.querySelector('.ff-arc-x-btn.is-selected');
		if (selectedX instanceof HTMLElement) {
			selectedX.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
		}
	}

	private async handleSetBeatPosition(beatFilePath: string, value: number): Promise<void> {
		const arc = this.getActiveArc();
		const beat = this.beats.find(b => b.filePath === beatFilePath);
		if (!arc || !beat) return;

		this.selectedBeatPath = beat.filePath;
		const clamped = Math.max(-5, Math.min(5, Math.round(value)));
		beat.arcPositions = { ...(beat.arcPositions ?? {}), [arc.id]: clamped };
		this.renderContent();

		const result = await saveBeatArcPosition(this.plugin.app, beat.filePath, arc.id, value);
		if (result.clamped) {
			new Notice('Wartość poza zakresem — przycięto do przedziału −5…+5.');
		}
		if (result.file) {
			this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_DATA_CHANGED as any);
		}
	}

	private async handleClearBeatPosition(beatFilePath: string): Promise<void> {
		const arc = this.getActiveArc();
		const beat = this.beats.find(b => b.filePath === beatFilePath);
		if (!arc || !beat) return;

		if (beat.arcPositions) {
			const next = { ...beat.arcPositions };
			delete next[arc.id];
			beat.arcPositions = Object.keys(next).length > 0 ? next : undefined;
		}
		this.renderContent();

		const result = await saveBeatArcPosition(this.plugin.app, beat.filePath, arc.id, undefined);
		if (result.file) {
			this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_DATA_CHANGED as any);
		}
	}

	private async handleToggleAnchor(beatFilePath: string, anchorDef: ArcElementDef): Promise<void> {
		const arc = this.getActiveArc();
		if (!arc) return;

		const result = toggleArcAnchor(this.beats, arc.id, beatFilePath, anchorDef);
		if (result.updates.length === 0) return;

		for (const upd of result.updates) {
			const beat = this.beats.find(b => b.filePath === upd.filePath);
			if (!beat) continue;
			const nextMap = { ...(beat.arcAnchors ?? {}) };
			if (upd.anchors.length === 0) {
				delete nextMap[arc.id];
			} else {
				nextMap[arc.id] = upd.anchors;
			}
			beat.arcAnchors = Object.keys(nextMap).length > 0 ? nextMap : undefined;
		}
		this.selectedBeatPath = beatFilePath;
		this.renderContent();

		for (const upd of result.updates) {
			await saveBeatArcAnchors(this.plugin.app, upd.filePath, arc.id, upd.anchors);
		}
		if (result.transferredFrom) {
			new Notice(`${anchorDef.name || anchorDef.key} przeniesiony z beatu „${result.transferredFrom.beatName}”.`);
		}
		this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_DATA_CHANGED as any);
	}

	private handleExportChart(): void {
		const arc = this.getActiveArc();
		if (!arc) return;
		const comparisonArc = this.comparisonArcId
			? this.arcs.find(a => a.id === this.comparisonArcId && a.id !== arc.id)
			: undefined;
		downloadArcChartSvg({
			arc,
			beats: this.beats,
			profileName: this.activeProfile?.name ?? 'Domyślny',
			showTension: this.showTension,
			showPacing: this.showPacing,
			comparisonArc,
		});
		new Notice(`Wyeksportowano wykres „${arc.name}” jako SVG.`);
	}

	private openFoundationModal(arc: Arc, field: ArcFoundationFieldMeta): void {
		if (!arc.filePath) {
			new Notice('Nie znaleziono pliku łuku.');
			return;
		}
		const currentText = getArcFoundationFieldText(arc, field);
		const meta = arc.definitionMeta?.[field.label] ?? arc.definitionMeta?.[field.key];
		const existingNames = collectArcAspectNames(arc);
		const isSubcolumn = arc.subcolumnNames.includes(field.label) || arc.subcolumnNames.includes(field.key);

		new ArcDefinitionModal(this.plugin.app, {
			arcName: arc.name,
			mode: 'edit',
			sub: field.label,
			text: currentText,
			status: meta?.status ?? arc.definitionStatus?.[field.label] ?? '',
			notes: meta?.notes ?? arc.notes?.[field.label] ?? '',
			mirror: arc.mirror?.[field.label] ?? '',
			isSubcolumn,
			existingNames,
			onSubmit: async (payload) => {
				await saveFrontmatterField(this.plugin.app, arc.filePath, field.key, payload.text ?? '', 'textarea');
				const hasMeta = Boolean(
					payload.status?.trim()
					|| payload.notes?.trim()
					|| payload.mirror?.trim()
					|| payload.addAsSubcolumn
					|| arc.definitions?.[field.label] !== undefined,
				);
				if (hasMeta) {
					await this.arcDefinitionWriter.setDefinition(arc.filePath, field.label, {
						...(arc.definitions?.[field.label] !== undefined ? { text: payload.text } : {}),
						status: payload.status,
						notes: payload.notes,
						mirror: payload.mirror,
						addAsSubcolumn: payload.addAsSubcolumn,
					});
				}
				this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_DATA_CHANGED as any);
				await this.reload();
			},
		}).open();
	}

	private openCreateEntity(className: 'Character' | 'Arc', defaultOwner?: string): void {
		const project = this.plugin.projectManager.getActiveProject();
		if (!project) return;
		const spec = getEntitySpec(className);
		if (!spec) return;

		const fields = spec.fields.map(f => {
			if (className === 'Arc' && defaultOwner && f.key === 'owner') {
				return { ...f, default: defaultOwner };
			}
			return { ...f };
		});

		const bookFile = this.plugin.bookConfigService.getBookFile(project.filePath);
		const config = bookFile ? this.plugin.bookConfigService.getConfigFromCache(bookFile) : null;
		const folder = config?.folders?.[spec.role] || `${project.rootFolder}/${spec.fallbackFolder}`;

		new CreateEntityModal(this.plugin.app, {
			className,
			fields,
			prepare: async () => { await this.plugin.bookService.ensureFolder(folder); },
			buildFilePath: (values) => {
				const raw = values[spec.nameKey] || `New ${className}`;
				const name = raw.replace(/[\\/:*?"<>|]/g, '-').trim() || `New ${className}`;
				return `${folder}/${name}.md`;
			},
			onCreated: (_path) => {
				this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_DATA_CHANGED as any);
				void this.reload();
			},
		}).open();
	}

	private renderSetupNotice(message: string): void {
		const box = this.container.createDiv('feather-flame-placeholder');
		setIcon(box.createDiv({ cls: 'feather-flame-placeholder-icon' }), 'users');
		box.createEl('h2', { cls: 'feather-flame-placeholder-title', text: 'Worldbuilding — Characters' });
		box.createEl('p', { cls: 'feather-flame-placeholder-subtitle', text: message });

		const btn = box.createEl('button', {
			cls: 'mod-cta',
			text: 'Go to book settings',
			attr: { type: 'button' },
		});
		btn.addEventListener('click', () => {
			(this.plugin.app as any).setting?.open?.();
			(this.plugin.app as any).setting?.openTabById?.(this.plugin.manifest.id);
		});
	}
}
