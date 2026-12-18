---
file_type: Doc
obszar: writing
tags: [plotgrid, state, ui-state, tabs, drawer, selection, zoom, filters, custom-areas]
last_updated: 2026-12-18
---

# PlotGridState — Jednostkowy stan UI PlotGrid

## Co to jest

`PlotGridState` (`src/areas/writing/plotgrid/state/PlotGridState.ts`) to **single source of truth** dla całego UI PlotGrid. Przechowuje stan zakładek, drawera, selekcji, zoomu, filtrów, ukrytych kolumn, mapowań pól i obszarów użytkownika. Używany przez `PlotGridView` i przekazywany do komponentów widoków/drawera.

## Jak to działa

### Główne sekcje stanu

#### 1. UI Core
```typescript
activeTab: PlotGridTabId = 'plotgrid';     // aktualna zakładka
drawerOpen: boolean = false;                // czy drawer otwarty
drawerMode: 'cell' | 'column' = 'cell';     // tryb drawera
selection: PlotGridSelection = null;        // co zaznaczone
```

#### 2. Selekcja (`PlotGridSelection` — union type)
```typescript
kind: 'cell'      -> { beatFilePath, colId, sub, colType }
kind: 'column'    -> { colId, colType, sub?: string|null }  // undefined=cała, null=bez podkolumn, string=podkolumna
kind: 'beat'      -> { beatFilePath }
kind: 'scene'     -> { sceneFilePath }
kind: 'secret'    -> { secretId }
kind: 'character' -> { characterFilePath }
kind: null        -> brak selekcji
```

#### 3. Widoczność kolumn
```typescript
hiddenCols: Set<string>;           // id ukrytych kolumn (Arc/Subplot/Mechanic)
hiddenSecrets: boolean = false;    // ukryj całą kolumnę sekretów
```

#### 4. Konfiguracja z pliku książki (persistowane)
```typescript
fieldMappings: PlotGridFieldMapping[];      // mapowanie pól beatów -> komórki/sekrety
detectedBeatFields: string[];               // wykryte klucze frontmatter w beatach
customAreas: PlotGridCustomArea[];          // użytkownikowe zakładki (area:<id>)
customOwners: Map<string, Arc[]>;           // właściciele obszarów
customCols: Map<string, GridCol[]>;         // kolumny obszarów
```

#### 5. Filtry per zakładka
```typescript
arcsViewMode: 'single' | 'mirror' = 'single';
arcsDefFilter: 'all' | 'questions' | 'uncertain' = 'all';
mirrorArcAId: string | null;
mirrorArcBId: string | null;
charactersFilter: 'all' | 'questions' | 'uncertain' = 'all';
charactersSearch: string = '';
secretsViewMode: 'matrix' | 'ladder' = 'matrix';
decisionsFilter: 'all' | 'open' | 'partial' | 'ready' | 'blocked' = 'all';
decisionsViewMode: 'graph' | 'table' = 'graph';
decisionsHideSuperseded: boolean = false;
decisionsSearch: string = '';
overviewQuestionsFilter: 'all' | 'beat' | 'arc' | 'character' | 'secret' | 'decision' = 'all';
legendFilePath: string | null;
```

#### 6. Zoom & Layout (persistowane per sesja)
```typescript
tabZoomLevels: Map<PlotGridTabId, number>;     // 0.5 – 2.0, default 1.0
columnWidths: Map<string, number>;             // szerokości kolumn głównej siatki
tabSelections: Map<PlotGridTabId, PlotGridSelection>; // zapamiętana selekcja per tab
```

#### 7. Dane siatki (`PlotGridData`)
```typescript
beats: Beat[];
arcs: Arc[];
subplots: Subplot[];
mechanics: Mechanic[];
secrets: Secret[];
decisions: Decision[];
characters: Character[];
scenes: Scene[];
cols: GridCol[];              // ujednolicone kolumny (Arc/Subplot/Mechanic + leaves)
validation: ValidationResult; // z PlotGridValidator
```

### Kluczowe metody

| Metoda | Opis |
|--------|------|
| `switchTab(tabId)` | Zapisuje selekcję starej zakładki, przywraca nowej, auto-selekcja pierwszej komórki |
| `selectCell/Column/Beat/Scene/Secret/Character` | Ustawia `selection`, `drawerMode`, `drawerOpen`, aktualizuje `lastSelectedCell` |
| `closeDrawer()` | `drawerOpen = false` |
| `findGridCol(colId, kind?)` | Szuka kolumny też w `customCols` (obszary użytkownika) |
| `getZoom() / setZoom(level) / zoomIn() / zoomOut() / resetZoom()` | Zoom per zakładka (clamped 0.5–2.0) |
| `getColumnWidth(key, default) / setColumnWidth(key, width, min, max)` | Persystencja szerokości |
| `autoSelectFirst()` | Znajduje pierwszą wypełnioną komórkę lub pierwszą dostępną |

### Auto-selekcja przy przełączaniu zakładek

1. Jeśli `selection` istnieje → zapisuje do `tabSelections[oldTab]`
2. Przełącza `activeTab`
3. Jeśli `tabSelections[newTab]` istnieje → przywraca, ustawia `drawerMode`/`drawerOpen`
4. Jeśli nie → `autoSelectFirst()` → pierwsza wypełniona komórka lub pierwsza komórka ogółem

## Powiązania

- Używany przez: `PlotGridView` (główny konsument), `PlotGridDrawer`, widoki w `plotgrid/views/`
- `PlotGridTabId` z `tabRegistry.ts`: `'plotgrid' | 'beats' | 'arcs' | 'subplots' | 'mechanics' | 'secrets' | 'characters' | 'decisions' | 'overview' | 'area:${string}'`
- `GridCol` ujednolica `Arc`/`Subplot`/`Mechanic` z polami `leaves` (slug podkolumn), `leafLabels`, `color`, `hasSubcolumns`

## Znane problemy

- **God Object** — 318 linii, trzyma: UI state, dane siatki, filtry, zoom, layout, custom areas, selekcję, walidację. Cohesion 0.065 (graphify).
- Brak podziału na: `PlotGridUIState` (drawer, tab, selection), `PlotGridDataState` (beats, arcs, cols, validation), `PlotGridFilterState` (wszystkie filtry), `PlotGridLayoutState` (zoom, columnWidths).
- `tabZoomLevels` / `columnWidths` / `tabSelections` nie są persistowane między sesjami (tylko w pamięci).
- `customOwners` / `customCols` / `customAreas` — logika obszarów użytkownika rozproszona między State, View, tabRegistry, CreateAreaModal.