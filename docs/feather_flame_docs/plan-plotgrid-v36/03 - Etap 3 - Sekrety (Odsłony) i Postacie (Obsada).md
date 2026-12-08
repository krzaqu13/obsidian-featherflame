---
file_type: Doc
obszar: docs
tags: [plan, plotgrid, secrets, characters, obsada]
last_updated: 2026-12-08
---

# Etap 3 — Sekrety (Odsłony organizacji) i Postacie (Obsada)

## Cel

Wykorzystać pełny model sekretów/odsłon (`Etap`, `PytanieCzytelnika`, `Jak`, `Beat`, `WymiarIUwagi`, `StatusZrodla`) z możliwością edycji w macierzy oraz dodać pierwszoklasową obsługę `Class: Character` (`Obsada` / `Postacie/`), której obecnie w PlotGridzie brakuje całkowicie.

## Zakres zmian

### 3.1. Rozszerzenie modelu i macierzy Sekretów / Odsłon

* **Pliki:**
  * `src/models/Secret.ts`
  * `src/services/PlotGridReader.ts` (`parseSecret`)
  * `src/areas/writing/plotgrid/views/PlotGridSecretsView.ts`
  * `src/areas/writing/plotgrid/drawer/PlotGridDrawer.ts` (`renderSecretContent`)
  * `src/areas/writing/PlotGridValidator.ts`
  * `src/areas/writing/plotgrid/entitySpecs.ts`
* **Zmiany:**
  1. Rozszerzyć `Secret` o opcjonalne pola:
     - `etap?: string` (`Etap`),
     - `pytanieCzytelnika?: string` (`PytanieCzytelnika`),
     - `jak?: string` (`Jak`),
     - `beatRef?: string` (`Beat`),
     - `wymiarIUwagi?: string` (`WymiarIUwagi`),
     - `statusZrodla?: EntryConfidence` (`StatusZrodla`).
  2. W `parseSecret()` ustawić fallback tytułu: `tytul ?? PytanieCzytelnika ?? (Etap ? "Etap " + Etap : file.basename)`.
  3. W `PlotGridSecretsView` pokazywać w kolumnie opisowej sekretu także `Etap`, `WymiarIUwagi` oraz badge `StatusZrodla`.
  4. **Dwukierunkowe powiązanie z beatami:**
     - Gdy w beacie brak `secret_seed`/`secret_reveal`, ale `Secret.revealTarget` wskazuje beat (jak w `S5`, `S6`), albo `Secret.beatRef` wymienia nazwy beatów (`Hook, Calling, 8.01–12.01` w `S7`), oznaczać powiązane komórki macierzy subtelnym wskaźnikiem (np. odnośnikiem z `Beat:` / `reveal_target`) lub umożliwić jednym kliknięciem konwersję takiego powiązania na jawny chip `S/P/R/U` w pliku beatu.
  5. **Edycja zdarzeń `S/P/R/U` w macierzy:** Kliknięcie komórki `(Sekret, Beat)` w `PlotGridSecretsView` powinno otwierać menu wyboru/przełączania (`Zasiew`, `Częściowo`, `Pełna`, `Podważenie`, `Usuń`) zapisujące `secret_seed`/`secret_partial`/`secret_reveal`/`secret_undermine` w pliku beatu.
  6. W `renderSecretContent` (prawy drawer) dodać edytowalne pola `Etap`, `PytanieCzytelnika`, `Jak`, `Beat`, `WymiarIUwagi`, `StatusZrodla`.

### 3.2. Nowa rola `characters` i zakładka `Obsada` w PlotGridzie

* **Pliki:**
  * `src/models/Character.ts` *(nowy)*
  * `src/models/BookConfig.ts` (`BookRole`, `ROLE_DEFS`)
  * `src/services/bookSetupLogic.ts` (`BOOK_CONFIG_KEYS`, `KEY_ALIASES`)
  * `src/services/PlotGridReader.ts` (`readCharacters`)
  * `src/areas/AreaRouter.ts`
  * `src/areas/writing/plotgrid/state/PlotGridState.ts`
  * `src/areas/writing/plotgrid/components/PlotGridHeader.ts`
  * `src/areas/writing/plotgrid/views/PlotGridCharactersView.ts` *(nowy)*
  * `src/areas/writing/plotgrid/drawer/PlotGridDrawer.ts`
  * `src/areas/writing/PlotGridView.ts`
  * `src/areas/writing/plotgrid/entitySpecs.ts`
* **Zmiany:**
  1. Dodać `characters` do `BookRole` oraz `folder_characters` do `BOOK_CONFIG_KEYS` i kreatora książki (`BookSetupView`), z podpowiedzią folderów `['Postacie', 'Postaci', 'Characters', 'Obsada']`.
  2. Utworzyć model `Character`:
     - `filePath`, `id`, `name`,
     - `pewneFakty?: string` (`PewneFakty`),
     - `doWymyslenia?: string` (`DoWymyslenia`),
     - `statusZrodla?: EntryConfidence` (`StatusZrodla`),
     - `roleWLukach: Record<string, string>` (dynamiczny odczyt wszystkich kluczy `RolaWLuku*`, np. `RolaWLukuMerharina`, `RolaWLukuVaelthara` + dopasowanie do istniejących łuków).
  3. Dodać metodę `PlotGridReader.readCharacters()` oraz zakładkę **`Obsada`** (`characters`) w PlotGridzie (widok tabeli jak w arkuszu `Obsada`: `Postać | Rola w łuku [Arc 1] | Rola w łuku [Arc 2] | Pewne fakty | Status | Do wymyślenia [?]`).
  4. Dodać w `PlotGridDrawer` inspektor postaci z edycją pól w miejscu oraz listą powiązanych łuków (`Arc.owner`), beatów (`Beat.pov`) i scen (`Scene.characters`).
  5. W `PlotGridValidator` dodać opcjonalną regułę informacyjną sprawdzającą, czy `Arc.owner` odpowiada istniejącemu plikowi w `Postacie/`.

## Testy weryfikacyjne

* Rozszerzyć `tests/book-setup.test.ts` o zachowanie `folder_characters` przy odczycie i zapisie `Class: Book`.
* Dodać testy w `tests/plotgrid-reader.test.ts` dla nowych pól `Secret` oraz parsowania `Class: Character` z dynamicznymi kluczami `RolaWLuku*`.
* `npm run build` + `npm test`.
