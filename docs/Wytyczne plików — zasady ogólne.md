---
file_type: Doc
obszar: docs
tags: [wytyczne, pliki, frontmatter, książka, featherflame]
last_updated: 2026-12-18
---

# Wytyczne plików — zasady ogólne (FeatherFlame)

> **UWAGA:** Szkielet — dostosuj do FeatherFlame.

Ten dokument jest punktem wyjścia dla każdego, kto tworzy albo rozbudowuje pliki projektu w FeatherFlame. Pozostałe dokumenty w tym katalogu:
- `Wytyczne plików — frontmatter klas.md` — pola i klucze dla każdej klasy,
- `Wytyczne plików — statusy i stan siatki.md` — statusy, pewność wpisów, decyzje, widoczność kolumn.

## 1. Źródło prawdy

**Pliki markdown w folderze projektu są jedynym źródłem prawdy.** W `data.json` pozostają wyłącznie dane robocze UI (niedokończony formularz kreatora). W `localStorage` nie zapisujemy danych fabuły.

W pliku projektu (`Class: Book`) trzymamy:
- foldery ról (`folder_<rola>`),
- mapowanie pól systemowych (`field_map_<Pole>`),
- aktywny znacznik (`active: true`),
- profil struktury (`structure_profile`) i systemy beatów (`story_beats`),
- widoczność kolumn PlotGridu (`plotgrid_hidden_columns`, `plotgrid_hidden_secrets`).

Pozostałe dane leżą w plikach klas: beaty, arcy, subploty, mechaniki, sekrety, decyzje, sceny, postacie.

## 2. Struktura folderów

Kreator projektu tworzy foldery ról. Ścieżki zapisujemy w pliku projektu jako `folder_<rola>`, więc **nie polegamy na sztywnych nazwach**.

| Rola | Folder domyślny | Rozpoznawane też |
|---|---|---|
| `beats` | `Beaty/` | `Beats/`, `Rytm/` |
| `scenes` | `Sceny/` | `Scenes/`, `Rozdziały/` |
| `arcs` | `Arcy/` | `Arcs/`, `Wątki postaci/` |
| `subplots` | `Subploty/` | `Subplots/`, `Wątki/` |
| `mechanics` | `Mechaniki/` | `Mechanics/` |
| `secrets` | `Sekrety/` | `Secrets/`, `Tajemnice/` |
| `decisions` | `Decyzje/` | `Decisions/` |
| `characters` | `Postacie/` | `Characters/` |

Dodatkowe foldery: `Dokumenty/` (notatki, legenda, zrzuty).

Reader szuka plików po `Class`, folder traktuje jako wskazówkę — jeśli w wskazanych folderach nic nie znajdzie, przeszukuje cały projekt. Plik z poprawnym `Class` zostanie wczytany także z innego folderu, ale **nie powinno się na tym opierać**.

## 3. Nazwy plików

- Beat: `NN - Nazwa beatu.md` (np. `07 - 12.01 Point of No Return.md`). Numer `NN` = porządek wtyczki (`Order`), oryginalny numer z arkusza w `BeatNr`.
- Arc/Subplot/Mechanic: `Nazwa łuku.md`, `Nazwa wątku.md` — nazwa pliku = domyślne `nazwa` (jeśli brak pola).
- Secret: `S1 - Nazwa.md` — **`id` sekretu to nazwa pliku bez rozszerzenia**.
- Decision: `1.0.md` albo `D1.md` — `Id` z frontmattera do zależności.
- Character: `Imię Nazwisko.md`.

Zabronione w nazwach: `\ / : * ? " < > |`. Kreator zamienia na `-`. Nie używamy emoji w nagłówkach.

## 4. Frontmatter — zasady wspólne

