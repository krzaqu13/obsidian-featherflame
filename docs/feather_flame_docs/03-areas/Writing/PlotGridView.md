---
file_type: Doc
obszar: writing
tags: [plotgrid, grid, matrix, beats, arcs, subplots, mechanics, secrets, decisions, characters, drawer, tabs]
last_updated: 2026-12-18
---

# PlotGridView — Główny kontroler siatki PlotGrid

## Co to jest

`PlotGridView` (`src/areas/writing/PlotGridView.ts`, 1806 linii) to centralny kontroler widoku PlotGrid w obszarze Writing. Łączy stan (`PlotGridState`), dane z serwisów (`PlotGridReader`, `PlotGridWriter`), 7 modułowych zakładek widoku, prawy drawer (szczegóły komórki/kolumny/beatu) i topbar controls.

## Jak to działa

### Architektura

```
PlotGridView
├── PlotGridState          # stan UI (zakładka, drawer, selekcja, zoom, filtry, ukryte kolumny)
├── PlotGridReader         # czytanie danych (beaty, arcy, subploty, mechaniki, sekrety, sceny, postacie, decyzje)
├── PlotGridWriter         # zapis do frontmatter (komórki, sekrety, mapowania, definicje arcy)
├── DecisionWriter         # zapis decyzji
├── ArcDefinitionWriter    # zapis definicji arcy
├── 7 zakładek widoku      # renderowane przez funkcje w plotgrid/views/
│   ├── plotgrid (PlotGridMatrixView)  — główna macierz Beat × Kolumny
│   ├── beats (PlotGridBeatsView)      — lista beatów z sekcjami
│   ├── arcs (PlotGridArcsView)        — arcy z fundamentem (ghost/lie/truth/want/need)
│   ├── subplots (PlotGridSubplotsView)
│   ├── mechanics (PlotGridMechanicsView)
│   ├── secrets (PlotGridSecretsView)  — macierz / drabina sekretów
│   ├── characters (PlotGridCharactersView)
│   ├── decisions (PlotGridDecisionsView) — graf / tabela zależności
│   ├── overview (PlotGridOverview)    — walidacja, pytania, liczniki pewności
│   └── area:<id> (PlotGridCustomAreaView) — użytkownikowe obszary
├── Drawer (PlotGridDrawer) # prawy panel szczegółów (komórka/kolumna/beat/scena/sekret/postacia)
└── Komponenty modalne      # QuickEdit, FieldMapping, CreateEntity, Subcolumn, ArcDefinition, Decision, LinkSecrets, MoveUnassigned
```

### Zakładki (`PlotGridTabId` z `tabRegistry.ts`)

| ID | Widok | Opis |
|----|-------|------|
| `plotgrid` | `PlotGridMatrixView` | Główna siatka: wiersze = Beaty, kolumny = Arc/Subplot/Mechanic + podkolumny |
| `beats` | `PlotGridBeatsView` | Lista beatów z sekcjami (Purpose, Range, itp.) i inline edycją |
| `arcs` | `PlotGridArcsView` | Arcy: fundament, podkolumny, definicje, lustro, pewność |
| `subplots` | `PlotGridSubplotsView` | Subploty analogicznie do arcy |
| `mechanics` | `PlotGridMechanicsView` | Mechaniki (np. dawkowanie: Wolno/Nie wolno/Notatka) |
| `secrets` | `PlotGridSecretsView` | Tryb `matrix` (siatka) / `ladder` (drabina odsłonięć) |
| `characters` | `PlotGridCharactersView` | Postacie z atrybutami, filtr `questions/uncertain` |
| `decisions` | `PlotGridDecisionsView` | Graf zależności / tabela, filtry `open/partial/ready/blocked` |
| `overview` | `PlotGridOverview` | Walidacja siatki, liczniki pewności (PEWNE/CZĘŚCIOWO/ROBOCZE/PUSTE), pytania otwarte |
| `area:<id>` | `PlotGridCustomAreaView` | Własne obszary zdefiniowane w pliku książki |

### Stan (`PlotGridState` — `src/areas/writing/plotgrid/state/PlotGridState.ts`)

```typescript
// UI State
activeTab: PlotGridTabId = 'plotgrid';
drawerOpen: boolean = false;
drawerMode: 'cell' | 'column' = 'cell';
selection: PlotGridSelection = null; // cell | column | beat | scene | secret | character

// Widoczność
hiddenCols: Set<string>;           // ukryte kolumny (id)
hiddenSecrets: boolean = false;    // ukryj kolumnę sekretów

// Konfiguracja z pliku książki
fieldMappings: PlotGridFieldMapping[];  // mapowanie pól beatów -> komórki/sekrety
detectedBeatFields: string[];           // wykryte klucze frontmatter beatów
customAreas: PlotGridCustomArea[];      // użytkownikowe zakładki
customOwners: Map<string, Arc[]>;       // właściciele obszarów
customCols: Map<string, GridCol[]>;     // kolumny obszarów

// Filtry per zakładka
arcsViewMode: 'single' | 'mirror';
arcsDefFilter: 'all' | 'questions' | 'uncertain';
mirrorArcAId, mirrorArcBId: string | null;
charactersFilter: 'all' | 'questions' | 'uncertain';
charactersSearch: string;
secretsViewMode: 'matrix' | 'ladder';
decisionsFilter: 'all' | 'open' | 'partial' | 'ready' | 'blocked';
decisionsViewMode: 'graph' | 'table';
decisionsHideSuperseded: boolean;
decisionsSearch: string;
overviewQuestionsFilter: 'all' | 'beat' | 'arc' | 'character' | 'secret' | 'decision';

// Zoom per zakładka
tabZoomLevels: Map<PlotGridTabId, number>;  // 0.5 – 2.0
columnWidths: Map<string, number>;          // szerokości kolumn głównej siatki
tabSelections: Map<PlotGridTabId, PlotGridSelection>; // zapamiętany wybór per tab
```

