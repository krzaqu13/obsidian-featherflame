import { cellValue, defaultSubcolumnSlugFor } from '../../../services/PlotGridReader';
import type { PlotGridCustomArea } from '../tabRegistry';
import type { PlotGridFieldMapping } from '../../../models/PlotGridMapping';
import type { Arc } from '../../../models/Arc';
import type { Beat } from '../../../models/Beat';
import type { Subplot } from '../../../models/Subplot';
import type { Mechanic } from '../../../models/Mechanic';
import type { Secret } from '../../../models/Secret';
import type { Decision } from '../../../models/Decision';
import type { Character } from '../../../models/Character';
import type { Scene } from '../../../models/Scene';
import type {
	DrawerTabMode,
	GridCol,
	PlotGridBeatViewState,
	PlotGridCharacterViewState,
	PlotGridColumnViewState,
	PlotGridData,
	PlotGridDecisionViewState,
	PlotGridGridViewState,
	PlotGridNavigationState,
	PlotGridOverviewState,
	PlotGridSecretViewState,
	PlotGridSelection,
} from './PlotGridStateTypes';
import type { PlotGridTabId } from '../tabRegistry';

export type {
	DrawerTabMode,
	GridCol,
	PlotGridData,
	PlotGridSelection,
	PlotGridTabId,
} from './PlotGridStateTypes';

export class PlotGridState {
	private activeTab: PlotGridTabId = 'plotgrid';
	private drawerOpen = false;
	private drawerMode: DrawerTabMode = 'cell';
	private selection: PlotGridSelection = null;
	private hiddenCols = new Set<string>();
	private hiddenSecrets = false;
	private fieldMappings: PlotGridFieldMapping[] = [];
	private detectedBeatFields: string[] = [];
	private customAreas: PlotGridCustomArea[] = [];
	private readonly customOwners = new Map<string, Arc[]>();
	private readonly customCols = new Map<string, GridCol[]>();
	private lastSelectedCell: {
		beatFilePath: string;
		colId: string;
		sub: string | null;
		colType: 'arc' | 'subplot' | 'mechanic';
	} | null = null;
	private selectedArcId: string | null = null;
	private selectedSubplotId: string | null = null;
	private selectedMechanicId: string | null = null;
	private arcsViewMode: 'single' | 'mirror' = 'single';
	private arcsDefFilter: 'all' | 'questions' | 'uncertain' = 'all';
	private mirrorArcAId: string | null = null;
	private mirrorArcBId: string | null = null;
	private charactersFilter: 'all' | 'questions' | 'uncertain' = 'all';
	private charactersSearch = '';
	private secretsViewMode: 'matrix' | 'ladder' = 'matrix';
	private decisionsFilter: 'all' | 'open' | 'partial' | 'ready' | 'blocked' = 'all';
	private decisionsViewMode: 'graph' | 'table' | 'local' | 'global' = 'graph';
	private decisionsLocalDepth: 1 | 2 | 'all' = 2;
	private decisionsLocalCenterId: string | null = null;
	private decisionsLocalPinnedId: string | null = null;
	private decisionsGlobalPinnedId: string | null = null;
	private decisionsGlobalZoom = 1;
	private decisionsHideSuperseded = false;
	private decisionsSearch = '';
	private decisionDrawerTab: 'depends' | 'direct' | 'further' | 'beats' = 'depends';
	private overviewQuestionsFilter: 'all' | 'beat' | 'arc' | 'character' | 'secret' | 'decision' = 'all';
	private legendFilePath: string | null = null;
	private readonly tabZoomLevels = new Map<PlotGridTabId, number>();
	private readonly columnWidths = new Map<string, number>();
	private readonly tabSelections = new Map<PlotGridTabId, PlotGridSelection>();
	private data: PlotGridData = {
		beats: [], arcs: [], subplots: [], mechanics: [], secrets: [],
		decisions: [], characters: [], scenes: [], cols: [],
		validation: { issues: [], ok: [] },
	};