1. Blok `---` na początku pliku, bez pustej linii przed nim.
2. `Class` zawsze pierwszy, dokładnie taka wielkość liter jak w rejestrze (`Beat`, nie `beat`). Reader porównuje case-insensitive, ale trzymajmy jednolity zapis.
3. **Nowe klucze = małe litery ASCII + myślnik** (`podkolumny`, `zalezy_od`). Historyczne PascalCase (`Order`, `Act`, `StoryTension`) pozostają dla kompatybilności.
4. Klucze istnieją tylko gdy mają wartość. Pusta komórka siatki = brak klucza, nie pusta lista.
5. Wartość komórki siatki = **zawsze lista** — nawet jedno zdarzenie jako lista jednoelementowa.
6. Linki w YAML = pełna ścieżka + alias + cudzysłów: `pov: "[[Postacie/Merharin|Merharin]]"`.
7. Daty: `DD-MM-RRRR` (np. `08-11-2026`). Daty w treści mogą pozostać w formie źródłowej.
8. Długi ciągły tekst → treść notatki; do YAML tylko krótkie, filtrowalne dane. Wyjątki: `Purpose`, `prawda`, `Rozstrzygniecie` — pełne zdanie (wtyczka wyświetla).
9. Pliki `Class: Test` ignorowane przez reader — do prób, nie do projektu.

## 5. Hierarchia danych

```
Akt > Beat > Scena
```

Nie ma osobnego poziomu „jednostka”. Relacja beat ↔ scena po stronie sceny (`beat: "[[Beaty/...|...]]"`); wtyczka liczy stronę przeciwną z linków.

Siatka PlotGridu = widok, nie osobna baza: komórka = przecięcie beatu (wiersz) i kolumny (`arc`, `subplot` lub `mechanic`). Kolumna istnieje, gdy istnieje jej plik — niezależnie od wypełnienia komórek.

**Pliki użytkownika są źródłem prawdy.** Nazwy kluczy i folderów nie są narzucone. Jeśli pole beatu nie jest wbudowane, zmapuj je w Booku (`plotgrid_field_map`) przez edytor „Mapowanie pól...” — bez zmieniania plików beatu. Reader honoruje też `field_map_<Pole>` oraz `folder_<rola>`. Mapowanie to tylko odczyt: pliki pozostają nienaruszone.

## 6. Tworzenie i edycja

Używaj przycisków w PlotGridu zamiast ręcznego kopiowania:

- `+ Nowy beat / scena / Arc / Subplot / Mechanic / Secret / Decision / Character` — kreator z rejestru `src/areas/writing/plotgrid/entitySpecs.ts` zapisuje pola zgodne z readerem,
- `+ Kolumna...` w menu „Widok” — dopisuje podkolumnę do **istniejącego** pliku kolumny (nie tworzy nowego),
- Prawy przycisk na nagłówku kolumny/podkolumny — zmiana nazwy, kolejność, ukrycie, usunięcie z liczbą dotkniętych beatów i kopią zapasową w `.feather-flame/backups/`.

Zmiany nazwy podkolumny i usunięcie przepisują/usuwają klucze w beatach. Kopie zapasowe tylko przy operacjach destrukcyjnych; zwykłe poprawki frontmattera Booka nie są kopiowane (świadoma decyzja).

## 7. Zasada rozszerzania modelu

Jeśli dodajesz nowe pole do klasy:

1. Dodaj do interfejsu w `src/models/`,
2. Dodaj odczyt (z aliasami) w `src/services/PlotGridReader.ts`,
3. Dodaj zapis w serwisie zapisu (`plotGridWriter.ts`, `decisionWriter.ts`, `BookConfigService.ts`),
4. Dodaj do rejestru `entitySpecs.ts`, jeśli ma być w kreatorze,
5. Dodaj walidację w `PlotGridValidator.ts`, jeśli pole wymagane,
6. Zaktualizuj `Wytyczne plików — frontmatter klas.md`,
7. `npm test` i `npm run build` (build synchronizuje `main.js`).

---

**Zgodnie z `AGENTS.md` / `DOCS_SYSTEM.md`:**
- Kod wtyczki używa natywnego API Obsidiana, bez `innerHTML`, Reacta, Node `fs`.
- Logika współdzielona w `services/`, typy w `models/`, UI obszaru w `areas/<obszar>/`.
- Po zmianie JS → reload wtyczki; po zmianie CSS → reload aplikacji.
- Dokumentację tworzysz zgodnie z `DOCS_SYSTEM.md`: szablony z `00-project/`, typy `Doc/Bug/Vision/Project/Index`, frontmatter zawsze kompletny.