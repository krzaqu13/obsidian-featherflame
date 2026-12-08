---
file_type: Doc
obszar: docs
tags: [plan, plotgrid, arcs, definicje, lustro]
last_updated: 2026-12-08
---

# Etap 1 — Arcy, własne definicje podkolumn i widok Lustra

## Cel

Umożliwić pełne tworzenie, edycję, zmianę nazw i usuwanie własnych definicji kolumn/podkolumn arcu bez wychodzenia z zakładki `Arcs`, naprawić gubienie pól `uwagi:` i `aspekty_stan:` oraz wykorzystać mapę `lustro:` do porównywania łuków.

## Zakres zmian

### 1.1. Dodawanie i edycja własnych definicji bezpośrednio w `Arcs`

* **Pliki:**
  * `src/areas/writing/plotgrid/views/PlotGridArcsView.ts`
  * `src/areas/writing/plotgrid/components/ArcDefinitionModal.ts`
  * `src/services/arcDefinitionWriter.ts`
  * `src/areas/writing/PlotGridView.ts`
* **Zmiany:**
  1. W nagłówku sekcji `DEFINICJE PODKOLUMN` w `PlotGridArcsView` dodać przycisk **`+ Dodaj definicję`** (obok lub zamiast podpowiedzi odsyłającej do menu `Widok`).
  2. Rozszerzyć `ArcDefinitionModal` o tryb tworzenia (edytowalne pole `Nazwa definicji / podkolumny` + opcjonalny checkbox **„Dodaj także jako podkolumnę w siatce”**, domyślnie zaznaczony).
  3. W `ArcDefinitionWriter.setDefinition()` dodać opcjonalne dopisanie nazwy do `podkolumny:` we frontmatterze arcu (jeśli użytkownik tworzy definicję wraz z podkolumną), z zachowaniem istniejącego wyboru miejsca zapisu (`## Definicje` vs mapa `definicje:`).
  4. Wyświetlać w sekcji `DEFINICJE PODKOLUMN` także **definicje niestandardowe**, które istnieją w `arc.definitions` / `uwagi` / `lustro`, nawet jeśli nie są aktualnie w `podkolumny` (np. tymczasowo ukryte lub czysto opisowe definicje arcu), z oznaczeniem czy są podkolumną siatki.

### 1.2. Naprawa odczytu `uwagi:` i `aspekty_stan:` bez wpisu w `definicje:`

* **Pliki:**
  * `src/services/PlotGridReader.ts` (`parseArc`, linie ~613–625)
  * `src/areas/writing/plotgrid/views/PlotGridArcsView.ts` (linie ~109–120)
* **Problem:** `definitionMeta` budowane jest tylko dla `Object.keys(defs)`, a `PlotGridArcsView` czyta uwagi wyłącznie z `meta?.uwagi`.
* **Zmiana:**
  1. W `PlotGridReader.parseArc()` iterować po unii kluczy z `defs`, `aspektyStan`, `uwagi`, `lustro` i `podkolumny`.
  2. W `PlotGridArcsView.ts` stosować fallback `meta?.uwagi ?? activeArc.uwagi?.[sub]`.

### 1.3. Spójność przy zmianie nazwy i usuwaniu podkolumny

* **Pliki:**
  * `src/services/plotGridWriter.ts` (`renameSubcolumn`, `removeSubcolumn`)
  * `src/services/arcDefinitionWriter.ts`
* **Zmiana:**
  1. W `PlotGridWriter.renameSubcolumn()` przenosić klucz `from → to` również w mapach `definicje`, `aspekty_stan`, `uwagi`, `lustro` oraz (jeśli istnieje) w nagłówku `### <from>` pod `## Definicje`.
  2. W `PlotGridWriter.removeSubcolumn()` pytać lub czyścić osierocone wpisy z `definicje`, `aspekty_stan`, `uwagi`, `lustro` (po wykonaniu kopii zapasowej w `.feather-flame/backups/`).

### 1.4. Powiązanie pól fundamentów z podkolumnami i walidacją V13

* **Pliki:**
  * `src/areas/writing/PlotGridValidator.ts` (reguła V13)
  * `src/areas/writing/plotgrid/views/PlotGridArcsView.ts`
  * `src/areas/writing/plotgrid/components/ArcFoundationCards.ts`
* **Zmiana:**
  1. Zdefiniować mapę równoważności nazw między polskimi aspektami a polami fundamentu arcu (np. `Rana` ↔ `ghost`, `Kłamstwo` ↔ `lie`, `Prawda` ↔ `truth`, `Want (postawa)` ↔ `want`, `Need` ↔ `need`).
  2. W `PlotGridValidator` (V13) nie zgłaszać braku definicji, jeśli odpowiadające pole fundamentu jest wypełnione; w `PlotGridArcsView` wyświetlać wartość fundamentu jako podpowiedź/źródło definicji (z możliwością nadpisania).
  3. W `ArcFoundationCards` umożliwić kliknięcie karty fundamentu (otwarcie edycji w miejscu lub przejście do pola w drawerze) oraz kliknięcie `owner` (`[[Postacie/...]]`) w nagłówku arcu, aby otworzyć powiązany plik postaci.

### 1.5. Widok porównawczy „Lustro” (arkusz `Łuki`)

* **Pliki:**
  * `src/areas/writing/plotgrid/views/PlotGridArcsView.ts`
  * `src/areas/writing/plotgrid/components/ArcMirrorTable.ts` *(nowy)*
  * `src/styles.css`
* **Zmiana:**
  1. W zakładce `Arcs` dodać przełącznik trybu **`Pojedynczy łuk` | `Porównanie (Lustro)`** (widoczny gdy istnieją min. 2 łuki).
  2. W trybie `Lustro` renderować tabelę porównawczą wzorowaną na arkuszu `Łuki`:
     `Aspekt | [Arc A] | [Arc B] | Jak się odbijają (lustro) | Status | Uwagi / [?]`.
  3. Kliknięcie komórki `Lustro`, `Uwagi` lub `Status` otwiera `ArcDefinitionModal` (z opcją zapisu lustra do obu porównywanych plików naraz, jeśli w obu występuje ten aspekt).
  4. Dodać szybki filtr listy aspektów: `Wszystkie`, `Tylko [?] / Uwagi`, `Niepewne (ROBOCZE/CZĘŚCIOWO/PUSTE)`.

## Testy weryfikacyjne

* Rozszerzyć `tests/plotgrid-reader.test.ts` (lub wydzielić czystą funkcję parsowania definicji/meta) o przypadek `uwagi:` i `aspekty_stan:` dla aspektów nieobecnych w `definicje:`.
* Przetestować jednostkowo logikę migracji map (`definicje`, `aspekty_stan`, `uwagi`, `lustro`) przy `renameSubcolumn`.
* `npm run build` + `npm test`.
