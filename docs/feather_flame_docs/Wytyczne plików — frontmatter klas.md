---
file_type: Doc
obszar: docs
tags: [wytyczne, frontmatter, klasy, plotgrid]
last_updated: 2026-12-08
---

# Wytyczne plików — frontmatter klas

Dokument odnosi się do konwencji z `Wytyczne plików — zasady ogólne.md`. Wszystkie klasy rozpoznajemy po polu `Class`. Poniżej pola, które wtyczka **czyta i zapisuje**; pozostałe możesz trzymać w pliku, ale nie mają wpływu na widoki.

## Book — plik książki

```yaml
---
Class: Book
schema_version: 1
beats_system: blank
active: true
title: "Choć cień nadziei"
folder_beats: "Choć cień nadziei/Beaty"
folder_scenes: "Choć cień nadziei/Sceny"
folder_arcs: "Choć cień nadziei/Arcy"
folder_subplots: "Choć cień nadziei/Subploty"
folder_mechanics: "Choć cień nadziei/Mechaniki"
folder_secrets: "Choć cień nadziei/Sekrety"
folder_decisions: "Choć cień nadziei/Decyzje"
field_map_StoryTension: "Napięcie"
plotgrid_hidden_columns:
  - merharin
plotgrid_hidden_secrets: false
plotgrid_field_map: '[{"pole":"WplywLukMerharina","typ":"cell","cel":"arc_merharin"},{"pole":"OdsłonaOrganizacji","typ":"cell","cel":"mechanic_odslony"}]'
---
```

| Pole | Znaczenie |
|---|---|
| `active: true` | Aktywna książka. Tylko jeden plik może mieć ten znacznik. |
| `beats_system` | Id systemu beatów (presetu lub modelu) – przez `ProjectManager` widoczne jako `structureProfileId`. |
| `folder_<rola>` | Foldery z tabeli ról. |
| `field_map_<Pole>` | Mapowanie pola systemowego na klucz użyty w plikach danej roli. |
| `custom_areas`, `custom_area_folders_<id>`, `custom_area_names_<id>`, `custom_area_colors_<id>` | Przygotowane pod własne obszary; **na razie tylko zapisywane**, nie zasilają zakładek. |
| `plotgrid_hidden_columns`, `plotgrid_hidden_secrets` | Widoczność kolumn i tajemnic w PlotGridzie – zapisywana z menu „Widok". |
| `plotgrid_field_map` | Własne mapowanie pól plików Beat na komórki (`typ: cell`) i zdarzenia sekretów (`typ: secret`). Zapisywane w edytorze „Mapowanie pól..." jako JSON w jednym polu; ręcznie można też wpisać listę obiektów. Szczegóły niżej. |
| `structure_profile`, `story_beats` | Pełny profil struktury i systemy beatów zapisane jako JSON w jednym polu. |
| `custom_beats`, `beat_model_name` | Własny model beatów książki. |

Legenda i kreator książki są w `Books w ustawieniach — specyfikacja adaptowana do wtyczki.md`.

### Mapowanie pól (uniwersalność plików)

Pola w plikach `Beat` mogą mieć dowolne nazwy — wtyczka nie narzuca słownika. Edytor „Mapowanie pól..." (menu „Widok" w PlotGridzie albo przycisk „Mapuj pola" w zakładce Arcs) zapisuje w książce listę:

```yaml
plotgrid_field_map: >-
  [
    {"pole":"WplywLukMerharina","typ":"cell","cel":"arc_merharin","podkolumna":"Izolacja"},
    {"pole":"Wskazowka","typ":"secret","cel":"S4","zdarzenie":"pelne"}
  ]
```

- `pole` — klucz w pliku beatu (źródło). Podpowiadane są klucze wykryte w plikach, ale można wpisać własny.
- `typ: cell` — wartość trafia do komórki `cel`. `cel` może być pełnym kluczem (`arc_merharin`, `mechanic_izolacja`) albo samym id; wtedy dodawany jest prefiks z `kolumna` (domyślnie `mechanic_`). Opcjonalna `podkolumna` jest doklejana jako `_<nazwa>`. Wielolinijkowy tekst staje się kilkoma wpisami komórki.
- `typ: secret` — wartość (link lub id) staje się zdarzeniem sekretu `cel` o rodzaju `zdarzenie`: `zasiew`, `czesciowo`, `pelne` (arkuszowe `O`), `podwazenie`. Wielkość litery w kodach `o`/`O` ma znaczenie.
- `typ: ignore` — pole świadomie pominięte (nie będzie podpowiadane).

