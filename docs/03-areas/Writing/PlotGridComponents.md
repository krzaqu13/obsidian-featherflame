---
file_type: Doc
obszar: writing
tags: [plotgrid, components, modals, views, quickedit, fieldmapping, createentity, subcolumn, arcdefinition, decision, linksecrets, moveunassigned, createarea, matrix, beats, arcs, subplots, mechanics, secrets, characters, decisions, overview, customarea]
last_updated: 2026-12-18
---

# PlotGridComponents — Przegląd komponentów PlotGrid (Modale + Widoki)

## Co to jest

Katalog `src/areas/writing/plotgrid/` zawiera **23 komponenty modalne** (`components/`) i **9 widoków zakładek** (`views/`), które razem z `PlotGridView`, `PlotGridState`, `PlotGridDrawer` tworzą kompletny UI PlotGrid.

---

## Komponenty modalne (`components/`)

| Plik | Klasa/Eksport | Przeznaczenie | Wywoływany z |
|------|---------------|---------------|--------------|
| `QuickEditModal.ts` | `QuickEditModal` | Szybka edycja komórki / sekwencji sekretów (textarea + pewność) | `PlotGridView.handleCellDoubleClick`, `PlotGridDrawer` |
| `FieldMappingModal.ts` | `FieldMappingModal` | Mapowanie pól beatów → komórki/sekrety (tabela z selectami) | `PlotGridView` (topbar: Field Mapping) |
| `CreateEntityModal.ts` | `CreateEntityModal` | Tworzenie nowego: Beat / Arc / Subplot / Mechanic / Secret / Decision / Character | `PlotGridView` (topbar: + Nowy...) |
| `SubcolumnModal.ts` | `SubcolumnModal`, `SubcolumnPickerModal`, `SubcolumnActionChoice` | Dodawanie/zmiana/usuwanie podkolumn | `PlotGridDrawer` (column tab), `PlotGridView` |
| `ArcDefinitionModal.ts` | `ArcDefinitionModal` | Edycja fundamentu (ghost/lie/truth/want/need), definicji podkolumn, lustra, pewności, uwag | `PlotGridDrawer` (Arc column tab), `PlotGridView` |
| `DecisionModal.ts` | `DecisionModal` | Tworzenie/edycja decyzji: pytanie, opcje, zależności (`ZalezyOd`), status, data | `PlotGridView` (decisions tab), `PlotGridDrawer` |
| `LinkSecretBeatsModal.ts` | `LinkSecretBeatsModal` | Automatyczne proponowanie linków sekretów do beatów (zasiew/częściowo/pełne/podważenie) | `PlotGridView` (topbar: Link Secrets) |
| `MoveUnassignedEntriesModal.ts` | `MoveUnassignedEntriesModal` | Przenoszenie wpisów z sekcji "Unassigned" (niezmapowane pola) do konkretnych kolumn | `PlotGridView` (beats tab / overview) |
| `CreateAreaModal.ts` | `CreateAreaModal`, `slugifyAreaName` | Tworzenie nowego obszaru użytkownika (zakładka `area:<id>`) | `PlotGridView` (topbar: + Obszar) |
| `ModalShell.ts` | `buildModalShell()` | **Wspólna shell modalna**: nagłówek (ikona, tytuł), body, footer (actions), skróty klawiszowe, focus trap, drag handle | **Wszystkie modale powyżej** |
| `PlotGridHeader.ts` | `renderPlotGridHeader()`, `renderPlotGridTopbarControls()` | Nagłówek siatki + kontrole topbaru per zakładka | `PlotGridView.render()` |
| `PlotGridOverview.ts` | `renderPlotGridOverview()` | Zakładka Overview: walidacja, liczniki pewności, pytania otwarte | `PlotGridView` (overview tab) |
| `ColumnHeaderMenu.ts` | `openColumnMenuFromHeader()`, `renderColumnHeaderMenu()` | Menu kontekstowe nagłówka kolumny (zmień nazwę, kolejność, ukryj, usuń, podkolumny) | `PlotGridHeader` |
| `ColumnResizer.ts` | `makeColumnResizable()` | Zmiana szerokości kolumn myszką (drag) + persystencja w `PlotGridState.columnWidths` | `PlotGridMatrixView` |
| `EditableEntryList.ts` | `renderEditableEntryList()` | Lista wpisów komórki w drawerze (tryb `cell`) z ikonami pewności, usuwaniem, edycją | `PlotGridDrawer` |
| `EditableFieldRow.ts` | `EditableFieldType`, `renderEditableFieldRow()` | Wiersz edycyjny pola w modalach (QuickEdit, FieldMapping, itp.) | `QuickEditModal`, `FieldMappingModal` |
| `CellEntryRenderer.ts` | `renderCellEntry()` | Renderowanie pojedynczego wpisu komórki w macierzy (z tooltip, pewność) | `PlotGridMatrixView` |
| `ArcFoundationCards.ts` | `renderArcFoundationCards()` | Karty fundamentu arcy (Ghost, Lie, Truth, Want, Need) w Arcs View | `PlotGridArcsView` |
| `ArcMirrorTable.ts` | `renderArcMirrorTable()` | Tryb Lustro (Mirror) — porównanie dwóch arków side-by-side | `PlotGridArcsView` (arcsViewMode=mirror) |
| `NotionTableHeader.ts` | `renderNotionTh()` | Nagłówek tabeli w stylu Notion (sort, filter, resize, menu) | `PlotGridMatrixView`, `PlotGridBeatsView`, `PlotGridArcsView` |
| `ConfidenceCounters.ts` | `renderConfidenceCounters()` | Liczniki PEWNE/CZĘŚCIOWO/ROBOCZE/PUSTE w Overview / nagłówku | `PlotGridOverview`, `PlotGridHeader` |
| `SecretChip.ts` | `renderSecretChip()` | Chip sekretu w macierzy / liście (kolor, ikona, klik → drawer) | `PlotGridMatrixView`, `PlotGridSecretsView` |
| `TensionTempoBars.ts` | `renderTensionTempoBars()` | Paski napięcia/tempa w wierszach beatów (wizualizacja StoryTension/StoryPacing) | `PlotGridMatrixView`, `PlotGridBeatsView` |
| `ValidationBadge.ts` | `ValidationBadge` | Badge walidacji w nagłówku kolumny (warn/info count) | `PlotGridHeader` |

