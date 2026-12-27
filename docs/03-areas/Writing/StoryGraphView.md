---
file_type: Doc
obszar: writing
tags: [storygraph, svg, tension-curve, scenes, beats, subplots, layers, filters, visualization]
last_updated: 2026-12-18
---

# StoryGraphView — Wykres napięcia fabularnego (SVG)

## Co to jest

`StoryGraphView` (`src/areas/writing/StoryGraphView.ts`, 1964 linie) to wizualizacja fabuły jako wykres SVG: krzywa napięcia (Story Tension) beatów, słupki scen, warstwy subplotów, węzły beatów, filtry, tryby osi Y. Kontrolki w globalnym topbarze FeatherFlame.

## Jak to działa

### Źródło danych

- `StoryGraphReader` (`src/services/StoryGraphReader.ts`) — buduje `StoryGraphData`:
  - `beats: StoryBeat[]` — z `Act`, `Order`, `StoryTension`, `BeatNr`, `title`
  - `scenes: GraphScene[]` — z `Act`, `Chapter`, `Order`, `wordCount`, `status`, `beat` link
  - `subplots: Subplot[]` — do warstw subplotów
- Dane odświeżane przy `refresh()` / `rerender()`

### Renderowanie SVG

| Element | Opis |
|---------|------|
| **Krzywa fabuły** (`storyLine`) | Interpolacja `curveMonotoneX` (d3-shape-like) po punktach `(x=Order, y=StoryTension)` beatów. Kolor `#E7C978`. |
| **Słupki scen** (`bars`) | Pionowe prostokąty pod krzywą: wysokość ~ `wordCount` (z normalizacją), szerokość = odstęp beatów. Kolory per `Act` (`ACT_COLORS`: 1=`#1C1914`, 2=`#282117`, 3=`#373125`). |
| **Węzły beatów** (`nodes`) | Koła na krzywej, rozmiar = `StoryTension`, hover → tooltip z tytułem, napięciem, tempem. |
| **Warstwy subplotów** (`subplots`) | Linie łączące beaty należące do danego subplotu (kolor subplotu). |
| **Pasek scen** (`sceneStrip`) | Dolny pasek z mini-kartami scen (akt/rozdział/status/słowa), scrollowalny, synchroniczny z SVG. |

### Tryby osi Y (`GraphYMode`)

| Tryb | Oś Y | Użycie |
|------|------|--------|
| `tension` | `StoryTension` (1–10) | Domyślny — napięcie fabularne |
| `pacing` | `StoryPacing` (1–10) | Tempo narracji |
| `words` | `wordCount` scen | Obciążenie słowami |

### Warstwy (włączane/wyłączane w topbarze)

| Flaga | Opis |
|-------|------|
| `bars` | Słupki scen (domyślnie włączone) |
| `storyLine` | Krzywa napięcia (domyślnie włączone) |
| `subplots` | Linie subplotów (domyślnie włączone) |
| `nodes` | Węzły beatów (domyślnie włączone) |

### Filtry i interakcje

- **Filtr beatów** (`activeFilters: Set<string>`) — podświetla tylko wybrane beaty na wykresie
- **Ukryte subploty** (`hiddenSubplots: Set<string>`) — usuwa warstwę subplotu
- **Wskazówka (guide line)** — pionowa linia przy hoverze na scenie/beacie, synchronizuje `sceneStrip` i panel beatów
- **Panel beatów** (`beatPanelEl`) — boczny panel z listą beatów (klikalne, otwierają plik)
- **Panele Figma** (`scenePanelEl`, `connPanelEl`, `subplotPanelEl`) — nowe layout panels (WIP)

### Topbar Controls (budowane przez `FeatherFlameMainView`)

- **Y-mode select**: Tension / Pacing / Words
- **Layer toggles**: 4 checkboxy (Bars, Story Line, Subplots, Nodes)
- **Filter panel toggle**: otwiera `filterPanelEl` z listą beatów
- **Add Beat button**: `CreateEntityModal` (typ Beat)
- **Refresh**: `rerender()` z ponownym odczytem danych

### Zoom / Pan

- `wheel` + `Ctrl` → zoom SVG (skala `svgW`/`svgH`)
- `drag` → pan (przesuwanie wykresu)
- `resizeObserver` → auto-przeskalowanie przy zmianie rozmiaru kontenera

### Selekcja i nawigacja

- Kliknięcie węzła beat → `selectedBeatPath` → otwiera plik beatu
- Kliknięcie słupka sceny → `selectedScenePath` → otwiera `SceneDetails` w inspectorze
- `guideScenePath` / `guideBeatPath` — synchronizacja paneli

## Struktura kluczowa

```typescript
// Stan widoku
private yMode: GraphYMode = 'tension';
private layers: Record<LayerFlag, boolean> = { bars: true, storyLine: true, subplots: true, nodes: true };
private activeFilterBeat: StoryBeat | null;
private selectedScenePath: string | null;
private selectedBeatPath: string | null;
private hiddenSubplots: Set<string> = new Set();
private activeFilters: Set<string> = new Set();

// SVG
private svg: SVGSVGElement | null;
private chartWrap: HTMLElement | null;
private sceneStripEl: HTMLElement | null;
private beatPanelEl: HTMLElement | null;

// Debounce
private rerenderTimer: ReturnType<typeof setTimeout> | null;

// Krzywa fabuły (próbkowana do wysokości słupków)
private storyCurveSamples: Array<{ x: number; y: number }> = [];
```

## Powiązania

- Używa: `StoryGraphReader`, `StoryBeat`, `GraphScene`, `GraphYMode`, `StoryGraphData` (modele), `plural` (i18n)
- Renderuje: SVG (`createElementNS`), `ResizeObserver`
- Wywoływany z: `WritingArea.renderMain('story-graph')`
- Współdzieli `SceneDetails` (inspektor) z Timeline/Board

## Znane problemy

- **1964 linie** — monolitowa klasa: rendering SVG, data loading, UI state, interactions, panels. Kandydat na rozbicie na: `StoryGraphRenderer`, `StoryGraphDataLoader`, `StoryGraphUIState`, `StoryGraphPanels`.
- **Brak wirtualizacji** — wszystkie beaty/sceny renderowane w DOM (SVG nodes + scene strip items). Przy 200+ beatach spadka wydajności.
- `storyCurveSamples` przeliczane przy każdym `rerender()` — może być drogie.
- Panel Figma (`scenePanelEl`, `connPanelEl`, `subplotPanelEl`) — częściowo zaimplementowane, niepodłączone do danych.
- Brak eksportu wykresu (PNG/SVG) — feature request.
- Kolory aktów (`ACT_COLORS`) hardcoded — nie konfigurowalne z motywem.