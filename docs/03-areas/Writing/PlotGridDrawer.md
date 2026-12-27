---
file_type: Doc
obszar: writing
tags: [plotgrid, drawer, right-panel, cell, column, beat, scene, secret, character, editing, confidence]
last_updated: 2026-12-18
---

# PlotGridDrawer — Prawy panel szczegółów (Drawer)

## Co to jest

`PlotGridDrawer` (`src/areas/writing/plotgrid/drawer/PlotGridDrawer.ts`) to komponent renderujący **prawy boczny panel** w PlotGridView. Otwiera się przy selekcji komórki, kolumny, beatu, sceny, sekretu lub postaci. Dwa tryby: `cell` (edycja wpisów komórki + pewność) i `column` (zarządzanie kolumną/podkolumną).

## Jak to działa

### Inicjalizacja

```typescript
// W PlotGridView.render()
const drawerEl = container.createDiv('feather-flame-pg-drawer');
if (state.drawerOpen && state.selection) {
  renderPlotGridDrawer(drawerEl, state, callbacks, plugin);
}
```

### Tryby (`DrawerTabMode`)

| Tryb | Kiedy aktywny | Zawartość |
|------|---------------|-----------|
| `cell` | Selekcja `kind: 'cell'` | Lista wpisów komórki z ikonami pewności (PEWNE/CZĘŚCIOWO/ROBOCZE/PUSTE), przyciski: edytuj (QuickEdit), dodaj, usuń, zmień pewność |
| `column` | Selekcja `kind: 'column'` | Nagłówek kolumny, przyciski: zmień nazwę, kolejność, ukryj, usuń, dodaj podkolumnę, definicje (Arc), podgląd koloru |

### Selekcja (`PlotGridSelection`)

```typescript
kind: 'cell'      -> { beatFilePath, colId, sub, colType }
kind: 'column'    -> { colId, colType, sub?: string|null }
kind: 'beat'      -> { beatFilePath }
kind: 'scene'     -> { sceneFilePath }
kind: 'secret'    -> { secretId }
kind: 'character' -> { characterFilePath }
```

### Renderowanie (`renderPlotGridDrawer`)

1. **Header** — tytuł (nazwa kolumny / beat / sekret / postać), przycisk zamknij (X)
2. **Content** — switch po `state.drawerMode` + `selection.kind`:

#### Tryb `cell` (`renderCellEntriesInteractive`)
- Dla każdego wpisu w komórce (`cellValue(beat, colId, sub, colType)`):
  - Tekst wpisu (editable po kliknięciu → `QuickEditModal`)
  - Ikona pewności (`ConfidenceIconWidget`) — klik → cykliczna zmiana: PEWNE → CZĘŚCIOWO → ROBOCZE → PUSTE → PEWNE
  - Przycisk usuń wpis
- Przycisk "Dodaj wpis" → `QuickEditModal` (nowy wpis)
- Link do `FillBeatSectionsModal` (edycja sekcji beatu)

#### Tryb `column` (`renderColumnHeaderInteractive`)
- Nazwa kolumny (editable inline → zmiana nazwy)
- Kolor kolumny (podgląd)
- Przyciski: `↑`/`↓` (kolejność), `👁` (ukryj/pokaż), `🗑` (usuń kolumnę)
- Sekcja podkolumn: lista `leaves` z przyciskami edycji/usunięcia, "Dodaj podkolumnę" → `SubcolumnModal`
- Dla Arc: sekcja **Definicje** — lista podkolumn z definicjami, pewnością, lustrem, uwagami; przycisk "Edytuj" → `ArcDefinitionModal`

#### Inne tryby (delegowane)
- `beat` → `renderBeatDetails()` (podgląd beatu, status, sekcje)
- `scene` → `SceneDetails` (wspólny inspektor)
- `secret` → `renderSecretDetails()` (zdarzenia: seed/partial/reveal/undermine, reveal target, twist)
- `character` → `renderCharacterDetails()` (atrybuty, role w arkach)

### Callbacks (`PlotGridDrawerCallbacks`)

```typescript
interface PlotGridDrawerCallbacks {
  onClose: () => void;
  onCellEntryChange: (beatFilePath, colId, sub, colType, entries, statuses) => Promise<void>;
  onCellEntryDelete: (beatFilePath, colId, sub, colType, index) => Promise<void>;
  onConfidenceChange: (beatFilePath, colId, sub, colType, index, newStatus) => Promise<void>;
  onColumnRename: (colId, colType, newName) => Promise<void>;
  onColumnReorder: (colId, colType, direction) => Promise<void>;
  onColumnHide: (colId, colType, hidden) => Promise<void>;
  onColumnDelete: (colId, colType) => Promise<void>;
  onSubcolumnAdd: (ownerFilePath, slug, label) => Promise<void>;
  onSubcolumnRename: (ownerFilePath, oldSlug, newSlug) => Promise<void>;
  onSubcolumnDelete: (ownerFilePath, slug) => Promise<void>;
  onArcDefinitionChange: (arcId, aspect, definition, status, mirror, notes) => Promise<void>;
  onSecretEventChange: (secretId, events) => Promise<void>;
  // ... inne
}
```

Wszystkie callbacki delegują do `PlotGridWriter` / `ArcDefinitionWriter` / `DecisionWriter` / `PlotGridView` metod.

## Powiązania

- Używa: `PlotGridState`, `PlotGridSelection`, `DrawerTabMode`, `GridCol`, `cellValue`, `columnSubcolumns`, `visibleColumnSubcolumns`, `subcolumnLabelFor`, `buildSectionId`, `ConfidenceIconWidget`, `SceneDetails`
- Komponenty modalne: `QuickEditModal`, `SubcolumnModal`, `ArcDefinitionModal`, `CreateEntityModal`, `ConfirmModal`
- Wywoływany z: `PlotGridView.render()`
- Eksportuje: `PlotGridDrawerCallbacks`, `renderPlotGridDrawer`

## Znane problemy

- **Duża funkcja renderująca** — `renderPlotGridDrawer` ~500 linii, switch po 7 typach selekcji. Kandydat na rozbicie na `DrawerCellTab`, `DrawerColumnTab`, `DrawerBeatTab`, `DrawerSceneTab`, `DrawerSecretTab`, `DrawerCharacterTab`.
- `ConfidenceIconWidget` duplikowany z `beatSectionEditorExtension` — powinien być wspólny w `src/ui/widgets/`.
- Brak animacji otwierania/zamykania drawera (tylko CSS `display: none/block`).
- Tryb `column` dla `sub` (podkolumna) — logika `sub?: string|null` (undefined=cała kolumna, null=kolumna bez podkolumn, string=konkretna podkolumna) myląca, źle zdokumentowana.
- `renderSecretDetails` / `renderCharacterDetails` — proste, bez edycji inline (tylko podgląd). Plan: dodać QuickEdit dla sekretów/postaci.
- Brak skrótów klawiszowych w drawerze (Esc = zamknij, Enter = zapisz).