### `ModalShell` — wspólna baza

```typescript
buildModalShell(modal: Modal, options: ModalShellOptions): ModalShell
```

Opcje: `width`, `icon`, `contextLabel`, `modalClass`, `onPrimaryShortcut` (Enter), `onSecondaryShortcut` (Esc), `showCloseButton`, `draggable`.

Wszystkie modale PlotGrid używają tego — spójny wygląd, focus trap, dostępność.

---

## Widoki zakładek (`views/`)

| Plik | Funkcja renderująca | Zakładka (`PlotGridTabId`) | Opis |
|------|---------------------|----------------------------|------|
| `PlotGridMatrixView.ts` | `renderPlotGridMatrixView()` | `plotgrid` | **Główna macierz**: wiersze = Beaty, kolumny = Arc/Subplot/Mechanic + podkolumny. Komórki = wpisy + pewność. Drag-resize kolumn, dblclick → QuickEdit. |
| `PlotGridBeatsView.ts` | `renderPlotGridBeatsView()` | `beats` | Lista beatów z sekcjami (Purpose, Range, Tension, Pacing, POV, itp.). Inline edycja sekcji przez `beatSectionEditorExtension`. |
| `PlotGridArcsView.ts` | `renderPlotGridArcsView()` | `arcs` | Arcy: fundament (Ghost/Lie/Truth/Want/Need), podkolumny, definicje, lustro, pewność. Tryby: `single` / `mirror`. Filtr: `all/questions/uncertain`. |
| `PlotGridSubplotsView.ts` | `renderPlotGridSubplotsView()` | `subplots` | Analogicznie do Arcs, bez fundamentu, bez owner. |
| `PlotGridMechanicsView.ts` | `renderPlotGridMechanicsView()` | `mechanics` | Mechaniki (np. Dawkowanie: Wolno/Nie wolno/Notatka). |
| `PlotGridSecretsView.ts` | `renderPlotGridSecretsView()` | `secrets` | Dwa tryby: `matrix` (siatka Beat × Sekret z zdarzeniami) / `ladder` (drabina odsłonięć: seed → partial → reveal → undermine). Filtr: `matrix/ladder`. |
| `PlotGridCharactersView.ts` | `renderPlotGridCharactersView()` | `characters` | Postacie: atrybuty, role w arkach, filtry `all/questions/uncertain`, search. |
| `PlotGridDecisionsView.ts` | `renderDecisionsView()` | `decisions` | Graf zależności (D3-force-like SVG) / tabela. Filtry: `all/open/partial/ready/blocked`, `graph/table`, `hideSuperseded`, search. |
| `PlotGridCustomAreaView.ts` | `renderPlotGridCustomAreaView()` | `area:<id>` | Użytkownikowy obszar: własne kolumny (Arc) + macierz. Dynamiczne ładowanie z `PlotGridState.customOwners/Cols`. |

