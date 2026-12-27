---
file_type: Doc
obszar: writing
tags: [plotgrid, validation, secrets, beats, arcs, subplots, mechanics, decisions, scenes, mapping, issues]
last_updated: 2026-12-18
---

# PlotGridValidator — Walidacja integralności siatki

## Co to jest

`PlotGridValidator` (`src/areas/writing/PlotGridValidator.ts`, 469 linii) to czysta funkcja `validatePlotGrid(...)` sprawdzająca spójność danych PlotGrid. Zwraca `ValidationResult` z listą `issues` (warn/info) i reguł `ok`. Wynik trafia do `PlotGridState.data.validation` i jest wyświetlany w zakładce **Overview** (`PlotGridOverview`).

## Jak to działa

### Sygnatura

```typescript
function validatePlotGrid(
  beats: Beat[],
  arcs: Arc[],
  subplots: Subplot[],
  mechanics: Mechanic[],
  secrets: Secret[],
  scenes: Scene[],
  mappings: PlotGridFieldMapping[] = [],
  characters: Character[] = [],
  decisions: Decision[] = []
): ValidationResult
```

### Sprawdzane reguły (kategorie)

#### 1. Sekrety (Secret integrity)
| Kod | Warunek | Severity |
|-----|---------|----------|
| `secret-missing-file` | Sekret wskazany w beacie (`secret_seed/partial/reveal/undermine`) nie ma pliku `Class: Secret` | `warn` |
| `secret-reveal-target-missing` | `reveal_target` sekretu nie wskazuje na istniejący beat | `warn` |
| `secret-reveal-without-seed` | Sekret ma `reveal` (pełną odsłonę) w beacie, ale nie ma wcześniejszego `seed` (zasiewu) w wcześniejszych beatach | `warn` |
| `secret-multiple-reveals` | Wiele pełnych odsłon (`reveal`) tego samego sekretu w jednym beacie | `warn` |

#### 2. Kolumny i podkolumny (Column/Subcolumn integrity)
| Kod | Warunek | Severity |
|-----|---------|----------|
| `empty-column` | Kolumna (Arc/Subplot/Mechanic) nie ma żadnych wpisów w żadnym beacie | `info` |
| `unknown-cell-key` | W beacie klucz komórki (`arc_<id>_<sub>` itd.) nie pasuje do żadnej zdefiniowanej kolumny/podkolumny | `warn` |
| `orphan-mapping` | Mapowanie w `plotgrid_field_map` wskazuje na nieistniejącą kolumnę/podkolumnę | `warn` |

#### 3. Mapowanie pól (Field mapping)
| Kod | Warunek | Severity |
|-----|---------|----------|
| `mapping-invalid-target` | `cel` w mapowaniu nie rozpoznawalny (niepasujący format `arc_<id>_<sub>` itd.) | `warn` |
| `mapping-duplicate-source` | To samo pole beatów (`pole`) zmapowane na wiele celów | `info` |

#### 4. Sceny (Scene integrity)
| Kod | Warunek | Severity |
|-----|---------|----------|
| `scene-subplot-mismatch` | `Subplot` w scenie nie pasuje do `nazwa` żadnego Arc/Subplot | `warn` |
| `scene-beat-missing` | `beat` w scenie nie wskazuje na istniejący beat | `info` |

#### 5. Beaty (Beat integrity)
| Kod | Warunek | Severity |
|-----|---------|----------|
| `beat-missing-tension` | Beat nie ma `StoryTension` (ani `StoryTension`, ani zamapowane pole) | `warn` |
| `beat-duplicate-order` | Dwa beaty z tym samym `Order` w tym samym `Act` | `warn` |

#### 6. Postacie (Character integrity)
| Kod | Warunek | Severity |
|-----|---------|----------|
| `character-arc-missing` | Postacia ma `arcs` z id, które nie istnieje w Arcach | `info` |

#### 7. Decyzje (Decision integrity)
| Kod | Warunek | Severity |
|-----|---------|----------|
| `decision-cycle` | Cykl zależności w `ZalezyOd` (wykryte przez `findDecisionDependencyCycles`) | `warn` |
| `decision-blocked` | Decyzja ma zależność, która nie jest `ROZSTRZYGNIĘTE` | `info` |

### Struktura wyniku

```typescript
interface ValidationIssue {
  severity: 'warn' | 'info';
  title: string;      // np. "Secret missing file"
  detail: string;     // np. "Secret S3 referenced in beat 12.01 but no Class: Secret file found"
  source: string;     // ścieżka pliku lub wzorzec (do wyświetlenia)
}

interface ValidationResult {
  issues: ValidationIssue[];
  ok: Array<{ title: string; detail: string }>; // np. "Secrets: 5/5 files present"
}
```

### Użycie w UI

- `PlotGridView.loadData()` → `validatePlotGrid(...)` → `state.data.validation`
- `PlotGridOverview` (`plotgrid/views/PlotGridOverview.ts`) renderuje:
  - Liczniki: `issues.length` (warn/info), `ok.length`
  - Filtr `overviewQuestionsFilter`: `all` | `beat` | `arc` | `character` | `secret` | `decision`
  - Każdy issue = klikalna karta (otwiera plik źródłowy)
  - Liczniki pewności: `computeConfidenceCounts()` → PEWNE / CZĘŚCIOWO / ROBOCZE / PUSTE

### Reguła `Class: Test`

Pliki z `Class: Test` są **ignorowane** przez `PlotGridReader` (pomijane przy czytaniu). Walidator **nie raportuje** ich brak jako błąd — to celowe (służą do eksperymentów).

## Powiązania

- Używa: `PlotGridReader` helpers (`cellValue`, `columnSubcolumns`, `buildSectionId`), `arcDefinitionLogic` (`resolveArcFoundationValue`), `secretMatchingLogic` (`resolveSecretReferencedBeatPaths`), `openQuestionsLogic` (`findDecisionById`, `findDecisionDependencyCycles`), `beatSectionsLogic`
- Modele: `Beat`, `Arc`, `Subplot`, `Mechanic`, `Secret`, `Scene`, `Character`, `Decision`, `PlotGridFieldMapping`, `ValidationIssue`, `ValidationResult`
- Wywoływany z: `PlotGridView.loadData()`
- Wyświetlany w: `PlotGridOverview`, `ValidationBadge` (komponent w nagłówku kolumny)

## Znane problemy

- **Brak kategoryzacji per typ encji** — wszystkie issues w jednej liście; trudne filtrowanie w UI.
- `ok` lista jest statyczna (tytuły w kodzie) — nie odzwierciedla dynamicznie stan.
- Walidacja uruchamiana tylko przy `loadData()` (ręczne refresh) — nie na żywo przy edycji.
- Brak unikalnych kodów błędów (`code: string`) — trudne do testów automatycznych / i18n.
- `Class: Test` ignorowane w Readerze, ale walidator nie ma świadomości — może raportować fałszywe alarmy jeśli Test pliki mają referencje.