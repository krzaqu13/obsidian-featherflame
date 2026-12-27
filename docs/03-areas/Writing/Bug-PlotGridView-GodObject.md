---
file_type: Bug
obszar: writing
status: otwarty
tags: [architecture, god-object, refactoring, plotgridview]
last_updated: 2026-12-18
priorytet: wysoki
---

> [!info] Jak wypełnić (usuń ten callout po wypełnieniu)
> Plik typu `bug` opisuje coś, co **istnieje w kodzie, ale nie działa prawidłowo** — niepodłączony komponent, błędne zachowanie, dług techniczny, stub udający działającą funkcję.
> `severity`: krytyczny / wysoki / średni / niski
> `status`: otwarty / w trakcie / zamknięty
> `obszar`: dashboard / connections / writing / worldbuilding / databases / text-editor / settings / architecture / design-system / data-model / global-layout

## Problem

`PlotGridView` (`src/areas/writing/PlotGridView.ts`, 1806 linii) to **God Object** — miesza orchestrację, event handling, rendering, modal management, state management.

Graphify: **57 edges, community 4/5** — wysoki betweenness centrality (0.127), most connected node.

## Gdzie w kodzie

- `src/areas/writing/PlotGridView.ts` (1806 linii)
- Importuje: 50+ modułów (serwisy, widoki, modale, komponenty, modele, stan)
- Metody: `loadData`, `render`, `switchTab`, `handleCellClick/DoubleClick`, `openQuickEditModal`, `selectColumnFromFile`, `renderShell`, `saveColumnWidths`, `handleKeyDown`, i 30+ innych

## Jak naprawić

Podziel na klasy z jedną odpowiedzialnością:

### 1. `PlotGridController` (~200 linii) — Orchestracja
- `loadData()`, `render()`, `switchTab()`, `destroy()`
- Zarządza cyklem życia widoków zakładek
- Deleguje do `PlotGridRenderer`

### 2. `PlotGridRenderer` (~300 linii) — Rendering shell
- `renderShell()`, `renderTabContent()`, `renderDrawer()`
- Tworzy DOM: topbar, kontener zakładki, drawer
- Używa `PlotGridHeader`, `PlotGridDrawer`, widoków z `views/`

### 3. `PlotGridEventHandler` (~150 linii) — Event handling
- `handleCellClick/DoubleClick`, `handleKeyDown`, `selectColumnFromFile`
- `openQuickEditModal()`, `handleColumnMenuAction()`
- Deleguje zapis do Writerów

### 4. `PlotGridModalManager` (~100 linii) — Modal lifecycle
- Tworzenie/zamykanie: `QuickEditModal`, `FieldMappingModal`, `CreateEntityModal`, `SubcolumnModal`, `ArcDefinitionModal`, `DecisionModal`, `LinkSecretBeatsModal`, `MoveUnassignedEntriesModal`, `CreateAreaModal`
- Focus management, cleanup

### 5. `PlotGridStateFacade` (nowy, po podziale State) — Delegacja do 4 stanów

### 6. `PlotGridTabRegistry` (już istnieje jako `tabRegistry.ts`) — Rejestracja zakładek

## Kontekst

- Blokuje testowanie (trudno zmockować 50 zależności)
- Każda zmiana w UI ryzykuje regresją w logice zapisu / stanach
- Po podziale `PlotGridState` (Bug-PlotGridState-GodObject) to naturalny kolejny krok
- `ModalShell` (27 edges) też kandydat na wyciągnięcie z `PlotGridView` do `PlotGridModalManager`

> [!idea] [[Bug-PlotGridState-GodObject]]
> Najpierw rozbij PlotGridState — wtedy PlotGridView będzie miał mniejsze zależności.
> [!idea] [[PlotGridComponents]]
> 23 modale + 9 widoków — ModalManager przejmie zarządzanie modalami.