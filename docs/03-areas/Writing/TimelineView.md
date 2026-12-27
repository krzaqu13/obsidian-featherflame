---
file_type: Doc
obszar: writing
tags: [timeline, scenes, swimlane, kanban, zoom, pov, character, location, tag, inspector]
last_updated: 2026-12-18
---

# TimelineView — Oś czasu scen (Linear / Swimlane)

## Co to jest

`TimelineView` (`src/areas/writing/TimelineView.ts`, 468 linii) to widok osi czasu scen. Dwa tryby: **Linear** (sekwencyjnie) i **Swimlane** (torowe wg POV/Character/Location/Tag). Kontrolki w globalnym topbarze (budowane przez `WritingArea.buildTimelineControls`). Współdzieli `SceneDetails` (inspektor) z Board/Manuscript/StoryGraph.

## Jak to działa

### Tryby widoku

| Tryb | Opis | Ustawienie |
|------|------|------------|
| **Linear** | Sceny w porządku czytania (`reading`) lub chronologicznym (`chronological`) | `swimlaneMode = false` |
| **Swimlane** | Sceny rozłożone w torach (lanes) wg `swimlaneGroupBy` | `swimlaneMode = true` |

### Grupowanie w Swimlane (`SwimlaneGroupBy`)

| Wartość | Źródło danych | Opis |
|---------|---------------|------|
| `pov` | `scene.pov` (wikilink do postaci) | Tor = postać POV |
| `character` | `scene.characters` / `scene.pov` | Tor = postać (występowanie) |
| `location` | `scene.location` (planowane) | Tor = lokacja |
| `tag` | `scene.tags` | Tor = tag |

### Stan kontrolowany z topbaru

```typescript
zoomLevel = 1;                    // 0.5 – 3.0 (zoom in/out btns)
swimlaneMode = false;             // toggle Swimlane/Linear
swimlaneGroupBy: 'pov'|'character'|'location'|'tag' = 'pov'; // select (tylko w swimlane)
timelineOrder: 'reading'|'chronological' = 'reading';         // select
```

### Renderowanie

1. `render()` → czyta aktywny projekt + folder → `SceneReader.getAllScenes()`
2. `renderLinearTimeline()` / `renderSwimlaneTimeline()` → buduje karty scen (`feather-flame-scene-card`)
3. Karty w kontenerze z `overflow-x: auto` (zoom via CSS `transform: scale()`)
4. Inspector panel (`feather-flame-inspector-panel`) — `SceneDetails` (prawy bok, domyślnie ukryty)

### Interakcje

- **Kliknięcie karty** → `selectedScenePath` → `inspector.show(scene)` → panel się pokazuje
- **Drag & drop** (planowane) — przeciąganie kart między torami / zmianę kolejności
- **Zoom** → `zoomLevel` → CSS `transform: scale(zoomLevel)` na kontenerze kart
- **Refresh** → `rerender()` z zachowaniem selekcji

### Inspector (`SceneDetails`)

Współdzielony z `WritingBoard`, `ManuscriptView`, `StoryGraphView`. Callbacks:
- `onEdit` → `openScene()` (otwiera w domyślnym edytorze Obsidian)
- `onDelete` → `SceneReader.deleteScene()` → `refresh()`
- `onRefresh` → `refresh()`
- `onStatusChange` → `SceneReader.updateScene({status})` → `refresh()`
- `onClose` → czyści selekcję

## Powiązania

- Używa: `SceneReader`, `Scene`, `SceneStatus`, `STATUS_ORDER`, `getStatusCfg`, `SceneDetails`, `plural` (i18n)
- Topbar controls: `WritingArea.buildTimelineControls()` (swimlane toggle, group-by, order, zoom, refresh)
- Wywoływany z: `WritingArea.renderMain('timeline')`
- Współdzieli `SceneDetails` z: `WritingBoard`, `ManuscriptView`, `StoryGraphView`, `PlotGridDrawer` (scene mode)

## Znane problemy

- **Brak drag & drop** — UI gotowe (karty), ale logika przeciągania niezaimplementowana.
- `location` / `tag` grouping — pola nie istnieją w modelu `Scene` (planowane).
- Zoom via CSS `transform` — przy dużym zoomie karty mogą wykraczać poza viewport, brak `transform-origin` centrowania.
- `rerender()` czyści i buduje DOM od nowa — przy 100+ scenach zauważalne opóźnienie.
- Brak wirtualizacji / lazy renderowania kart.
- `swimlaneGroupBy` select widoczny tylko w trybie swimlane — UX: może mylić użytkownika.