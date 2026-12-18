---
file_type: Doc
obszar: writing
tags: [plotgrid, reader, data-loading, beats, arcs, subplots, mechanics, secrets, scenes, characters, decisions, mapping, field-detection]
last_updated: 2026-12-18
---

# PlotGridReader — Czytanie danych do PlotGrid

## Co to jest

`PlotGridReader` (`src/services/PlotGridReader.ts`, ~1400 linii) to serwis odpowiedzialny za **wczytanie wszystkich danych** potrzebnych do PlotGrid: beaty, arcy, subploty, mechaniki, sekrety, sceny, postacie, decyzje, mapowania pól, walidację. Zwraca ujednoliconą strukturę `PlotGridData` używaną przez `PlotGridState` i widoki.

## Jak to działa

### Główna metoda: `readPlotGridData(plugin, book)`

```typescript
async readPlotGridData(
  plugin: FeatherFlamePlugin,
  book: BookConfig
): Promise<PlotGridData>
```

Przebieg:
1. **Wczytuje pliki** z folderów książki (`folder_beats`, `folder_arcs`, `folder_subplots`, `folder_mechanics`, `folder_secrets`, `folder_decisions`, `folder_scenes`, `folder_characters`)
2. **Parsuje frontmatter** przez `FileFrontmatterCache` (Obsidian MetadataCache) + fallback `parseFrontmatterString`
3. **Mapuje klasy** na interfejsy: `Beat`, `Arc`, `Subplot`, `Mechanic`, `Secret`, `Scene`, `Character`, `Decision`
4. **Stosuje mapowania pól** z `book.plotgrid_field_map` (konfiguracja użytkownika)
5. **Wykrywa nieznane pola** beatów → `detectedBeatFields`
6. **Buduje `GridCol[]`** — ujednolicone kolumny (Arc/Subplot/Mechanic) z `leaves` (podkolumny)
7. **Waliduje** przez `validatePlotGrid()`
8. **Zwraca `PlotGridData`** gotowe do UI

### Czytanie poszczególnych typów

| Typ | Metoda | Klucze frontmatter (główne) |
|-----|--------|----------------------------|
| **Beat** | `readBeats()` | `title|Title|name|Name`, `Act`, `Order`, `Range`, `Purpose|Opis`, `StoryTension`, `StoryPacing`, `pov`, `stawka`, `stan`, `Status|status`, `secret_seed/partial/reveal/undermine`, `arc_<id>[_<sub>]`, `subplot_<id>[_<sub>]`, `mechanic_<id>[_<sub>]`, `*_stan` (pewność) |
| **Arc** | `readArcs()` | `id`, `nazwa|name`, `owner`, `kolor`, `column_order|order`, `podkolumny|subcolumns`, `hidden_subcolumns`, `stan`, `ghost`, `lie`, `truth`, `want`, `need`, `definicje`, `aspekty_stan`, `lustro`, `uwagi` |
| **Subplot** | `readSubplots()` | Jak Arc, bez `owner`; + `status`, `opis|description` |
| **Mechanic** | `readMechanics()` | Jak Arc, bez `stan`; domyślne podkolumny dla `dawkowanie/dosing`: `Wolno / Nie wolno / Notatka` |
| **Secret** | `readSecrets()` | `id` (z nazwy pliku), `tytul`, `prawda`, `kto_wie|known_by`, `reveal_target|revealTarget`, `twist`, `zasiew_wymagany|seed_required`, `Status|status|stan` |
| **Scene** | `readScenes()` | `Title`, `Act`, `Chapter`, `Order`, `Subplot`, `POV`, `Status|status|stan`, `beat`, `timeline_mode`, `setup_scenes`, `payoff_scenes`, `word_count`, `target_words` |
| **Character** | `readCharacters()` | `name`, `role`, `arcs`, `traits`, `facts`, `source_status` |
| **Decision** | `readDecisions()` | `Id`, `Pytanie`, `Opcje`, `ZalezyOd`, `Odblokowuje`, `Status`, `Rozstrzygniecie`, `Data`, `Zastępuje` |

### Mapowanie pól (`plotgrid_field_map`)

Użytkownik definiuje w pliku książki (edytor „Mapowanie pól...”):

```yaml
plotgrid_field_map: >
  [
    {"pole":"WplywLukMerharina","typ":"cell","cel":"arc_merharin_rana"},
    {"pole":"Wskazowka","typ":"secret","cel":"S1","zdarzenie":"pelne"}
  ]
```

Reader:
- `typ: cell` → wartość trafia do `cellValue(beat, colId, sub, colType)` (czytana z dynamicznego klucza)
- `typ: secret` → wartość (link/id) staje się zdarzeniem sekretu `cel` o rodzaju `zdarzenie` (`seed`/`partial`/`reveal`/`undermine`)
- `typ: ignore` → pole pomijane

### Funkcje pomocnicze (eksportowane)

| Funkcja | Opis |
|---------|------|
| `cellValue(beat, colId, sub, colType)` | Czyta wartość komórki (z mapowaniem lub standardowym kluczem `arc_<id>_<sub>`) |
| `columnSubcolumns(owner)` | Zwraca tablicę podkolumn dla Arc/Subplot/Mechanic (z `podkolumny` lub nagłówków `###`) |
| `visibleColumnSubcolumns(owner)` | Podkolumny minus `hidden_subcolumns` |
| `subcolumnLabelFor(owner, slug)` | Wyświetlana nazwa podkolumny (z `leafLabels` lub slug) |
| `defaultSubcolumnSlugFor(owner)` | Domyślny slug (pierwsza podkolumna lub `null`) |
| `hasUnassignedSectionEntries(beat, mappings)` | Czy beat ma wpisy w sekcji "Unassigned" (niezmapowane) |
| `getEntryStatuses(beat, colId, sub, colType)` | Zwraca listę `{ value, status }` dla wpisów komórki |

### Aliasy kluczy (kompatybilność wsteczna)

Reader akceptuje polskie i angielskie nazwy:
- `secret_seed` ≡ `sekret_zasiew`
- `secret_partial` ≡ `sekret_czesciowo`
- `secret_reveal` ≡ `sekret_pelne`
- `secret_undermine` ≡ `sekret_podwazenie`
- `kom_<id>` (historyczny) → czytany jako `arc_<id>` / `mechanic_<id>`
- `stan` ≡ `Status` (dla Beat/Arc/Subplot/Secret)
- `column_order` ≡ `columnOrder` ≡ `ColumnOrder` ≡ `kolumna` ≡ `order` ≡ `Order`

## Powiązania

- Używa: `FileFrontmatterCache` (Obsidian), `parseFrontmatterString` (fallback), `BookConfig` (foldery ról), `PlotGridFieldMapping`, `validatePlotGrid`
- Zwraca: `PlotGridData` → `PlotGridState.data`
- Wywoływany z: `PlotGridView.loadData()`

## Znane problemy

- **Duże funkcje** — `readPlotGridData` robi wszystko; trudne do testowania jednostkowego.
- **Brak cache'u** — przy każdym `loadData()` pełne przeczytanie vaultu (MetadataCache jest szybki, ale parsowanie frontmatter w pętli kosztownych plików beatów może trwać).
- `detectedBeatFields` — wykrywanie "nowych" pól beatów działa tylko przy pierwszym ładowaniu; nie aktualizuje się dynamicznie przy edycji beatów.
- Parsowanie `plotgrid_field_map` (JSON w stringu YAML) — kruche, błędy YAML parsera przy ampersandach (znane issue).