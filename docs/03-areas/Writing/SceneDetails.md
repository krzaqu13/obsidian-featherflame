---
file_type: Doc
obszar: writing
tags: [scene-details, inspector, modal, editor, status, tags, pov, timeline-mode, linked-beat, delete, refresh]
last_updated: 2026-12-18
---

# SceneDetails — Wspólny inspektor / modal szczegółów sceny

## Co to jest

`SceneDetails` (`src/areas/writing/SceneDetails.ts`, 1047 linii) to **wspólny komponent** używany jako:
1. **Inspector panel** (prawy bok) w `TimelineView`, `WritingBoard`, `ManuscriptView`, `StoryGraphView`
2. **Drawer content** w `PlotGridDrawer` (tryb `scene`)
3. **Samodzielny modal** (przez `ConfirmModal` do potwierdzeń)

Zawiera formularz edycji sceny, zarządzanie statusem, tagami, POV, linked beat, timeline mode, setup/payoff scenami, licznikami słów.

## Jak to działa

### Architektura

```typescript
// Konstruktor
new SceneDetails(container, plugin, callbacks)

// Callbacks (wstrzykiwane przez konsumenta)
interface SceneDetailsCallbacks {
  onEdit: (scene: Scene) => void;           // otwórz w edytorze Obsidian
  onDelete: (scene: Scene) => void;         // usuń scenę
  onRefresh: () => void;                    // odśwież widok nadrzędny
  onStatusChange?: (scene: Scene, newStatus: SceneStatus) => void;
  onClose?: () => void;                     // zamknij panel/drawer
}
```

### Renderowanie (`show(scene)`)

Wypełnia `container` formularzem:
- **Nagłówek**: tytuł sceny, akt/rozdział badge, status select, przyciski (Edit, Delete, Refresh, Close)
- **Pola formularza**:
  - `Title` (text)
  - `Act` / `Chapter` / `Order` (number)
  - `POV` (wikilink picker → `[[Postacie/Name|Name]]`)
  - `Linked Beat` (wikilink picker → `[[Beaty/...|...]]`)
  - `Timeline Mode` (select: `linear` / `swimlane` / `chapter` / `custom`)
  - `Setup Scenes` / `Payoff Scenes` (tag-pill input z autouzupełnianiem z istniejących scen)
  - `Word Count` / `Target Words` (number)
  - `Tags` (tag-pill input z autouzupełnianiem)
  - `Status` (select z `STATUS_ORDER` + polskie etykiety)
- **Przycisk Save** → `SceneReader.updateScene()` → `onRefresh()`

### Tag-pill input (`renderTagPillInput`)

Wspólny komponent dla `Tags`, `Setup Scenes`, `Payoff Scenes`:
- Chipy (pills) z `×` do usuwania
- Autouzupełnianie z `getSuggestions()` (np. istniejące tagi / ścieżki scen)
- `onChange(values)` → async aktualizacja

### ConfirmModal

Prosty modal potwierdzenia (usuwanie sceny, destrukcyjne akcje):
- `title`, `message`, `confirmLabel`, `onConfirm`
- Używa `buildModalShell` (wspólna shell modalna z PlotGrid)

### Integracja z widokami

| Widok | Tryb użycia | Container |
|-------|-------------|-----------|
| `TimelineView` | Inspector panel (prawy bok) | `feather-flame-inspector-panel` |
| `WritingBoard` | Inspector panel (prawy bok) | `feather-flame-inspector-panel` |
| `ManuscriptView` | Inspector panel (prawy bok) | `feather-flame-inspector-panel` |
| `StoryGraphView` | Inspector panel (prawy bok) | `feather-flame-inspector-panel` |
| `PlotGridDrawer` | Drawer content (tryb `scene`) | `drawerEl` wewnątrz `PlotGridView` |

### Stan wewnętrzny

```typescript
private currentScene: Scene | null;
private formEl: HTMLElement | null;
// pola formularza: titleEl, actEl, chapterEl, orderEl, povEl, beatEl, timelineModeEl, ...
private setupScenesEl, payoffScenesEl, tagsEl; // tag-pill inputs
private wordCountEl, targetWordsEl, statusEl;
```

## Powiązania

- Używa: `SceneReader` (zapis), `Scene`, `SceneStatus`, `STATUS_ORDER`, `getStatusCfg`, `TIMELINE_MODES`, `TIMELINE_MODE_LABELS`, `plural` (i18n), `buildModalShell`, `MarkdownRenderer` (Obsidian)
- Eksportuje: `SceneDetailsCallbacks`, `ConfirmModal`, `renderTagPillInput`
- Wywoływany z: `TimelineView`, `WritingBoard`, `ManuscriptView`, `StoryGraphView`, `PlotGridDrawer`

## Znane problemy

- **1047 linii** — duży komponent mieszający: rendering formularza, logikę tag-pill, modal confirm, walidację, zapis.
- `renderTagPillInput` zduplikowana logika (autocomplete, chip rendering) — kandydat na wyciągnięcie do `src/ui/TagPillInput.ts`.
- `ConfirmModal` w tym samym pliku — powinien być w `src/ui/ConfirmModal.ts`.
- Brak debounce na `onChange` tag-pill — każdy keystroke = async update.
- `Setup Scenes` / `Payoff Scenes` autouzupełnianie nie filtruje już dodanych (można dodać duplikat).
- `POV` / `Linked Beat` pickery — proste inputy, brak wyszukiwarki / selektora z listy.
- Inspector panel w `TimelineView`/`WritingBoard` ma `display: none` domyślnie — pokazywany przez `inspector.show()`, ale nie animowany.