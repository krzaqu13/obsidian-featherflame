---
file_type: Doc
obszar: writing
tags: [editor, codemirror, beat-markers, sections, decorations, widgets, inline-editing]
last_updated: 2026-12-18
---

# beatSectionEditorExtension — CodeMirror 6 extension do sekcji beatów

## Co to jest

`beatSectionEditorExtension.ts` (`src/areas/writing/beatSectionEditorExtension.ts`) to rozszerzenie CodeMirror 6 dodające **interaktywne markery sekcji** w edytorze beatów (ManuscriptView, PlotGrid Beats View). Pozwala na: rozpoznawanie linii `## Purpose`, `## Range` itp., inline edycję wartości, widgety pewności, placeholdery pustych sekcji.

## Jak to działa

### Rozpoznawanie sekcji (`collectMarkerLines`)

Skanuje dokument CodeMirror linia po linii, szukając wzorca:
```
## Nazwa Sekcji
Treść sekcji...
```

Zwraca `MarkerLineInfo[]`:
```typescript
interface MarkerLineInfo {
  from: number;           // początek linii markera (## ...)
  to: number;             // koniec linii markera
  sectionName: string;    // np. "Purpose", "Range", "StoryTension"
  contentStart: number;   // początek treści (następna linia)
  contentEnd: number;     // koniec treści (przed następnym markerem lub EOF)
  isEmpty: boolean;       // czy treść pusta
}
```

Obsługiwane sekcje (z `entitySpecs.ts`): `Purpose`, `Range`, `StoryTension`, `StoryPacing`, `POV`, `Stawka`, `Status`, `Act`, `Order`, `BeatNr`, `FazaLokacja`, `EtapTestuKlamstwa`, `Izolacja`, `WplywLukMerharina`, `WplywLukVaelthara`, `WielkiMistrzGrupa`, `OdsłonaOrganizacji`, `DoWymyslenia` + dynamiczne z mapowań pól.

### Dekoracje (`buildBeatSectionDecorations`)

Tworzy `Decoration.set` z:
1. **Marker widget** — ikona sekcji (📝) + nazwa, klikalna → otwiera `FillBeatSectionsModal`
2. **Content decoration** — stylowanie treści sekcji (klasa `.ff-beat-section-content`)
3. **Empty placeholder widget** — `EmptySectionPlaceholderWidget` ("Kliknij, by dodać...") dla pustych sekcji
4. **Confidence widget** — `ConfidenceIconWidget` (🟢/🔵/🟡/⚪) przy sekcjach mapowanych na komórki siatki (PEWNE/CZĘŚCIOWO/ROBOCZE/PUSTE)

### Widgety

| Widget | Plik | Opis |
|--------|------|------|
| `EmptySectionPlaceholderWidget` | `beatSectionEditorExtension.ts` | Placeholder pustej sekcji, klik → `FillBeatSectionsModal` |
| `ConfidenceIconWidget` | `beatSectionEditorExtension.ts` | Ikona pewności (kolor + tooltip), klik → cykliczna zmiana poziomu |
| `MarkerLineWidget` | (wewnętrzny) | Nagłówek sekcji z ikoną, hover → tooltip z opisem |

### Integracja z ManuscriptView

`ManuscriptView` nie używa tego extensiona bezpośrednio (ma własne edytory scen). Extension używany w:
- `PlotGridBeatsView` (zakładka `beats` w PlotGrid) — edytory beatów w siatce
- Planowane: dedykowany edytor beatu (modal / panel)

### Filtry mutacji (`allowBeatMarkerMutation`)

Zapobiega przypadkowej edycji linii markera (`## Purpose`) przez użytkownika w trybie edycji — marker jest "atomic" (niepodzielny), użytkownik edytuje tylko treść pod nim.

### Formatowanie fallback (`formatFallbackLabel`)

Dla sekcji bez zdefiniowanego widgetu — generuje label z nazwy sekcji (camelCase → spaced).

## Powiązania

- Używa: `@codemirror/view` (`Decoration`, `WidgetType`, `EditorView`), `@codemirror/state` (`StateEffect`, `RangeSetBuilder`), `syntaxTree` (`@codemirror/language`)
- Eksportuje: `createBeatSectionEditorExtension()`, `collectMarkerLines()`, `buildBeatSectionDecorations()`, `allowBeatMarkerMutation()`, `formatFallbackLabel()`, `MarkerLineInfo`, `ConfidenceIconWidget`, `EmptySectionPlaceholderWidget`
- Wywoływany z: `PlotGridBeatsView` (tworzenie `EditorView` z extensionem)
- Łączy się z: `FillBeatSectionsModal` (modal edycji sekcji), `PlotGridWriter` (zapis po edycji)

## Znane problemy

- **Tight coupling z PlotGrid** — extension zna nazwy sekcji specyficzne dla beatów (hardcoded lista + dynamiczne z mapowań). Trudne do reużycia dla innych typów encji.
- `ConfidenceIconWidget` / `EmptySectionPlaceholderWidget` zdefiniowane w tym samym pliku — powinny być w `src/ui/widgets/`.
- Brak TypeScript interfaces dla widget options (używa `any` / inline).
- `collectMarkerLines` nie obsługuje zagnieżdżonych sekcji (markdown headings `###` w treści).
- Placeholder widget nie reaguje na klawisz `Enter` (tylko klik myszką).
- Brak testów jednostkowych dla logiki parsowania markerów.