	readNavigation(): PlotGridNavigationState {
		return {
			activeTab: this.activeTab,
			drawerOpen: this.drawerOpen,
			drawerMode: this.drawerMode,
			selection: this.selection,
			customAreas: this.customAreas,
		};
	}

	readGridView(): PlotGridGridViewState {
		return {
			data: this.data,
			hiddenCols: this.hiddenCols,
			hiddenSecrets: this.hiddenSecrets,
			lastSelectedCell: this.lastSelectedCell,
		};
	}

	readColumnView(): PlotGridColumnViewState {
		return {
			selectedArcId: this.selectedArcId,
			selectedSubplotId: this.selectedSubplotId,
			selectedMechanicId: this.selectedMechanicId,
			arcsViewMode: this.arcsViewMode,
			arcsDefFilter: this.arcsDefFilter,
			mirrorArcAId: this.mirrorArcAId,
			mirrorArcBId: this.mirrorArcBId,
		};
	}

	readCharacterView(): PlotGridCharacterViewState {
		return { charactersFilter: this.charactersFilter, charactersSearch: this.charactersSearch };
	}

	readSecretView(): PlotGridSecretViewState {
		return { secretsViewMode: this.secretsViewMode };
	}

	readDecisionView(): PlotGridDecisionViewState {
		return {
			decisionsFilter: this.decisionsFilter,
			decisionsViewMode: this.decisionsViewMode,
			decisionsLocalDepth: this.decisionsLocalDepth,
			decisionsLocalCenterId: this.decisionsLocalCenterId,
			decisionsLocalPinnedId: this.decisionsLocalPinnedId,
			decisionsGlobalPinnedId: this.decisionsGlobalPinnedId,
			decisionsGlobalZoom: this.decisionsGlobalZoom,
			decisionsHideSuperseded: this.decisionsHideSuperseded,
			decisionsSearch: this.decisionsSearch,
			decisionDrawerTab: this.decisionDrawerTab,
		};
	}

	readBeatView(): PlotGridBeatViewState {
		return { fieldMappings: this.fieldMappings, detectedBeatFields: this.detectedBeatFields };
	}

	readOverview(): PlotGridOverviewState {
		return { overviewQuestionsFilter: this.overviewQuestionsFilter, legendFilePath: this.legendFilePath };
	}

	setColumnVisibility(hiddenCols: Iterable<string>, hiddenSecrets: boolean): void {
		this.hiddenCols = new Set(hiddenCols);
		this.hiddenSecrets = hiddenSecrets;
	}
	setColumnHidden(id: string, hidden: boolean): void {
		if (hidden) this.hiddenCols.add(id);
		else this.hiddenCols.delete(id);
	}
	setSecretsHidden(hidden: boolean): void { this.hiddenSecrets = hidden; }

	setFieldMappings(mappings: PlotGridFieldMapping[]): void { this.fieldMappings = mappings; }
	setCustomAreas(areas: PlotGridCustomArea[]): void { this.customAreas = areas; }
	setDetectedBeatFields(fields: string[]): void { this.detectedBeatFields = fields; }
	setLegendFilePath(path: string | null): void { this.legendFilePath = path; }
	clearCustomAreaGrids(): void { this.customOwners.clear(); this.customCols.clear(); }
	setCustomAreaGrid(id: string, owners: Arc[], cols: GridCol[]): void {
		this.customOwners.set(id, owners);
		this.customCols.set(id, cols);
	}
	getCustomAreaOwners(id: string): readonly Arc[] { return this.customOwners.get(id) ?? []; }
	getCustomAreaCols(id: string): readonly GridCol[] { return this.customCols.get(id) ?? []; }

