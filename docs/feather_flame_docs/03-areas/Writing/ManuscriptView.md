---
file_type: Doc
obszar: writing
tags: [manuscript, editor, scenes, codemirror, formatting, search]
last_updated: 2026-12-18
---

# ManuscriptView — Pełny manuskrypt z edytorami scen

## Co to jest

`ManuscriptView` (`src/areas/writing/ManuscriptView.ts`, 1280 linii) to główny widok do pisania i czytania manuskryptu. Renderuje listę scen jako sekwencję edytowalnych bloków (CodeMirror 6), z lazy-loadingiem, wyszukiwaniem, formatowaniem, focus mode, statystykami słów.

## Jak to działa

### Główne możliwości

| Funkcja | Implementacja |
|---------|---------------|
| **Edytory scen** | CodeMirror 6 (`EditorView`), atomic-links extension (wikilinki jako niepodzielne), read-only / edit mode |
| **Lazy loading** | `IntersectionObserver` montuje edytory tylko gdy są w viewport (+ bufor) |
| **Wyszukiwanie** | Panel search/replace z regex, case-sensitive, whole-word, nawigacja po matchach |
| **Focus Mode** | Ukrywa UI, zostawia tylko aktywny edytor (`focusMode = true`) |
| **Formatting Toolbar** | `buildFormattingToolbar` (bold, italic, link, heading, callout, itp.) — toggle `showFormattingToolbar` |
| **Plain text / Rich** | `plainText` toggle — przełącza tryb podglądu (bez CM decorations) |
| **Lock Links** | `lockLinks` — uniemożliwia edycję wikilinków |
| **Filtrowanie** | `filterAct` (all/1/2/3...), `filterStatus` (all/idea/draft/...), `sortMode` (reading/chronological/title) |
| **Statystyki** | `totalWordCount`, `renderedSceneCount` — liczone na bieżąco |
| **Stan kursora/scroll** | Modułowy `_lastManuscriptState` — przetrwa przełączanie zakładek |

### Źródło danych

- `SceneReader` (`src/services/SceneReader.ts`) — czyta pliki `Class: Scene` z folderu projektu
- Sceny sortowane przez `compareActChapter` (`actChapter.ts`)
- Statusy ze `STATUS_ORDER` i `getStatusCfg` (`models/Scene.ts`)

### Renderowanie

1. `render()` → czyta aktywny projekt → buduje listę scen → `renderSceneList()`
2. Każda scena = `div.feather-flame-manuscript-scene` z nagłówkiem (akt/rozdział/status/słowa) + edytor CM
3. `IntersectionObserver` (`lazyObserver`) → `mountEditor(scenePath)` przy wejściu w viewport
4. `focusObserver` śledzi focus → `hasActiveFocus`, `focusedScenePath`

### Topbar controls (`buildTopbarControls`)

- Focus mode toggle (ikonka `eye` / `eye-off`)
- Plain text toggle (`file-text` / `type`)
- Lock links (`link` / `link-2`)
- Formatting toolbar toggle (`bold`)
- Search toggle (`search`)
- Filter Act (select)
- Filter Status (select)
- Sort mode (select)
- Stats badge (scen / słowa)

### Search panel

- Input search + replace
- Checkboxy: Case sensitive, Whole word, Regex
- Prev/Next/Close buttons
- Highlight match w edytorze (decorations)

### Event handling

- `onStateChange` callback → odświeża nadrzędny widok
- `openScene(path)` → otwiera plik w domyślnym edytorze Obsidian
- `rerender()` → pełne przeładowanie z zachowaniem selection

## Struktura kluczowa

```typescript
// Stan widoku
focusMode = false;
plainText = true;
lockLinks = false;
showFormattingToolbar = false;
searchOpen = false;

filterAct = 'all';
filterStatus = 'all';
sortMode: 'reading' | 'chronological' | 'title' = 'reading';

// Lazy mounting
private lazyObserver: IntersectionObserver;
private mountingPaths: Map<string, symbol>;
private teardownToken: symbol; // chroni przed montowaniem po unmount
```

## Powiązania

- Używa: `SceneReader`, `buildFormattingToolbar`, `compareActChapter`, `plural` (i18n)
- Tworzy: `SceneDetails` (inspektor w prawym panelu — współdzielony z Board/Timeline)
- CodeMirror: `@codemirror/view`, `@codemirror/state`, `syntaxTree`
- Wywoływany z: `WritingArea.renderMain('manuscript')`

## Znane problemy

- **1280 linii** — duża klasa, kandydat na rozbicie (editor logic, search logic, toolbar, rendering)
- `IntersectionObserver` + `ResizeObserver` per edytor — możliwe wycieki pamięci przy dużej liczbie scen
- `atomicCompartment` (CodeMirror extension) — nie jest czyszczony w `destroy()`
- Brak wirtualizacji listy (renderuje wszystkie sceny w DOM, tylko edytory są lazy)
- Stan scroll/kursor modułowy (`_lastManuscriptState`) — globalny, może kolidować przy wielu projektach