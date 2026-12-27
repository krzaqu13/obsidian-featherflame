---
file_type: Bug
obszar: writing
status: otwarty
tags: [architecture, god-object, refactoring, manuscriptview]
last_updated: 2026-12-18
priorytet: średni
---

> [!info] Jak wypełnić (usuń ten callout po wypełnieniu)
> Plik typu `bug` opisuje coś, co **istnieje w kodzie, ale nie działa prawidłowo** — niepodłączony komponent, błędne zachowanie, dług techniczny, stub udający działającą funkcję.
> `severity`: krytyczny / wysoki / średni / niski
> `status`: otwarty / w trakcie / zamknięty
> `obszar`: dashboard / connections / writing / worldbuilding / databases / text-editor / settings / architecture / design-system / data-model / global-layout

## Problem

`ManuscriptView` (`src/areas/writing/ManuscriptView.ts`, 1280 linii) to duża klasa mieszająca: rendering listy scen, lazy mounting edytorów CodeMirror, wyszukiwanie, focus mode, formatting toolbar, search panel, filtrowanie, statystyki, stan scroll/kursor.

Graphify: **Community 2 "ManuscriptView", cohesion 0.082** — 19 węzłów, słabo powiązane wewnętrznie.

## Gdzie w kodzie

- `src/areas/writing/ManuscriptView.ts` (1280 linii)
- Modułowy `_lastManuscriptState` (globalny stan scroll/kursor)
- `IntersectionObserver` + `ResizeObserver` per edytor
- `atomicCompartment` (CodeMirror extension) — nie czyszczony w `destroy()`

## Jak naprawić

Podziel na:

### 1. `ManuscriptRenderer` (~300 linii)
- `render()`, `renderSceneList()`, `renderScene()`, `rerender()`
- Lazy mounting (`IntersectionObserver`), `mountEditor()`, `unmountEditor()`
- `focusObserver`, `editorResizeObservers`

### 2. `ManuscriptSearch` (~150 linii)
- `searchOpen`, `searchInput`, `replaceInput`, `searchMatches`
- `openSearch()`, `closeSearch()`, `findNext()`, `findPrev()`, `replace()`
- Highlight decorations w edytorach

### 3. `ManuscriptToolbar` (~100 linii)
- `showFormattingToolbar`, `focusMode`, `plainText`, `lockLinks`
- `buildTopbarControls()`, `buildFormattingToolbar()` (delegacja do `FormattingToolbar.ts`)

### 4. `ManuscriptFilters` (~80 linii)
- `filterAct`, `filterStatus`, `sortMode`
- `applyFilters()`, `getFilteredScenes()`

### 5. `ManuscriptState` (~50 linii) — zastępuje modułowy `_lastManuscriptState`
- `lastScrollTop`, `lastCursorAnchor`, `lastCursorHead`, `lastScenePath`
- Per projekt (nie globalny)

### 6. `ManuscriptEditorManager` (~150 linii)
- Tworzenie/niszczenie `EditorView` z extensionami (`beatSectionEditorExtension`, `atomicCompartment`)
- `atomicCompartment` cleanup w `destroy()`

`ManuscriptView` zostaje jako **fasada** (deleguje do 6 serwisów, ~100 linii).

## Kontekst

- 65 izolowanych węzłów w graphify (np. `ConfidenceIconWidget`, `EmptySectionPlaceholderWidget`, `MarkerLineInfo`) — część z nich to typy z `beatSectionEditorExtension` niepodłączone do reszty grafu
- `IntersectionObserver` + `ResizeObserver` per edytor → wycieki pamięci przy 100+ scenach
- Brak wirtualizacji — renderuje wszystkie sceny w DOM (tylko edytory lazy)
- Stan scroll/kursor globalny (`_lastManuscriptState`) — kolizje przy przełączaniu projektów

> [!idea] [[beatSectionEditorExtension]]
> Extension używany w PlotGridBeatsView, nie w ManuscriptView — ale typy (ConfidenceIconWidget, EmptySectionPlaceholderWidget) są wspólne.