	setBeats(beats: Beat[]): void { this.data.beats = beats; }
	setArcs(arcs: Arc[]): void { this.data.arcs = arcs; }
	setSubplots(subplots: Subplot[]): void { this.data.subplots = subplots; }
	setMechanics(mechanics: Mechanic[]): void { this.data.mechanics = mechanics; }
	setSecrets(secrets: Secret[]): void { this.data.secrets = secrets; }
	setDecisions(decisions: Decision[]): void { this.data.decisions = decisions; }
	setCharacters(characters: Character[]): void { this.data.characters = characters; }
	setScenes(scenes: Scene[]): void { this.data.scenes = scenes; }
	setColumns(cols: GridCol[]): void { this.data.cols = cols; }
	setValidation(validation: PlotGridData['validation']): void { this.data.validation = validation; }

	setActiveArcId(id: string | null): void { this.selectedArcId = id; }
	setActiveSubplotId(id: string | null): void { this.selectedSubplotId = id; }
	setActiveMechanicId(id: string | null): void { this.selectedMechanicId = id; }
	setArcsViewMode(mode: 'single' | 'mirror'): void { this.arcsViewMode = mode; }
	setArcsDefinitionFilter(filter: 'all' | 'questions' | 'uncertain'): void { this.arcsDefFilter = filter; }
	setMirrorArcAId(id: string | null): void { this.mirrorArcAId = id; }
	setMirrorArcBId(id: string | null): void { this.mirrorArcBId = id; }
	setCharactersFilter(filter: 'all' | 'questions' | 'uncertain'): void { this.charactersFilter = filter; }
	setCharactersSearch(search: string): void { this.charactersSearch = search; }
	setSecretsViewMode(mode: 'matrix' | 'ladder'): void { this.secretsViewMode = mode; }
	setDecisionsFilter(filter: 'all' | 'open' | 'partial' | 'ready' | 'blocked'): void { this.decisionsFilter = filter; }
	setDecisionsViewMode(mode: 'graph' | 'table' | 'local' | 'global'): void { this.decisionsViewMode = mode; }
	setDecisionsLocalDepth(depth: 1 | 2 | 'all'): void { this.decisionsLocalDepth = depth; }
	setDecisionsLocalCenter(id: string | null): void { this.decisionsLocalCenterId = id; }
	setDecisionsLocalPinned(id: string | null): void { this.decisionsLocalPinnedId = id; }
	setDecisionsGlobalPinned(id: string | null): void { this.decisionsGlobalPinnedId = id; }
	setDecisionsGlobalZoom(zoom: number): void { this.decisionsGlobalZoom = zoom; }
	setDecisionsHideSuperseded(hide: boolean): void { this.decisionsHideSuperseded = hide; }
	setDecisionsSearch(search: string): void { this.decisionsSearch = search; }
	setDecisionDrawerTab(tab: 'depends' | 'direct' | 'further' | 'beats'): void { this.decisionDrawerTab = tab; }
	setOverviewQuestionsFilter(filter: 'all' | 'beat' | 'arc' | 'character' | 'secret' | 'decision'): void {
		this.overviewQuestionsFilter = filter;
	}

	/**
	 * Przełącza zakładkę. Wybór z opuszczanej zakładki jest zapisywany i wraca
	 * przy powrocie do niej. Gdy zakładka nie ma jeszcze zapisanego wyboru,
	 * automatycznie zaznaczana jest pierwsza komórka.
	 */
	switchTab(tabId: PlotGridTabId): void {
		if (tabId === this.activeTab) return;
		if (this.selection) this.tabSelections.set(this.activeTab, this.selection);
		this.activeTab = tabId;
		const saved = this.tabSelections.get(tabId);
		if (saved) {
			this.selection = saved;
			if (saved.kind === 'cell') this.lastSelectedCell = { ...saved };
			this.drawerMode = saved.kind === 'column' ? 'column' : 'cell';
			this.drawerOpen = true;
			return;
		}
		this.selection = null;
		this.autoSelectFirst();
		if (this.selection) {
			this.drawerMode = 'cell';
			this.drawerOpen = true;
		}
	}

	selectCell(beatFilePath: string, colId: string, sub: string | null, colType: 'arc' | 'subplot' | 'mechanic'): void {
		this.selection = { kind: 'cell', beatFilePath, colId, sub, colType };
		this.lastSelectedCell = { beatFilePath, colId, sub, colType };
		this.drawerMode = 'cell';
		this.drawerOpen = true;
	}

