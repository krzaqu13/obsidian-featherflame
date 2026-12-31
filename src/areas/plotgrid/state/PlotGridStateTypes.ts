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
	readonly type: 'Arc' | 'Subplot' | 'Mechanic';
	readonly source: Arc | Subplot | Mechanic;
	/** Slugi podkolumn (puste = [null] → jedna kolumna bez podkolumny). */
	readonly leaves: readonly (string | null)[];
	/** Czy właściciel ma zdefiniowane podkolumny (do odróżnienia pojedynczej kolumny od „(bez podkolumny)”). */
	readonly hasSubcolumns?: boolean;
	/** Mapa `slug -> wyświetlana nazwa` dla podkolumn. */
	readonly leafLabels?: ReadonlyMap<string, string>;
	readonly color: string;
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

export type DeepReadonly<T> =
	T extends Map<infer K, infer V> ? ReadonlyMap<DeepReadonly<K>, DeepReadonly<V>>
		: T extends Set<infer V> ? ReadonlySet<DeepReadonly<V>>
			: T extends readonly (infer V)[] ? readonly DeepReadonly<V>[]
				: T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
					: T;

export interface PlotGridNavigationState {
	readonly activeTab: PlotGridTabId;
	readonly drawerOpen: boolean;
	readonly drawerMode: DrawerTabMode;
	readonly selection: DeepReadonly<PlotGridSelection>;
	readonly customAreas: readonly PlotGridCustomArea[];
}

export interface PlotGridGridViewState {
	readonly data: PlotGridDataView;
	readonly hiddenCols: ReadonlySet<string>;
	readonly hiddenSecrets: boolean;
	readonly lastSelectedCell: Readonly<{
		beatFilePath: string;
		colId: string;
		sub: string | null;
		colType: 'arc' | 'subplot' | 'mechanic';
	} | null>;
}

export interface PlotGridDataView {
	readonly beats: readonly Beat[];
	readonly arcs: readonly Arc[];
	readonly subplots: readonly Subplot[];
	readonly mechanics: readonly Mechanic[];
	readonly secrets: readonly Secret[];
	readonly decisions: readonly Decision[];
	readonly characters: readonly Character[];
	readonly scenes: readonly Scene[];
	readonly cols: readonly GridColView[];
	readonly validation: Readonly<ValidationResult>;
}

export type GridColView = GridCol;

export interface PlotGridColumnViewState {
	readonly selectedArcId: string | null;
	readonly selectedSubplotId: string | null;
	readonly selectedMechanicId: string | null;
	readonly arcsViewMode: 'single' | 'mirror';
	readonly arcsDefFilter: 'all' | 'questions' | 'uncertain';
	readonly mirrorArcAId: string | null;
	readonly mirrorArcBId: string | null;
}

export interface PlotGridCharacterViewState {
	readonly charactersFilter: 'all' | 'questions' | 'uncertain';
	readonly charactersSearch: string;
}

export interface PlotGridSecretViewState {
	readonly secretsViewMode: 'matrix' | 'ladder';
}

export interface PlotGridDecisionViewState {
	readonly decisionsFilter: 'all' | 'open' | 'partial' | 'ready' | 'blocked';
	readonly decisionsViewMode: 'graph' | 'table' | 'local' | 'global';
	readonly decisionsLocalDepth: 1 | 2 | 'all';
	readonly decisionsLocalCenterId: string | null;
	readonly decisionsLocalPinnedId: string | null;
	readonly decisionsGlobalPinnedId: string | null;
	readonly decisionsGlobalZoom: number;
	readonly decisionsHideSuperseded: boolean;
	readonly decisionsSearch: string;
	readonly decisionDrawerTab: 'depends' | 'direct' | 'further' | 'beats';
}

export interface PlotGridBeatViewState {
	readonly fieldMappings: readonly PlotGridFieldMapping[];
	readonly detectedBeatFields: readonly string[];
}

export interface PlotGridOverviewState {
	readonly overviewQuestionsFilter: 'all' | 'beat' | 'arc' | 'character' | 'secret' | 'decision';
	readonly legendFilePath: string | null;
}
