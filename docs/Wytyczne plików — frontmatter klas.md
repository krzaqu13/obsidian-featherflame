---
file_type: Doc
obszar: docs
tags: [wytyczne, frontmatter, klasy, featherflame]
last_updated: 2026-12-18
---

# Wytyczne plików — frontmatter klas (FeatherFlame)

> **UWAGA:** Ten plik jest szkieletem. Wypełnij go konkretnymi klasami i polami FeatherFlame po zdefiniowaniu modelu danych.

Dokument odnosi się do konwencji z `Wytyczne plików — zasady ogólne.md`. Wszystkie klasy rozpoznajemy po polu `Class`. Poniżej pola, które wtyczka **czyta i zapisuje**; pozostałe możesz trzymać w pliku, ale nie mają wpływu na widoki.

## Book — plik książki/projektu

```yaml
---
Class: Book
schema_version: 1
active: true
title: ""
folder_beats: ""
folder_scenes: ""
folder_arcs: ""
folder_subplots: ""
folder_mechanics: ""
folder_secrets: ""
folder_decisions: ""
folder_characters: ""
plotgrid_hidden_columns: []
plotgrid_hidden_secrets: false
plotgrid_field_map: "[]"
structure_profile: ""
story_beats: ""
custom_beats: ""
beat_model_name: ""
---
```

| Pole | Znaczenie |
|---|---|
| `active: true` | Aktywny projekt. Tylko jeden plik może mieć ten znacznik. |
| `folder_<rola>` | Foldery z tabelą ról (beats, scenes, arcs, subplots, mechanics, secrets, decisions, characters). |
| `plotgrid_hidden_columns` | Lista id kolumn ukrytych w PlotGridzie. |
| `plotgrid_hidden_secrets` | Ukryj kolumnę sekretów. |
| `plotgrid_field_map` | Własne mapowanie pól Beat na komórki/zdarzenia (JSON w jednym polu). |
| `structure_profile`, `story_beats` | Pełny profil struktury i systemy beatów (JSON). |
| `custom_beats`, `beat_model_name` | Własny model beatów. |

### Mapowanie pól (uniwersalność plików)

Pola w plikach `Beat` mogą mieć dowolne nazwy. Edytor „Mapowanie pól...” zapisuje w książce listę:

```yaml
plotgrid_field_map: >-
  [
    {"pole":"NazwaPolaWBeacie","typ":"cell","cel":"arc_id_podkolumna"},
    {"pole":"InnePole","typ":"secret","cel":"S1","zdarzenie":"pelne"}
  ]
```

- `pole` — klucz w pliku beatu (źródło).
- `typ: cell` — wartość trafia do komórki `cel`. `cel` = pełny klucz kolumny (np. `arc_merharin_rana`).
- `typ: secret` — wartość staje się zdarzeniem sekretu `cel` o rodzaju `zdarzenie`: `zasiew`, `czesciowo`, `pelne`, `podwazenie`.
- `typ: ignore` — pole świadomie pominięte.

---

## Beat

```yaml
---
Class: Beat
id: "a1b2c3d4-e5f6-47a8-9b0c-1d2e3f4a5b6c"
title: ""
BeatNr: ""
Order: 0
Act: 0
Range: ""
Purpose: ""
StoryTension: 0
StoryPacing: 0
pov: ""
Status: ""
stan: ""
# Pola mapowane przez plotgrid_field_map:
# arc_<id>[_<podkolumna>]: []
# subplot_<id>[_<podkolumna>]: []
# mechanic_<id>[_<podkolumna>]: []
# secret_seed: []
# secret_partial: []
# secret_reveal: []
# secret_undermine: []
# _stan listy równoległe (np. arc_merharin_stan: [PEWNE, ROBOCZE])
---
```

Reader czyta: `id` (ID beatu; jeśli brak, używa nazwy pliku), `title|Title|name|Name`, `Act`, `Order`, `Range`, `Purpose|Opis`, `StoryTension`, `StoryPacing`, `pov`, `stawka`, `stan`, `Status|status`. Nowe pliki tworzone wtyczką dostają automatyczne ID.

Zdarzenia sekretów (nowe klucze z aliasami starych):
- `secret_seed` (alias `sekret_zasiew`)
- `secret_partial` (alias `sekret_czesciowo`)
- `secret_reveal` (alias `sekret_pelne`)
- `secret_undermine` (alias `sekret_podwazenie`)