	restoreCellSelection(selection: Extract<PlotGridSelection, { kind: 'cell' }>): void {
		this.selection = selection;
		this.lastSelectedCell = { ...selection };
	}

	restoreSelection(selection: PlotGridSelection): void { this.selection = selection; }
	clearSelection(): void { this.selection = null; }
	selectColumn(colId: string, colType: 'arc' | 'subplot' | 'mechanic', sub?: string | null): void {
		this.selection = { kind: 'column', colId, colType, sub };
		this.drawerMode = 'column';
		this.drawerOpen = true;
	}
	selectBeat(beatFilePath: string): void { this.selection = { kind: 'beat', beatFilePath }; this.drawerOpen = true; }
	selectScene(sceneFilePath: string): void { this.selection = { kind: 'scene', sceneFilePath }; this.drawerOpen = true; }
	selectSecret(secretId: string): void { this.selection = { kind: 'secret', secretId }; this.drawerOpen = true; }
	selectCharacter(characterFilePath: string): void {
		this.selection = { kind: 'character', characterFilePath };
		this.drawerOpen = true;
	}
	selectDecision(decisionId: string): void { this.selection = { kind: 'decision', decisionId }; this.drawerOpen = true; }
	setDrawerMode(mode: DrawerTabMode): void { this.drawerMode = mode; }
	openDrawer(): void { this.drawerOpen = true; }
	closeDrawer(): void { this.drawerOpen = false; }

	findGridCol(colId: string, kind?: string): GridCol | undefined {
		const matches = (c: GridCol): boolean =>
			c.source.id.toLowerCase() === colId.toLowerCase()
			&& (!kind || c.type.toLowerCase() === kind);
		const direct = this.data.cols.find(matches);
		if (direct) return direct;
		for (const cols of this.customCols.values()) {
			const match = cols.find(matches);
			if (match) return match;
		}
		return undefined;
	}

	getZoom(): number { return this.tabZoomLevels.get(this.activeTab) ?? 1.0; }
	setZoom(level: number): void { this.tabZoomLevels.set(this.activeTab, Math.max(0.5, Math.min(2.0, level))); }
	zoomIn(): void { this.setZoom(this.getZoom() + 0.1); }
	zoomOut(): void { this.setZoom(this.getZoom() - 0.1); }
	resetZoom(): void { this.setZoom(1.0); }
	getColumnWidth(key: string, defaultWidth: number): number { return this.columnWidths.get(key) ?? defaultWidth; }
	setColumnWidth(key: string, width: number, minWidth = 80, maxWidth = 600): void {
		this.columnWidths.set(key, Math.round(Math.max(minWidth, Math.min(maxWidth, width))));
	}

	autoSelectFirst(): void {
		if (this.selection) return;
		for (const beat of this.data.beats) {
			for (const col of this.data.cols) {
				const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
				for (const sub of col.leaves) {
					if (cellValue(beat, col.source.id, sub, colType).length > 0) {
						const selection: Extract<PlotGridSelection, { kind: 'cell' }> = {
							kind: 'cell', beatFilePath: beat.filePath, colId: col.source.id, sub, colType,
						};
						this.selection = selection;
						this.lastSelectedCell = { ...selection };
						this.drawerMode = 'cell';
						return;
					}
				}
			}
		}
		if (this.data.beats.length > 0 && this.data.cols.length > 0) {
			const beat = this.data.beats[0];
			const col = this.data.cols[0];
			if (beat && col) {
				const selection: Extract<PlotGridSelection, { kind: 'cell' }> = {
					kind: 'cell',
					beatFilePath: beat.filePath,
					colId: col.source.id,
					sub: defaultSubcolumnSlugFor(col.source) ?? null,
					colType: col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic',
				};
				this.selection = selection;
				this.lastSelectedCell = { ...selection };
				this.drawerMode = 'cell';
			}
		}
	}
}
