import type { Beat } from '../../../models/Beat';
import type { Arc } from '../../../models/Arc';
import type { Subplot } from '../../../models/Subplot';
import type { Mechanic } from '../../../models/Mechanic';
import type { Secret } from '../../../models/Secret';
import type { Decision } from '../../../models/Decision';
import type { Scene } from '../../../models/Scene';
import type { Character } from '../../../models/Character';
import type { ValidationResult } from '../PlotGridValidator';
import type { PlotGridFieldMapping } from '../../../models/PlotGridMapping';
import { cellValue, defaultSubcolumnSlugFor } from '../../../services/PlotGridReader';
import type { PlotGridCustomArea, PlotGridTabId } from '../tabRegistry';

export type { PlotGridTabId } from '../tabRegistry';

export type DrawerTabMode = 'cell' | 'column';

export type PlotGridSelection =
	| {
			kind: 'cell';
			beatFilePath: string;
			colId: string;
			sub: string | null;
			colType: 'arc' | 'subplot' | 'mechanic';
	  }
	| {
			kind: 'column';
			colId: string;
			colType: 'arc' | 'subplot' | 'mechanic';
			/** undefined = cała kolumna, null = kolumna bez podkolumn, string = konkretna podkolumna. */
			sub?: string | null;
	  }
	| {
			kind: 'beat';
			beatFilePath: string;
	  }
	| {
			kind: 'scene';
			sceneFilePath: string;
	  }
	| {
			kind: 'secret';
			secretId: string;
	  }
	| {
			kind: 'character';
			characterFilePath: string;
	  }
	| {
			kind: 'decision';
			decisionId: string;
	  }
	| null;

/** Ujednolicona reprezentacja kolumny siatki (Arc, Subplot lub Mechanic). */
export interface GridCol {
	type: 'Arc' | 'Subplot' | 'Mechanic';
	source: Arc | Subplot | Mechanic;
	/** Slugi podkolumn (puste = [null] → jedna kolumna bez podkolumny). */
	leaves: Array<string | null>;
	/** Czy właściciel ma zdefiniowane podkolumny (do odróżnienia pojedynczej kolumny od „(bez podkolumny)”). */
	hasSubcolumns?: boolean;
	/** Mapa `slug -> wyświetlana nazwa` dla podkolumn. */
	leafLabels?: Map<string, string>;
	color: string;
}

export interface PlotGridData {
	beats: Beat[];
	arcs: Arc[];
	subplots: Subplot[];
	mechanics: Mechanic[];
	secrets: Secret[];
	decisions: Decision[];
	characters: Character[];
	scenes: Scene[];
	cols: GridCol[];
	validation: ValidationResult;
}

export class PlotGridState {
	public activeTab: PlotGridTabId = 'plotgrid';
	public drawerOpen: boolean = false;
	public drawerMode: DrawerTabMode = 'cell';
	public selection: PlotGridSelection = null;

	public hiddenCols: Set<string> = new Set();
	public hiddenSecrets: boolean = false;
	/** Mapowania pól z pliku książki (konfiguracja użytkownika). */
	public fieldMappings: PlotGridFieldMapping[] = [];
	/** Wykryte, jeszcze niezmapowane klucze frontmattera beatów. */
	public detectedBeatFields: string[] = [];
	/** Własne obszary (zakładki `area:<id>`) wczytane z pliku książki. */
	public customAreas: PlotGridCustomArea[] = [];
	/** Właściciele (Class: Arc) i kolumny własnych obszarów, klucz = surowy ID obszaru. */
	public readonly customOwners = new Map<string, Arc[]>();
	public readonly customCols = new Map<string, GridCol[]>();

	public lastSelectedCell: {
		beatFilePath: string;
		colId: string;
		sub: string | null;
		colType: 'arc' | 'subplot' | 'mechanic';
	} | null = null;

	public selectedArcId: string | null = null;
	public selectedSubplotId: string | null = null;
	public selectedMechanicId: string | null = null;
	public arcsViewMode: 'single' | 'mirror' = 'single';
	public arcsDefFilter: 'all' | 'questions' | 'uncertain' = 'all';
	public mirrorArcAId: string | null = null;
	public mirrorArcBId: string | null = null;
	public charactersFilter: 'all' | 'questions' | 'uncertain' = 'all';
	public charactersSearch: string = '';
	public secretsViewMode: 'matrix' | 'ladder' = 'matrix';
	public decisionsFilter: 'all' | 'open' | 'partial' | 'ready' | 'blocked' = 'all';
	public decisionsViewMode: 'graph' | 'table' | 'local' | 'global' = 'graph';
	public decisionsLocalDepth: 1 | 2 | 'all' = 2;
	public decisionsLocalCenterId: string | null = null;
	public decisionsLocalPinnedId: string | null = null;
	public decisionsGlobalPinnedId: string | null = null;
	public decisionsGlobalZoom: number = 1;
	public decisionsHideSuperseded: boolean = false;
	public decisionsSearch: string = '';
	public decisionDrawerTab: 'depends' | 'direct' | 'further' | 'beats' = 'depends';
	public overviewQuestionsFilter: 'all' | 'beat' | 'arc' | 'character' | 'secret' | 'decision' = 'all';
	public legendFilePath: string | null = null;

	/** Poziom przybliżenia dla każdej zakładki (1.0 = 100%). */
	private readonly tabZoomLevels = new Map<PlotGridTabId, number>();

	/** Szerokości kolumn głównej siatki, zapamiętane podczas życia widoku. */
	private readonly columnWidths = new Map<string, number>();