Klucze komórek: `arc_<id>[_<podkolumna>]`, `subplot_<id>[_<podkolumna>]`, `mechanic_<id>[_<podkolumna>]`. Historyczny `kom_<id>` nadal czytany. Wartość zawsze lista.

Poziom pewności wpisu w równoległej liście `<kluczKomórki>_stan`. Szczegóły w `Wytyczne plików — statusy i stan siatki.md`.

---

## Arc

```yaml
---
Class: Arc
id: ""
nazwa: ""
owner: ""
kolor: ""
column_order: 0
podkolumny: []
hidden_subcolumns: []
stan: ""
ghost: ""
lie: ""
truth: ""
want: ""
need: ""
definicje: {}
aspekty_stan: {}
lustro: {}
uwagi: {}
---
```

- `id`: małe litery ASCII, bez `_`, myślniki.
- `podkolumny` (alias `subcolumns`): lista nazw. Jeśli brak, reader czyta nagłówki `###` z sekcji `## Definicje`.
- `hidden_subcolumns`: ukryte podkolumny (wartości w beatach zostają).
- `definicje`: mapa `nazwa → tekst` lub `{ tekst, stan, uwagi }`.
- `aspekty_stan`: pewność definicji (`PEWNE`, `CZĘŚCIOWO`, `ROBOCZE`, `PUSTE`).
- `lustro`: odbicie aspektu w łuku lustra.
- `uwagi`: otwarte pytania (`[?]`).
- Atrybuty fundamentu: `ghost`, `lie`, `truth`, `want`, `need`, `flaws`, `handicaps`, `limitations`.
- Aliasy `column_order`: `columnOrder`, `ColumnOrder`, `kolumna`, `order`, `Order`.

---

## Subplot

Jak `Arc`, bez `owner`. Dodatkowo: `status` (`approved|proposed|open`) i `opis|description`.

---

## Mechanic

Jak `Arc`, bez `stan`. Dla `id: dawkowanie` / `dosing` domyślne podkolumny: `Wolno / Nie wolno / Notatka`.

---

## Secret

```yaml
---
Class: Secret
id: ""
tytul: ""
prawda: ""
kto_wie: []
reveal_target: ""
twist: false
zasiew_wymagany: true
Status: ""
---
```

- `id` = nazwa pliku bez `.md`.
- `kto_wie` (alias `known_by`) — lista aliasów postaci.
- `reveal_target` (alias `revealTarget`) — link do beatu odsłony pełnej.
- `twist`: `tak|true` włącza flagę zwrotu.
- `zasiew_wymagany` (alias `seed_required`): `nie|false` wyłącza ostrzeżenie.
- `Status|status|stan`: `approved|proposed|open` lub polskie odpowiedniki.
- Wartości zdarzeń leżą w beatach, nie w pliku sekretu.

---

## Decision

```yaml
---
Class: Decision
Id: ""
Pytanie: ""
Opcje: ""
ZalezyOd: []
Odblokowuje: []
Status: ""
Rozstrzygniecie: ""
Data: ""
Zastępuje: ""
---
```

- `Id` używany do zależności (klikalny chip).
- `ZalezyOd` — lista id decyzji.
- `Odblokowuje` — tekst (beaty, obszary, elementy).
- `Status`: `OTWARTE | CZĘŚCIOWO | ROZSTRZYGNIĘTE`.
- `Data`: `DD-MM-RRRR`.
- `Zastępuje` — id poprzedniej decyzji.

---

## Scene

```yaml
---
Class: Scene
Title: ""
Act: 0
Chapter: 0
Order: 0
Subplot: []
POV: ""
Status: ""
beat: ""
timeline_mode: ""
setup_scenes: []
payoff_scenes: []
word_count: 0
target_words: 0
---
```

Pole `Subplot` dopasowujemy po `nazwa` w Arc/Subplot. Pełna lista pól w `src/models/Scene.ts`. Relacja beat ↔ scena po stronie sceny (`beat: "[[Beaty/...|...]]"`).

---

## Character

```yaml
---
Class: Character
name: ""
role: ""
arcs: []
traits: []
facts: ""
source_status: ""
---
```

Pliki `Class: Character` — nośnik informacji z arkusza „Obsada”. Na razie tylko dane (brak dedykowanego widoku).