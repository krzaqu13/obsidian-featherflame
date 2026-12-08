---
file_type: Doc
obszar: docs
tags: [plan, plotgrid, beats, mapping]
last_updated: 2026-12-08
---

# Etap 2 — Beaty, mapowanie atrybutów i polskie statusy

## Cel

Sprawić, aby wszystkie 10 niestandardowych pól z plików `Beaty/*.md` (`BeatNr`, `FazaLokacja`, `EtapTestuKlamstwa`, `Izolacja`, `WplywLukMerharina`, `WplywLukVaelthara`, `WielkiMistrzGrupa`, `OdsłonaOrganizacji`, `PewneWydarzenia`, `DoWymyslenia`) było widoczne, edytowalne i sensownie sformatowane w PlotGridzie bez ręcznego dłubania w JSON-ie.

## Zakres zmian

### 2.1. Nowy typ mapowania: atrybut wiersza beatu (`typ: 'attribute'`) i tryb blokowy tekstu

* **Pliki:**
  * `src/models/Beat.ts`
  * `src/models/PlotGridMapping.ts`
  * `src/services/plotGridMappingLogic.ts`
  * `src/services/PlotGridReader.ts`
* **Zmiany:**
  1. Dodać do `Beat` pole `customAttributes: Record<string, string>` (lub `mappedAttributes: Record<string, { label: string; value: string; kind?: 'text' | 'block' | 'metric' | 'tasks' }>`).
  2. Rozszerzyć `PlotGridMappingType` o `'attribute'`, a `PlotGridFieldMapping` o opcjonalne:
     - `trybTekstu?: 'lines' | 'block'` (domyślnie `'block'` dla atrybutów i opcjonalnie `'block'` dla długich opisów komórek jak `PewneWydarzenia`, aby nie dzielić jednego opisu akapitowego po `\n` na 5 osobnych wpisów),
     - `pokazWTabeli?: boolean` (czy kolumna ma być widoczna w tabeli `Beats`),
     - `zakresMetryki?: string` (np. `4-0` dla `Izolacja`).
  3. Zachować pełną kompatybilność wsteczną dla dotychczasowego `plotgrid_field_map` (`cell` / `secret` / `ignore`).

### 2.2. Ulepszenie `FieldMappingModal` i wykrywanie niezmapowanych pól

* **Pliki:**
  * `src/areas/writing/plotgrid/components/FieldMappingModal.ts`
  * `src/areas/writing/plotgrid/components/PlotGridOverview.ts`
  * `src/areas/writing/PlotGridView.ts`
* **Zmiany:**
  1. W `PlotGridOverview` (prawy sidebar) oraz jako dyskretny baner w `Beats`/`PlotGrid` wyświetlić informację, gdy `state.detectedBeatFields.length > 0` (np. *„Wykryto 10 niezmapowanych pól w beatach (FazaLokacja, PewneWydarzenia…) — Mapuj pola”*).
  2. W `FieldMappingModal` dodać przycisk **`Zaproponuj mapowania`** wykorzystujący heurystykę:
     - `WplywLuk<Nazwa>` → `cell` na `arc_<id>` (dopasowanie po id/nazwie arcu w książce),
     - `EtapTestuKlamstwa`, `Izolacja`, `WielkiMistrzGrupa`, `OdsłonaOrganizacji` → `cell` (istniejąca lub nowa kolumna `mechanic_*` / `subplot_*`),
     - `FazaLokacja`, `PewneWydarzenia`, `DoWymyslenia`, `BeatNr` → `attribute` (widoczne w `Beats` i w inspektorze beatu).
  3. Umożliwić wybór trybu tekstu (`Rozbij linie na wpisy` vs `Jeden blok tekstu`) bezpośrednio w wierszu mapowania.

### 2.3. Rozszerzenie widoku `Beats` i inspektora beatu (`PlotGridDrawer`)

* **Pliki:**
  * `src/areas/writing/plotgrid/views/PlotGridBeatsView.ts`
  * `src/areas/writing/plotgrid/drawer/PlotGridDrawer.ts`
  * `src/styles.css`
* **Zmiany:**
  1. W `PlotGridBeatsView` ukryć puste kolumny opcjonalne (np. `RANGE`, `NAPIĘCIE, TEMPO`, jeśli żaden beat nie ma tych danych) albo zastąpić/uzupełnić je kolumnami z mapowanych atrybutów (`FazaLokacja`, `Izolacja`, `PewneWydarzenia`, `DoWymyslenia`).
  2. Dodać wsparcie dla podglądu pełnego tekstu `PewneWydarzenia` i listy zadań `[?]` z `DoWymyslenia` po rozwinięciu wiersza beatu.
  3. W `PlotGridDrawer` (`renderBeatContent`) w sekcji `ATRYBUTY` wyświetlać i umożliwiać edycję inline nie tylko 7 stałych pól (`Act`, `Range`, `StoryTension`…), ale również pól zmapowanych jako `attribute` oraz niewyświetlonych wykrytych pól pliku beatu.
  4. Dodać renderowanie wskaźnika dla metryk niestandardowych (np. `Izolacja`: obsługa wartości typu `4`, `2 → 3`, `0: prosi o pomoc` z wyłuskaniem liczby do paska postępu).

### 2.4. Polskie statusy beatu i spójność z CSS

* **Pliki:**
  * `src/services/PlotGridReader.ts`
  * `src/areas/writing/plotgrid/views/PlotGridBeatsView.ts`
  * `src/styles.css`
* **Zmiana:**
  1. Zmapować `Status: PEWNE / CZĘŚCIOWO / ROBOCZE / PUSTE` przez `parseEntryConfidence` na spójne klasy wizualne (`.is-pewne`, `.is-czesciowo`, `.is-robocze`, `.is-puste`) lub ujednolić stylowanie `.ff-pg-status-pill` w `styles.css`, aby polskie etykiety statusów miały te same kolory co w arkuszu `Legenda`.

## Testy weryfikacyjne

* Rozszerzyć `tests/plotgrid-mapping.test.ts` o parsowanie i obsługę `typ: 'attribute'`, `trybTekstu: 'block'` oraz heurystykę auto-propozycji mapowań.
* Przetestować zachowanie przy plikach beatów z `PlotGrid_v3.6` (brak `StoryTension` i `Range`, obecne `PewneWydarzenia` wieloliniowe).
* `npm run build` + `npm test`.
