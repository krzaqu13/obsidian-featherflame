---
file_type: Doc
obszar: docs
tags: [plan, plotgrid, v3.6]
last_updated: 2026-12-08
---

# Plan rozbudowy PlotGrid — pełne wykorzystanie danych z plików (v3.6)

Plan powstał na podstawie porównania paczki `PlotGrid_v3.6_ksiazka.zip` z aktualnym kodem w `src/`. Dokumentuje braki między zawartością plików markdown książki a tym, co wtyczka obecnie czyta, waliduje, wyświetla i edytuje.

## Mapa plików planu

1. [01 - Etap 1 - Arcy, definicje podkolumn i Lustro](01%20-%20Etap%201%20-%20Arcy,%20definicje%20podkolumn%20i%20Lustro.md) — własne definicje wprost z widoku `Arcs`, naprawa `uwagi:` i `rename/removeSubcolumn`, mapowanie pól fundamentów, widok porównawczy `Lustro`.
2. [02 - Etap 2 - Beaty, mapowanie atrybutów i polskie statusy](02%20-%20Etap%202%20-%20Beaty,%20mapowanie%20atrybut%C3%B3w%20i%20polskie%20statusy.md) — mapowanie na atrybuty beatu (`FazaLokacja`, `PewneWydarzenia`, `DoWymyslenia`, `Izolacja`), brak cięcia wieloakapitowego po `\n`, podpowiedzi mapowań, stylowanie statusów `PEWNE`/`CZĘŚCIOWO`/`ROBOCZE`.
3. [03 - Etap 3 - Sekrety (Odsłony) i Postacie (Obsada)](03%20-%20Etap%203%20-%20Sekrety%20(Ods%C5%82ony)%20i%20Postacie%20(Obsada).md) — brakujące pola sekretów (`Etap`, `PytanieCzytelnika`, `Jak`, `Beat`, `WymiarIUwagi`, `StatusZrodla`), edycja zdarzeń `S/P/R/U` w macierzy oraz nowa obsługa `Class: Character` (`Obsada`).
4. [04 - Etap 4 - Decyzje, kolejka pytań i Przegląd Legendy](04%20-%20Etap%204%20-%20Decyzje,%20kolejka%20pytan%20i%20Przeglad%20Legendy.md) — poprawa `Zastępuje` jako listy i `Odblokowuje`, rozbudowa przeglądu pewności na wszystkie klasy oraz agregator pytań otwartych `[?]`.

## Zbiorcza macierz luk (pliki v3.6 vs obecna wtyczka)

| Obszar / Klasa | Dane w plikach `v3.6` | Obecny stan w kodzie | Priorytet |
|---|---|---|---|
| `Arc` — definicje | `definicje:`, `aspekty_stan:`, `uwagi:`, `lustro:` | Brak dodawania nowej definicji/podkolumny w `Arcs`; `uwagi` bez wpisu w `definicje:` są ukryte; `rename/removeSubcolumn` nie aktualizuje map | Etap 1 |
| `Arc` — fundamenty i Lustro | `ghost/lie/truth/want/need` vs podkolumny `Rana/Kłamstwo/Prawda/...`, równoległe `lustro:` | V13 zgłasza fałszywy brak definicji; brak widoku porównawczego 2 łuków; `owner` nie linkuje do postaci | Etap 1 |
| `Beat` — pola domenowe | `BeatNr`, `FazaLokacja`, `EtapTestuKlamstwa`, `Izolacja`, `WplywLuk*`, `WielkiMistrzGrupa`, `OdsłonaOrganizacji`, `PewneWydarzenia`, `DoWymyslenia` | Wszystkie 10 pól ignorowane bez ręcznego `plotgrid_field_map`; brak mapowania na atrybuty wiersza; `toEntryValues` tnie akapity po `\n` | Etap 2 |
| `Beat` — statusy | `Status: CZĘŚCIOWO / ROBOCZE / PEWNE` | Brak stylów CSS dla polskich statusów w `PlotGridBeatsView` | Etap 2 |
| `Secret` (`Odsłony`) | `Etap`, `PytanieCzytelnika`, `Jak`, `Beat`, `WymiarIUwagi`, `StatusZrodla` | Wszystkie 6 pól ignorowane; brak tytułu w `S1–S3, S8–S9`; macierz nie widzi powiązań z `Beat` ani `OdsłonaOrganizacji` | Etap 3 |
| `Character` (`Obsada`) | 18 plików z `name`, `RolaWLuku*`, `PewneFakty`, `StatusZrodla`, `DoWymyslenia` | Klasa nieczytana przez `PlotGridReader`; brak roli `characters` w `BookConfig.ts` | Etap 3 |
| `Decision` | `Zastępuje: ["34", "35"]`, `Data`, `Odblokowuje` (obszary/beaty) | `fmString` ucina tablicę `Zastępuje` do 1. elementu; `Odblokowuje` daje fałszywe `is-missing`; brak w `TAB_DEFS` w `PlotGridHeader` | Etap 4 |
| `Legenda` i `[?]` | Statystyki per arkusz + lista luk `[?]` | `ConfidenceCounters` liczy tylko komórki; brak kolejki `[?]` i podglądu `Dokumenty/Legenda.md` | Etap 4 |

## Zasady architektoniczne (zgodne z `AGENTS.md` i wytycznymi)

- **Źródłem prawdy są pliki markdown** w vaulcie — zmiany UI zapisujemy przez `app.fileManager.processFrontMatter` / `app.vault.process`, bez Node `fs` i bez `innerHTML`.
- **Podział warstw:**
  - `src/models/` — rozszerzenia interfejsów (`Arc`, `Beat`, `Secret`, `Decision`, `Character`, `PlotGridMapping`, `BookConfig`).
  - `src/services/` — logika czysta (testowalna w `node --test --import tsx`) oraz readery/writery Obsidianowe (`PlotGridReader`, `plotGridWriter`, `arcDefinitionWriter`, `decisionWriter`, `bookSetupLogic`).
  - `src/areas/writing/plotgrid/` — komponenty, widoki, walidator i drawer.
- **Każde nowe pole w pliku książki** musi zostać dopisane do `BOOK_CONFIG_KEYS` w `src/services/bookSetupLogic.ts`, aby kreator książki nie usuwał go przy zapisie.
- **Po każdej zmianie TS/CSS** przebudować `main.js` (`npm run build`) i uruchomić testy (`npm test`).