### Główne metody

| Metoda | Opis |
|--------|------|
| `loadData()` | Ładuje dane przez `PlotGridReader`, waliduje (`validatePlotGrid`), buduje `GridCol[]`, ustawia `fieldMappings`, `customAreas` |
| `render()` | Renderuje shell: topbar, główną tabelę (zakładka), drawer |
| `switchTab(tabId)` | Przełącza zakładkę, zapamiętuje/przywraca selekcję, auto-selekcja pierwszej komórki |
| `selectCell/Column/Beat/Scene/Secret/Character` | Ustawia `selection`, otwiera drawer w odpowiednim trybie |
| `closeDrawer()` | Zamyka drawer |
| `getZoom() / setZoom() / zoomIn/Out/Reset` | Zoom per zakładka (0.5–2.0) |
| `getColumnWidth() / setColumnWidth()` | Persystencja szerokości kolumn |
| `handleCellClick/DoubleClick` | Singiel = selekcja, dblclick = QuickEditModal |
| `openQuickEditModal()` | Edycja komórki / sekwencji sekretów w modalu |

### Topbar Controls (`renderPlotGridTopbarControls`)

- **Tabs**: przełącznik 7+ zakładek (ikona + label)
- **View-specific controls** (delegowane do `PlotGridHeaderCallbacks`):
  - `plotgrid`: ukryj/pokaż kolumny, ukryj sekrety, field mapping, zoom, reset columns
  - `arcs`: tryb single/mirror, filtr definicji, lustro
  - `secrets`: matrix/ladder
  - `decisions`: graph/table, filtry, ukryj superseded
  - `overview`: filtr pytań
  - `characters`: filtr, search
- **Global**: refresh, nowy beat/arc/subplot/mechanic/secret/decision/character/obszar

### Drawer (`PlotGridDrawer` — `src/areas/writing/plotgrid/drawer/PlotGridDrawer.ts`)

Prawy panel kontekstowy, tryby:
- `cell` — edycja wpisów komórki, zmiana pewności (PEWNE/CZĘŚCIOWO/ROBOCZE/PUSTE), usuwanie
- `column` — zmiana nazwy, kolejności, ukrycie, usunięcie kolumny/podkolumny, definicje (Arc)
- `beat` — podgląd beatu, edycja sekcji, status
- `scene` — podgląd sceny (współdzielony z `SceneDetails`)
- `secret` — zdarzenia sekretu (zasiew/częściowo/pełne/podważenie), reveal target
- `character` — atrybuty postaci

### Komponenty modalne

| Modal | Plik | Użycie |
|-------|------|--------|
| `QuickEditModal` | `components/QuickEditModal.ts` | Szybka edycja komórki / sekwencji sekretów |
| `FieldMappingModal` | `components/FieldMappingModal.ts` | Mapowanie pól beatów -> komórki/sekrety |
| `CreateEntityModal` | `components/CreateEntityModal.ts` | Nowy beat/arc/subplot/mechanic/secret/decision/character |
| `SubcolumnModal` / `SubcolumnPickerModal` | `components/SubcolumnModal.ts` | Dodawanie/zmiana/usuwanie podkolumn |
| `ArcDefinitionModal` | `components/ArcDefinitionModal.ts` | Edycja fundamentu/definicji/lustra arcy |
| `DecisionModal` | `components/DecisionModal.ts` | Tworzenie/edycja decyzji z zależnościami |
| `LinkSecretBeatsModal` | `components/LinkSecretBeatsModal.ts` | Automatyczne proponowanie linków sekretów do beatów |
| `MoveUnassignedEntriesModal` | `components/MoveUnassignedEntriesModal.ts` | Przenoszenie wpisów z "Unassigned" do kolumn |
| `CreateAreaModal` | `components/CreateAreaModal.ts` | Tworzenie nowego obszaru (zakładki `area:<id>`) |

## Powiązania

- **Serwisy**: `PlotGridReader`, `PlotGridWriter`, `DecisionWriter`, `ArcDefinitionWriter`, `SceneReader`, `secretMatchingLogic`, `openQuestionsLogic`, `arcDefinitionLogic`, `beatSectionsLogic`
- **Modele**: `Beat`, `Arc`, `Subplot`, `Mechanic`, `Secret`, `Scene`, `Character`, `Decision`, `PlotGridMapping`, `BookConfig`
- **Widoki**: 10 funkcji renderujących w `plotgrid/views/`
- **Komponenty**: 15+ modalnych w `plotgrid/components/`
- **Stan**: `PlotGridState`
- **Walidacja**: `PlotGridValidator`
- **Event bus**: `FEATHER_FLAME_EVENT_DATA_CHANGED`, `FEATHER_FLAME_EVENT_SELECT_COLUMN`

## Znane problemy (z graphify)

- **PlotGridState = God Node** (41 edges, cohesion 0.065) — trzyma za dużo: UI state, dane, filtry, zoom, custom areas. Kandydat na podział na `PlotGridUIState`, `PlotGridDataState`, `PlotGridFilterState`.
- **PlotGridView = 1806 linii** — zbyt duża klasa, miesza orchestrację, event handling, rendering, modal management.
- **65 izolowanych węzłów** w grafie (np. `CellEntryOptions`, `NotionThOptions`, `SecretChipOptions`, `TensionTempoOptions`, `DrawerTabMode`) — możliwe brakujące krawędzie lub nieużywane typy.
- Brak `destroy()` czyszczącego event listenery (`selectColumnEventRef`, `keyHandler`, resize observers).