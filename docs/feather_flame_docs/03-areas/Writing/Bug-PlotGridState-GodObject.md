---
file_type: Bug
obszar: writing
status: otwarty
tags: [architecture, god-object, refactoring, plotgridstate]
last_updated: 2026-12-18
priorytet: wysoki
---

> [!info] Jak wypełnić (usuń ten callout po wypełnieniu)
> Plik typu `bug` opisuje coś, co **istnieje w kodzie, ale nie działa prawidłowo** — niepodłączony komponent, błędne zachowanie, dług techniczny, stub udający działającą funkcję.
> `severity`: krytyczny / wysoki / średni / niski
> `status`: otwarty / w trakcie / zamknięty
> `obszar`: dashboard / connections / writing / worldbuilding / databases / text-editor / settings / architecture / design-system / data-model / global-layout

## Problem

`PlotGridState` (`src/areas/writing/plotgrid/state/PlotGridState.ts`) to **God Object** — trzyma za dużo odpowiedzialności:
- Stan UI (zakładka, drawer, selekcja, tryb drawera)
- Dane siatki (beaty, arcy, subploty, mechaniki, sekrety, decyzje, postacie, sceny, kolumny, walidacja)
- Filtry per zakładka (12+ pól)
- Zoom i layout per zakładka (zoom, szerokości kolumn, selekcje)
- Obszary użytkownika (customAreas, customOwners, customCols)
- Mapowania pól i wykryte pola beatów

Graphify: **41 edges, cohesion 0.065** — najsłabsza spójność w całym codebase.

## Gdzie w kodzie

- `src/areas/writing/plotgrid/state/PlotGridState.ts` (318 linii)
- `src/areas/writing/PlotGridView.ts` (używa wszystkiego)
- Wszystkie widoki w `plotgrid/views/` (odczytują `state.data`, `state.hiddenCols`, filtry, zoom)
- `PlotGridDrawer` (odczytuje `selection`, `drawerMode`, `drawerOpen`)

## Jak naprawić

Podziel na 4 mniejsze klasy/serwisy:

### 1. `PlotGridUIState` (~50 linii)
```typescript
activeTab, drawerOpen, drawerMode, selection,
tabSelections, lastSelectedCell,
switchTab(), selectCell/Column/Beat/Scene/Secret/Character, closeDrawer(), autoSelectFirst()
```

### 2. `PlotGridDataState` (~80 linii)
```typescript
data: PlotGridData (beats, arcs, subplots, mechanics, secrets, decisions, characters, scenes, cols, validation),
fieldMappings, detectedBeatFields,
customAreas, customOwners, customCols,
findGridCol(), loadData() (delegacja do Reader)
```

### 3. `PlotGridFilterState` (~100 linii)
```typescript
// Wszystkie filtry per zakładka:
arcsViewMode, arcsDefFilter, mirrorArcAId, mirrorArcBId,
charactersFilter, charactersSearch,
secretsViewMode,
decisionsFilter, decisionsViewMode, decisionsHideSuperseded, decisionsSearch,
overviewQuestionsFilter,
legendFilePath,
hiddenCols, hiddenSecrets,
getters/setters per filtr
```

### 4. `PlotGridLayoutState` (~40 linii)
```typescript
tabZoomLevels, columnWidths,
getZoom(), setZoom(), zoomIn(), zoomOut(), resetZoom(),
getColumnWidth(), setColumnWidth()
```

`PlotGridState` zostaje jako **fasada** (deleguje do 4 serwisów) lub usuwany całkowicie — `PlotGridView` trzyma 4 referencje.

## Kontekst

- Wykryte przez graphify (community 0 "PlotGridState", cohesion 0.065)
- Blokuje refaktoryzację `PlotGridView` (1806 linii) — View nie może zostać podzielony, bo State jest monolitem
- Trudne testowanie jednostkowe (stan nieizolowany)
- Dodawanie nowych filtrów/zakładek zagmatwia plik dalej

> [!idea] [[PlotGridView]]
> PlotGridView też jest God Object (1806 linii, 57 edges) — po podziale State łatwiej go rozbić.