Mapowanie jest stosowane przy czytaniu — pliki nie są modyfikowane. Działa też `field_map_<Pole>` (systemowe → klucz użytkownika) dla pól wbudowanych, np. `field_map_StoryTension: "Napięcie"`. Foldery ról z `folder_<rola>` mają pierwszeństwo przed domyślnymi nazwami katalogów.

## Beat

```yaml
---
Class: Beat
title: "12.01 Point of No Return"
BeatNr: "12.01 Point of No Return"
Order: 7
Act: 1
Range: ""
Purpose: "Brak odwrotu"
FazaLokacja: "Miasto"
EtapTestuKlamstwa: "3. Koszt widoczny: ktoś znany płaci"
Izolacja: "2 → 3 (nawrót po stracie)"
StoryTension: 7
StoryPacing: 6
pov: "[[Postacie/Merharin|Merharin]]"
Status: "CZĘŚCIOWO"
stan: prop
secret_zasiew:
  - "[[Sekrety/S1|S1]]"
arc_merharin:
  - "Kłamstwo działa od pierwszych scen"
arc_merharin_stan:
  - PEWNE
---
```

Reader czyta: `title|Title|name|Name`, `Act`, `Order`, `Range`, `Purpose|Opis`, `StoryTension`, `StoryPacing`, `pov`, `stawka`, `stan`, `Status|status`.

Zdarzenia sekretów (dual-read starych polskich nazw):

| Nowy klucz | Stary klucz |
|---|---|
| `secret_seed` | `sekret_zasiew` |
| `secret_partial` | `sekret_czesciowo` |
| `secret_reveal` | `sekret_pelne` |
| `secret_undermine` | `sekret_podwazenie` |

Klucze komórek: `arc_<id>[_<podkolumna>]`, `subplot_<id>[_<podkolumna>]`, `mechanic_<id>[_<podkolumna>]`. Historyczny prefiks `kom_<id>[_<podkolumna>]` jest nadal czytany. Wartość zawsze jako lista.

Poziom pewności wpisu zapisujemy w równoległej liście `<kluczKomórki>_stan`, indeks po indeksie. Szczegóły w `Wytyczne plików — statusy i stan siatki.md`.

Pola `BeatNr`, `FazaLokacja`, `EtapTestuKlamstwa`, `Izolacja`, `WplywLukMerharina`, `WplywLukVaelthara`, `WielkiMistrzGrupa`, `OdsłonaOrganizacji`, `DoWymyslenia` nie mają wbudowanych kolumn. Są zachowywane w pliku i **można je zmapować** na kolumny lub zdarzenia sekretów przez `plotgrid_field_map` w pliku książki (patrz wyżej). Bez mapowania nie pojawiają się w siatce.

## Arc

```yaml
---
Class: Arc
id: merharin
nazwa: "Łuk Merharina"
owner: "[[Postacie/Merharin|Merharin]]"
kolor: "#c9a24a"
column_order: 1
podkolumny:
  - Rana
  - Kłamstwo
  - Prawda
hidden_subcolumns:
  - Want (postawa)
stan: zatw
ghost: "Stary Łowca zginął w drodze do enklawy."
lie: "Jeśli inni giną, chroniąc mnie, to moja wina."
truth: "Ich poświęcenie jest ich wyborem."
want: "Być samowystarczalnym."
need: "Przyjmować pomoc."
definicje:
  "Rana": "Rodzice giną przy awarii bariery."
  "Kłamstwo": "Jeśli inni giną, chroniąc mnie, to moja wina."
aspekty_stan:
  "Rana": "PEWNE"
  "Kłamstwo": "ROBOCZE"
lustro:
  "Rana": "Oboje tracą kogoś, kto sam wybrał poświęcenie."
uwagi:
  "Kłamstwo": "[?] Potwierdzić brzmienie."
---
## Definicje

### Want (postawa)
Być samowystarczalnym i coraz lepszym.
```

