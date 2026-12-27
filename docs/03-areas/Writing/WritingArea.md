---
file_type: Doc
obszar: writing
tags: [orchestrator, tabs, routing, writing-area]
last_updated: 2026-12-18
---

# WritingArea — Orchestrator zakładek Writing

## Co to jest

`WritingArea` (`src/areas/writing/WritingArea.ts`) to kontroler najwyższego poziomu dla obszaru Writing. Zarządza cyklem życia widoków zakładek, ich renderowaniem w kontenerze, a także budowaniem kontrolek w globalnym topbarze FeatherFlame.

## Jak to działa

### Zakładki obsługiwane przez `renderMain(container, tabId)`

| `tabId` | Widok | Opis |
|---------|-------|------|
| `manuscript` | `ManuscriptView` | Pełny manuskrypt z edytorami scen, wyszukiwaniem, formatowaniem |
| `story-graph` | `StoryGraphView` | Wykres napięcia fabularnego (SVG), warstwy, filtry |
| `board` | `WritingBoard` | Kanban / Corkboard scen z grupowaniem (act/status/chapter) |
| `timeline` | `TimelineView` | Oś czasu scen, tryb linearny / swimlane, zoom |
| `chapter-list` | *placeholder* | Niezaimplementowane — planowana lista rozdziałów |
| inne | *placeholder* | Renderuje `renderPlaceholder` z ikoną i komunikatem |

### Zarządzanie cyklem życia

- Przełączenie zakładki (`tabId` zmienia się) → `destroy()` aktywnego `ManuscriptView` / `StoryGraphView` → `container.empty()` → `new View(...).render()`.
- `TimelineView` nie jest niszczony przy przełączaniu (zostaje w tle), bo nie ma `destroy()`.
- `WritingBoard` tworzony na nowo za każdym razem (lekki).

### Topbar controls (delegowane do widoków)

`FeatherFlameMainView.renderTopbar()` wywołuje na `WritingArea`:
- `buildManuscriptControls(rightEl)` → deleguje do `activeManuscript?.buildTopbarControls()`
- `buildTimelineControls(rightEl)` → buduje: Swimlane toggle, Group-by select, Order select, Zoom in/out, Refresh

### Stan wewnętrzny

```typescript
activeTimeline: TimelineView | null;
activeManuscript: ManuscriptView | null;
activeStoryGraph: StoryGraphView | null;
```

`onStateChange` callback propaguje zmiany do nadrzędnego widoku (odświeżanie UI).

## Powiązania

- Tworzy: `ManuscriptView`, `StoryGraphView`, `TimelineView`, `WritingBoard`
- Używa: `SceneReader` (przez widoki), `setIcon` (Obsidian)
- Wywoływany z: `FeatherFlameMainView` (główna shell aplikacji)

## Znane problemy

- `TimelineView` nie implementuje `destroy()` — może trzymać zasoby przy częstym przełączaniu.
- `chapter-list` to placeholder — brak widoku listy rozdziałów.
- Brak centralnego zarządzania stanem scroll/focus między zakładkami (każdy widok sam sobie radzi).