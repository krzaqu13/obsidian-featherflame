---
file_type: Bug
obszar: writing
status: otwarty
tags: [architecture, god-object, refactoring, storygraphview, svg]
last_updated: 2026-12-18
priorytet: średni
---

> [!info] Jak wypełnić (usuń ten callout po wypełnieniu)
> Plik typu `bug` opisuje coś, co **istnieje w kodzie, ale nie działa prawidłowo** — niepodłączony komponent, błędne zachowanie, dług techniczny, stub udający działającą funkcję.
> `severity`: krytyczny / wysoki / średni / niski
> `status`: otwarty / w trakcie / zamknięty
> `obszar`: dashboard / connections / writing / worldbuilding / databases / text-editor / settings / architecture / design-system / data-model / global-layout

## Problem

`StoryGraphView` (`src/areas/writing/StoryGraphView.ts`, 1964 linie) — największy plik w codebase. Miesza: SVG rendering, data loading, UI state, interactions, panels (Figma layout), tooltips, guides, zoom/pan, resize handling.

Graphify: **#1 God Node (75 edges), Community 1 "StoryGraphView", cohesion 0.074** — highest betweenness centrality (0.222), cross-community bridge do TimelineView i ManuscriptView.

## Gdzie w kodzie

- `src/areas/writing/StoryGraphView.ts` (1964 linie)
- `StoryGraphReader` (serwis) — odczyt danych
- SVG: `chartWrap`, `svg`, `sceneStripEl`, `beatPanelEl`, `tooltipEl`, `guideLine`
- Panel Figma: `scenePanelEl`, `connPanelEl`, `subplotPanelEl` (częściowo zaimplementowane)
- `ResizeObserver`, `wheel`/`drag` handlers, `rerenderTimer` debounce

## Jak naprawić

Podziel na:

### 1. `StoryGraphDataLoader` (~100 linii)
- `loadData()` → `StoryGraphReader.readStoryGraphData()`
- `refresh()` → ponowny odczyt + `rerender()`

### 2. `StoryGraphSVGRenderer` (~500 linii)
- `renderSVG()`, `renderStoryLine()`, `renderSceneBars()`, `renderBeatNodes()`, `renderSubplotLayers()`
- `renderSceneStrip()`, `updateStoryCurveSamples()`
- `svgW`, `svgH`, `chartWrap`, `svg`, `sceneStripEl`, `beatPanelEl`

### 3. `StoryGraphInteractionHandler` (~200 linii)
- `wheel` (zoom), `drag` (pan), `click` (selekcja beat/scena)
- `guideLine` synchronizacja, `tooltipEl` pokazywanie
- `activeFilters`, `hiddenSubplots`, `selectedScenePath`, `selectedBeatPath`

### 4. `StoryGraphPanels` (~300 linii)
- `beatPanelEl` (lista beatów)
- `scenePanelEl`, `connPanelEl`, `subplotPanelEl` (Figma layout — do dokończenia)
- `filterPanelEl`, `filterBtnEl`

### 5. `StoryGraphUIState` (~100 linii)
- `yMode`, `layers`, `zoomLevel`, `panOffset`
- `rerenderTimer`, `resizeObserver`
- `rerender()` debounce

### 6. `StoryGraphTopbarControls` (~80 linii)
- Y-mode select, Layer toggles, Filter panel toggle, Add Beat, Refresh
- Delegacja do `FeatherFlameMainView` / `WritingArea`

`StoryGraphView` → fasada (~150 linii) delegująca do 6 serwisów.

## Kontekst

- **Bridge node** — łączy StoryGraph z TimelineView i ManuscriptView (shared SceneDetails, SceneReader)
- Panel Figma (`scenePanelEl`, `connPanelEl`, `subplotPanelEl`) — 3 panele zadeklarowane, ale niepodłączone do danych (WIP)
- Brak wirtualizacji SVG — przy 200+ beatach spadka FPS
- `storyCurveSamples` przeliczane przy każdym rerender
- Kolory aktów (`ACT_COLORS`) hardcoded — nie z motywu
- Brak eksportu wykresu (PNG/SVG)

> [!info] [[PlotGridView]]
> Podobny problem — God View. Rozwiązanie: ten sam wzorzec (Renderer + InteractionHandler + Panels + State + TopbarControls).