- `id`: małe litery ASCII, bez `_`, wyrazy łączone myślnikiem. Jeśli brak, id powstaje z nazwy pliku.
- `podkolumny` (alias `subcolumns`): płaska lista nazw podkolumn. Jeśli brak listy, reader używa nagłówków `###` z sekcji `## Definicje` oraz kluczy mapy `definicje:`.
- `hidden_subcolumns`: nazwy podkolumn ukrytych w siatce; wartości w beatach zostają.
- **Własne definicje podkolumn**: `definicje:` (mapa `nazwa → tekst`) albo sekcja `## Definicje` z nagłówkami `###`. Reader czyta obie formy; edytor zapisuje w tej, w której definicja już jest. W zakładce Arcs każda podkolumna ma przycisk „Edytuj". Usunięcie definicji robi kopię zapasową w `.feather-flame/backups/`.
- `aspekty_stan`: pewność definicji (`PEWNE`, `CZĘŚCIOWO`, `ROBOCZE`, `PUSTE`). W `definicje:` można też zapisać wartość jako `{ tekst, stan, uwagi }`.
- `lustro`: odbicie aspektu w łuku lustra; `uwagi`: otwarte pytania (`[?]`) przy aspekcie. Wyświetlane w edytorze definicji.
- Atrybuty fundamentu: `ghost`, `lie`, `truth`, `want`, `need`, `flaws`, `handicaps`, `limitations` (akceptowane też wersje PascalCase i polskie aliasy).
- `column_order` akceptuje aliasy: `column_order`, `columnOrder`, `ColumnOrder`, `kolumna`, `order`, `Order`.

## Subplot

Jak `Arc`, bez `owner`. Dodatkowo: `status` (`approved|proposed|open`) i `opis|description`. Treść pliku to krótki opis wątku.

## Mechanic

Jak `Arc`, bez `stan`. Dla `id: dawkowanie` / `dosing` widok Mechanic domyślnie pokazuje podkolumny `Wolno / Nie wolno / Notatka`, jeśli nie zadeklarowano własnych.

## Secret

```yaml
---
Class: Secret
id: S1
tytul: "Tatuaż Światła to zalążek Znaku Pieczęci"
prawda: "Tatuaż Światła to zalążek Znaku Pieczęci; Bractwo widzi dawny tatuaż, ale nie rozumie, co znaczy."
kto_wie: []
reveal_target: "[[Beaty/Climax 5|Climax 5]]"
twist: nie
zasiew_wymagany: tak
Status: otwarte
---
```

- `id` to **nazwa pliku bez `.md`** – pola `id` w treści nie używamy.
- `kto_wie` (alias `known_by`) – lista aliasów postaci, które wiedzą.
- `reveal_target` (alias `revealTarget`) – link do beatu docelowej odsłony pełnej.
- `twist`: `tak|true` włącza flagę zwrotu.
- `zasiew_wymagany` (alias `seed_required`): `nie|false` wyłącza ostrzeżenie „odsłona bez zasiewu".
- `Status|status|stan`: `approved|proposed|open` lub polskie odpowiedniki.

Wartości zdarzeń sekretów leżą w beatach, nie w pliku sekretu.

## Decision

```yaml
---
Class: Decision
Id: "3.0"
Pytanie: "Konkretny cel pierwszej połowy"
Opcje: "Co Merharin chroni lub zdobywa…"
ZalezyOd:
  - "1.0"
Odblokowuje:
  - "Beaty Hook i Calling"
  - "oś testów"
Status: OTWARTE
Rozstrzygniecie: "Kierunek: trop prowadzi przez gildię druidów…"
Data: "10-11-2026"
Zastępuje: "2.0"
---
```

- `Id` jest używany do zależności – kliknięcie chipa `Zależy od` otwiera decyzję o tym id.
- `ZalezyOd` przyjmuje id decyzji; `Odblokowuje` to tekst (beaty, obszary, elementy).
- `Status`: `OTWARTE | CZĘŚCIOWO | ROZSTRZYGNIĘTE`.
- `Data`: `DD-MM-RRRR`. Jeśli rozstrzygnięcie zawiera datę w innym formacie, oryginał zostaje w `Rozstrzygniecie`.

## Scene

```yaml
---
Class: Scene
Title: "Inicjacja"
Act: 1
Chapter: 1
Order: 3
Subplot:
  - "Łuk Merharina"
POV: "[[Postacie/Merharin|Merharin]]"
Status: draft
beat: "[[Beaty/01 - The Hook|01 - The Hook]]"
---
```

Pole `Subplot` dopasowujemy po `nazwa` w plikach Arc/Subplot. Pełna lista pól sceny (chronologia, `timeline_mode`, `setup_scenes`, `payoff_scenes`, liczniki słów itd.) jest w `src/models/Scene.ts`.

## Character

```yaml
---
Class: Character
name: "Vaelthar"
RolaWLukuMerharina: "Antagonista poznawany powoli"
RolaWLukuVaelthara: "Protagonista własnego łuku"
PewneFakty: "Nie jest Wielkim Mistrzem."
StatusZrodla: "CZĘŚCIOWO"
---
```

Pliki `Class: Character` są na razie **tylko danymi** – wtyczka nie ma jeszcze widoku postaci. Służą jako nośnik informacji z arkusza „Obsada".
