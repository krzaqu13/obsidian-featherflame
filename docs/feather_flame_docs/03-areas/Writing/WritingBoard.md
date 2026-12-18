---
file_type: Doc
obszar: writing
tags: [board, kanban, corkboard, scenes, act, status, chapter, drag-drop, inspector]
last_updated: 2026-12-18
---

# WritingBoard — Kanban / Corkboard scen

## Co to jest

`WritingBoard` (`src/areas/writing/WritingBoard.ts`, 273 linie) to tablica scen w dwóch trybach: **Kanban** (kolumny = Akt / Status / Rozdział) i **Corkboard** (karty na swobodnej płaszczyźnie, planowane). Współdzieli `SceneDetails` (inspektor) z Timeline/Manuscript/StoryGraph.

## Jak to działa

### Tryby (`BoardMode`)

| Tryb | Opis | Status |
|------|------|--------|
| `kanban` | Kolumny z kartami scen, drag & drop między kolumnami | ✅ Działa |
| `corkboard` | Swobodne rozmieszczanie kart (jak tablica korekowa) | 🔴 Placeholder |

### Grupowanie kolumn (`BoardGroupBy`)

| Wartość | Kolumny | Logika |
|---------|---------|--------|
| `act` | Akt 1, Akt 2, Akt 3, Epilog, Prolog | `scene.Act` (0 = Prolog, -1 = Epilog) |
| `status` | Idea, Outlined, Draft, Written, Revised, Final, Todo, Working, Complete | `scene.Status` / `scene.stan` (z `STATUS_ORDER`) |
| `chapter` | Rozdział 1, 2, 3... | `scene.Chapter` |

### Renderowanie

1. `render()` → `SceneReader.getAllScenes()` → `buildColumns(scenes)` → tablica `BoardColumn[]`
2. `BoardColumn = { id, title, scenes: Scene[] }`
3. Kontener: `feather-flame-board-layout` → `feather-flame-board-main` (kolumny) + `feather-flame-inspector-panel` (prawy bok)
4. Kolumna = `feather-flame-board-column` → nagłówek + lista kart `feather-flame-scene-card`
5. Karta = tytuł sceny, akt/rozdział, status badge, liczba słów, ikona POV

### Interakcje

- **Kliknięcie karty** → `selectedScenePath` → `inspector.show(scene)`
- **Drag & drop** (kanban) — przeciąganie karty między kolumnami → aktualizuje `Act` / `Status` / `Chapter` w pliku sceny przez `SceneReader.updateScene()`
- **Inspektor** (`SceneDetails`) — callbacks: `onEdit`, `onDelete`, `onRefresh`, `onStatusChange`, `onClose`

### Stan

```typescript
groupBy: 'act' | 'status' | 'chapter' = 'act';
boardMode: 'kanban' | 'corkboard' = 'kanban';
selectedScenePath: string | null;
```

### Topbar Controls (planowane / do dołączenia)

Brak dedykowanych kontrolek w topbarze — grupowanie i tryb zmienne wewnątrz klasy. Plan: dodać do `WritingArea.buildBoardControls()` lub `FeatherFlameMainView`.

## Powiązania

- Używa: `SceneReader`, `Scene`, `BoardColumn`, `BoardGroupBy`, `BoardMode`, `STATUS_ORDER`, `getStatusCfg`, `SceneDetails`, `plural` (i18n)
- Wywoływany z: `WritingArea.renderMain('board')`
- Współdzieli `SceneDetails` z: `TimelineView`, `ManuscriptView`, `StoryGraphView`, `PlotGridDrawer`

## Znane problemy

- **Corkboard = placeholder** — brak implementacji (swobodne pozycjonowanie, zapisz pozycje).
- **Drag & drop** — działa w kanban, ale brak wizualnego feedbacku (ghost, drop zone highlight).
- Brak kontrolek w topbarze — użytkownik nie może zmienić `groupBy` / `boardMode` z UI.
- `rerender()` odbudowuje cały DOM — przy 50+ scenach zauważalne.
- Brak wirtualizacji / paginacji kolumn.
- Kolumny `status` używają `STATUS_ORDER` (stały porządek) — niekonfigurowalne.
- `Chapter` grouping — puste rozdziały nie pokazują się (brak kolumny "brak rozdziału").