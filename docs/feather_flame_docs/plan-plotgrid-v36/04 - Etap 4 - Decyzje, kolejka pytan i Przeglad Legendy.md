---
file_type: Doc
obszar: docs
tags: [plan, plotgrid, decisions, legenda, validation]
last_updated: 2026-12-08
---

# Etap 4 — Decyzje, kolejka `[?]` i Przegląd z Legendy

## Cel

Naprawić obsługę tablicy `Zastępuje` i odniesień `Odblokowuje` w dziennikach decyzji, dodać brakujące statystyki pewności dla wszystkich klas plików (jak w `Legenda.md`) oraz zebrać w jednym miejscu wszystkie otwarte pytania `[?]` z całego projektu.

## Zakres zmian

### 4.1. Poprawki modelu i widoku Decyzji

* **Pliki:**
  * `src/models/Decision.ts`
  * `src/services/PlotGridReader.ts` (`parseDecision`)
  * `src/services/decisionWriter.ts`
  * `src/areas/writing/plotgrid/components/DecisionModal.ts`
  * `src/areas/writing/plotgrid/views/PlotGridDecisionsView.ts`
  * `src/areas/writing/plotgrid/components/PlotGridHeader.ts`
* **Zmiany:**
  1. Zmienić `zastępuje?: string` na **`zastepuje: string[]`** w `Decision` i `DecisionForm`. W `parseDecision()` użyć `fmStringList` (z obsługą kluczy `Zastępuje`, `zastępuje`, `zastepuje`), aby nie gubić kolejnych elementów jak w `Decyzje/42.md` (`["34", "35"]`).
  2. W `DecisionModal` i `DecisionWriter` zapisywać listę `Zastępuje` po przecinku (jako tablicę YAML przy >1 elemencie).
  3. W `PlotGridDecisionsView`:
     - dodać kolumnę **`Data`** i **`Zastępuje`** (klikalne chipy do zastąpionych decyzji),
     - oznaczać wizualnie decyzje, które zostały zastąpione przez nowszą decyzję (np. badge `Zastąpiona przez #42`),
     - w kolumnie `Odblokowuje` rozróżniać ID istniejącej decyzji (klikalny chip otwierający decyzję) od nazwy beatu/obszaru/łuku (link do odpowiedniego beatu/zakładki lub neutralny tag celu, bez fałszywego błędu `is-missing`),
     - rozbudować pasek filtrów o: `Wszystkie`, `Otwarte`, `Częściowo`, `Odblokowane (gotowe)`, `Zablokowane`, `Ukryj zastąpione` oraz pole wyszukiwania tekstowego.
  4. Dodać `{ id: 'decisions', label: 'Decyzje' }` do `TAB_DEFS` w `PlotGridHeader.ts` (spójnie z `AreaRouter.ts`).

### 4.2. Zbiorczy `Przegląd` pewności (odpowiednik arkusza `Legenda`)

* **Pliki:**
  * `src/areas/writing/plotgrid/components/ConfidenceCounters.ts`
  * `src/areas/writing/plotgrid/components/PlotGridOverview.ts`
* **Zmiana:**
  1. Zachować liczniki komórek siatki i dodać kompaktową tabelę **Przegląd projektu** (na wzór `Legenda.md`):
     - **Łuki** (`aspekty_stan`: PEWNE / CZĘŚCIOWO / ROBOCZE / PUSTE),
     - **Oś beatów** (`Status`: PEWNE / CZĘŚCIOWO / ROBOCZE / PUSTE),
     - **Obsada** (`StatusZrodla`),
     - **Odsłony / Sekrety** (`StatusZrodla`),
     - **Decyzje** (`OTWARTE`, `CZĘŚCIOWO`, `ROZSTRZYGNIĘTE`, w tym ile jest gotowych do rozstrzygnięcia bez blokad).
  2. Kliknięcie wiersza lub badge'a statusu przenosi do odpowiedniej zakładki z nałożonym filtrem.

### 4.3. Kolejka robocza `[?] Do wymyślenia` oraz dokumenty projektu

* **Pliki:**
  * `src/services/openQuestionsLogic.ts` *(nowy — czysta funkcja zbierająca `[?]`)*
  * `src/areas/writing/plotgrid/components/PlotGridOverview.ts` (lub dedykowana sekcja/filtr w sidebarze)
  * `src/models/BookConfig.ts` / `src/services/bookSetupLogic.ts` (opcjonalnie `folder_documents`)
* **Zmiany:**
  1. Zbierać w jednym modelu otwarte punkty do opracowania z:
     - `Beat.DoWymyslenia`,
     - `Character.DoWymyslenia`,
     - `Arc.uwagi` (szczególnie wpisy zawierające `[?]`),
     - `Secret` ze statusem `PUSTE` / `StatusZrodla: PUSTE`,
     - `Decision` ze statusem `OTWARTE` (z podziałem na odblokowane i zablokowane).
  2. Wyświetlać zwijaną listę **`Do wymyślenia [?]`** w `PlotGridOverview` z filtrem wg typu (`Beaty`, `Arcy`, `Obsada`, `Sekrety`, `Decyzje`) i przyciskiem `Otwórz / Edytuj` prowadzącym bezpośrednio do właściwego widoku lub pliku.
  3. Jeśli w folderze książki istnieje plik legendy/dokumentacji (np. `Dokumenty/Legenda.md`), dodać w `PlotGridOverview` przycisk **`Otwórz Legendę`** jako szybki skrót do ustaleń kanonu.

## Testy weryfikacyjne

* Rozszerzyć `tests/plotgrid-reader.test.ts` o przypadek tablicy `Zastępuje: ["34", "35"]`.
* Dodać testy czystej logiki `openQuestionsLogic.ts` (ekstrakcja `[?]`, liczenie podsumowania z `Legenda`, detekcja decyzji zastąpionych i odblokowanych).
* `npm run build` + `npm test`.