---

## Rejestracja zakładek (`tabRegistry.ts`)

```typescript
export type PlotGridTabId =
  | 'plotgrid' | 'beats' | 'arcs' | 'subplots' | 'mechanics'
  | 'secrets' | 'characters' | 'decisions' | 'overview'
  | `area:${string}`;  // dynamiczne obszary użytkownika

export function fromCustomTabId(id: string): string | null;  // wyciąga ID obszaru
export function toCustomTabId(areaId: string): PlotGridTabId; // buduje 'area:<id>'
```

---

## Specyfikacje encji (`entitySpecs.ts`)

`getEntitySpec(type: 'beat'|'arc'|'subplot'|'mechanic'|'secret'|'decision'|'character'|'area')` → konfiguracja dla `CreateEntityModal`:
- `icon`, `label`, `color`, `defaultFields`, `requiredFields`, `folderKey` (np. `folder_beats`), `fileNamePattern`.

---

## Powiązania

- **Wszystkie modale** → `ModalShell` (`buildModalShell`)
- **Widoki** → `PlotGridState` (dane, filtry, zoom), `PlotGridDrawerCallbacks` (akcje), `PlotGridWriter`/`ArcDefinitionWriter`/`DecisionWriter` (zapis)
- **Matrix/Beats/Arcs/Secrets Views** → `NotionTableHeader`, `ColumnResizer`, `ColumnHeaderMenu`, `CellEntryRenderer`, `SecretChip`, `TensionTempoBars`, `ValidationBadge`
- **Drawers** → `QuickEditModal`, `SubcolumnModal`, `ArcDefinitionModal`, `SceneDetails`, `CreateEntityModal`, `DecisionModal`

---

## Znane problemy (z graphify)

- **23 modale + 9 widoków = 32 pliki** w `plotgrid/` — duża powierzchnia API.
- `ModalShell` to **God Component** (27 edges w graphify) — wszystkie modale zależą od niego; zmiana shella ryzyko regresji.
- `PlotGridHeader` / `NotionTableHeader` / `ColumnHeaderMenu` / `ColumnResizer` — logika nagłówka/tabeli rozproszona na 4 pliki.
- `EditableEntryList` / `EditableFieldRow` / `CellEntryRenderer` / `renderCellEntriesInteractive` (w Drawer) — duplikacja logiki renderowania wpisu komórki.
- `ConfidenceIconWidget` / `ConfidenceCounters` / `ValidationBadge` — 3 komponenty dla pewności/walidacji, spójność stylów?
- `PlotGridMatrixView` (główna siatka) — najbardziej złożony widok, brak wirtualizacji (renderuje wszystkie komórki).
- Brak Storybook / testów wizualnych dla komponentów.