	/** Ostatni wybór użytkownika zapamiętany osobno dla każdej zakładki. */
	private readonly tabSelections = new Map<PlotGridTabId, PlotGridSelection>();

	public data: PlotGridData = {
		beats: [],
		arcs: [],
		subplots: [],
		mechanics: [],
		secrets: [],
		decisions: [],
		characters: [],
		scenes: [],
		cols: [],
		validation: { issues: [], ok: [] },
	};

	/**
	 * Przełącza zakładkę. Wybór z opuszczanej zakładki jest zapisywany i wraca
	 * przy powrocie do niej. Gdy zakładka nie ma jeszcze zapisanego wyboru,
	 * automatycznie zaznaczana jest pierwsza komórka.
	 */
	switchTab(tabId: PlotGridTabId): void {
		if (tabId === this.activeTab) return;

		if (this.selection) {
			this.tabSelections.set(this.activeTab, this.selection);
		}

		this.activeTab = tabId;

		const saved = this.tabSelections.get(tabId);
		if (saved) {
			this.selection = saved;
			if (saved.kind === 'cell') {
				this.lastSelectedCell = { ...saved };
			}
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

	/** Wybiera komórkę i otwiera drawer w trybie 'cell'. */
	selectCell(
		beatFilePath: string,
		colId: string,
		sub: string | null,
		colType: 'arc' | 'subplot' | 'mechanic',
	): void {
		this.selection = { kind: 'cell', beatFilePath, colId, sub, colType };
		this.lastSelectedCell = { beatFilePath, colId, sub, colType };
		this.drawerMode = 'cell';
		this.drawerOpen = true;
	}

	/**
	 * Wybiera kolumnę (lub jej podkolumnę) i otwiera drawer w trybie 'column'.
	 * @param sub undefined = cała kolumna, null = kolumna bez podkolumn, string = podkolumna.
	 */
	selectColumn(
		colId: string,
		colType: 'arc' | 'subplot' | 'mechanic',
		sub?: string | null,
	): void {
		this.selection = { kind: 'column', colId, colType, sub };
		this.drawerMode = 'column';
		this.drawerOpen = true;
	}

	/** Wybiera beat i otwiera drawer. */
	selectBeat(beatFilePath: string): void {
		this.selection = { kind: 'beat', beatFilePath };
		this.drawerOpen = true;
	}

	/** Wybiera scenę i otwiera drawer. */
	selectScene(sceneFilePath: string): void {
		this.selection = { kind: 'scene', sceneFilePath };
		this.drawerOpen = true;
	}

	/** Wybiera sekret i otwiera drawer. */
	selectSecret(secretId: string): void {
		this.selection = { kind: 'secret', secretId };
		this.drawerOpen = true;
	}

	/** Wybiera postać i otwiera drawer. */
	selectCharacter(characterFilePath: string): void {
		this.selection = { kind: 'character', characterFilePath };
		this.drawerOpen = true;
	}

	selectDecision(decisionId: string): void {
		this.selection = { kind: 'decision', decisionId };
		this.drawerOpen = true;
	}

	/** Zamyka drawer. */
	closeDrawer(): void {
		this.drawerOpen = false;
	}

	/** Znajduje kolumnę także w własnych obszarach (zakładki `area:<id>`). */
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

	/** Pobiera poziom przybliżenia dla aktywnej zakładki. */
	getZoom(): number {
		return this.tabZoomLevels.get(this.activeTab) ?? 1.0;
	}

	/** Ustawia poziom przybliżenia dla aktywnej zakładki. */
	setZoom(level: number): void {
		const clamped = Math.max(0.5, Math.min(2.0, level));
		this.tabZoomLevels.set(this.activeTab, clamped);
	}

	/** Zwiększa przybliżenie o krok. */
	zoomIn(): void {
		const current = this.getZoom();
		this.setZoom(current + 0.1);
	}

	/** Zmniejsza przybliżenie o krok. */
	zoomOut(): void {
		const current = this.getZoom();
		this.setZoom(current - 0.1);
	}

	/** Resetuje przybliżenie do 100%. */
	resetZoom(): void {
		this.setZoom(1.0);
	}

	getColumnWidth(key: string, defaultWidth: number): number {
		return this.columnWidths.get(key) ?? defaultWidth;
	}

	setColumnWidth(key: string, width: number, minWidth = 80, maxWidth = 600): void {
		this.columnWidths.set(key, Math.round(Math.max(minWidth, Math.min(maxWidth, width))));
	}

	/** Wybiera pierwszą wypełnioną komórkę jeśli brak zaznaczenia. */
	autoSelectFirst(): void {
		if (this.selection) return;
		for (const beat of this.data.beats) {
			for (const col of this.data.cols) {
				const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
				for (const sub of col.leaves) {
					if (cellValue(beat, col.source.id, sub, colType).length > 0) {
						this.selection = {
							kind: 'cell',
							beatFilePath: beat.filePath,
							colId: col.source.id,
							sub,
							colType,
						};
						this.lastSelectedCell = { ...this.selection };
						this.drawerMode = 'cell';
						return;
					}
				}
			}
		}
		if (this.data.beats.length > 0 && this.data.cols.length > 0) {
			const b = this.data.beats[0];
			const c = this.data.cols[0];
			if (b && c) {
				this.selection = {
					kind: 'cell',
					beatFilePath: b.filePath,
					colId: c.source.id,
					sub: defaultSubcolumnSlugFor(c.source) ?? null,
					colType: c.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic',
				};
				this.lastSelectedCell = { ...this.selection };
				this.drawerMode = 'cell';
			}
		}
	}
}
