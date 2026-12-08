---
file_type: Doc
obszar: docs
tags: [wytyczne, pliki, frontmatter, książka]
last_updated: 2026-12-08
---

# Wytyczne plików — zasady ogólne

Ten dokument jest punktem wyjścia dla każdego, kto tworzy albo rozbudowuje pliki książki w FeatherFlame. Pozostałe dokumenty w tym katalogu:

- `Wytyczne plików — frontmatter klas.md` — pola i klucze dla każdej klasy,
- `Wytyczne plików — statusy i stan siatki.md` — statusy, pewność wpisów, decyzje, widoczność kolumn.

## 1. Źródło prawdy

**Pliki markdown w folderze książki są jedynym źródłem prawdy.** W `data.json` pozostają wyłącznie dane robocze UI (niedokończony formularz kreatora książki). W `localStorage` nie zapisujemy danych fabuły.

W pliku książki (`Class: Book`) trzymamy:

- foldery ról (`folder_<rola>`),
- mapowanie pól systemowych (`field_map_<Pole>`),
- aktywny znacznik (`active: true`),
- profil struktury (`structure_profile`) i systemy beatów (`story_beats`),
- widoczność kolumn PlotGridu (`plotgrid_hidden_columns`, `plotgrid_hidden_secrets`).

Pozostałe dane leżą w plikach klas: beaty, arcy, subploty, mechaniki, sekrety, decyzje, sceny i postacie.

## 2. Struktura folderów

Kreator książki tworzy siedem folderów ról. Ścieżki zapisujemy w pliku książki jako `folder_<rola>`, więc **nie polegamy na angielskich nazwach na sztywno**.

| Rola | Folder domyślny | Rozpoznawane też |
|---|---|---|
| `beats` | `Beaty/` | `Beats/`, `rytm/` |
| `scenes` | `Sceny/` | `Scenes/`, `rozdziały/` |
| `arcs` | `Arcy/` | `Arcs/`, `Arci/`, `wątki postaci/` |
| `subplots` | `Subploty/` | `Subplots/`, `Wątki/` |
| `mechanics` | `Mechaniki/` | `Mechanics/` |
| `secrets` | `Sekrety/` | `Secrets/`, `tajemnice/` |
| `decisions` | `Decyzje/` | `Decisions/` |

Dodatkowe foldery używane w praktyce: `Postacie/` (pliki `Class: Character`, na razie tylko czytane jako dane wejściowe) oraz `Dokumenty/` (notatki, pełne zrzuty, legenda).

Reader szuka plików po `Class`, a folder traktuje jako wskazówkę – jeśli w wskazanych folderach nic nie znajdzie, przeszukuje cały projekt. Dzięki temu plik z poprawnym `Class` zostanie wczytany także z innego folderu, ale **nie powinno się na tym opierać**.

## 3. Nazwy plików

- Beat: `NN - Nazwa beatu.md` (np. `07 - 12.01 Point of No Return.md`). Numer `NN` jest porządkiem wtyczki (`Order`), a oryginalny numer z arkusza trzymamy w polu `BeatNr`.
- Arc/Subplot/Mechanic: `Nazwa łuku.md`, `Nazwa wątku.md` – nazwa pliku jest domyślnym `nazwa`, jeśli brak pola w frontmatterze.
- Secret: `S1 - Nazwa.md` – **`id` sekretu to nazwa pliku bez rozszerzenia**.
- Decision: `1.0.md` albo `D1.md` – `Id` z frontmattera jest używany do zależności.
- Postacie: `Imię Nazwisko.md`.

Zabronione w nazwach: `\ / : * ? " < > |`. Kreator zamienia je na `-`. Nie używamy emoji w nagłówkach.

## 4. Frontmatter – zasady wspólne

1. Blok `---` na początku pliku, bez pustej linii przed nim.
2. `Class` zawsze pierwszy, dokładnie takiej samej wielkości litery jak w rejestrze (np. `Beat`, nie `beat`). Reader porównuje case-insensitive, ale trzymajmy jednolity zapis.
3. **Nowe klucze piszemy małymi literami ASCII**, słowa wielowyrazowe łączymy myślnikiem (`podkolumny`, `zalezy_od`). Historyczne klucze PascalCase (`Order`, `Act`, `StoryTension`) pozostają dla zgodności.
4. Klucze istnieją tylko wtedy, gdy mają wartość. Pusta komórka siatki = brak klucza w pliku beatu, a nie pusta lista.
5. Wartość komórki siatki to **zawsze lista** – nawet jedno zdarzenie zapisujemy jako listę jednoelementową.
6. Linki w YAML zapisujemy z pełną ścieżką i aliasem, w cudzysłowie: `pov: "[[Postacie/Merharin|Merharin]]"`.
7. Daty: `DD-MM-RRRR` (np. `08-11-2026`). Daty w treści mogą pozostać w formie z materiału źródłowego.
8. Długi, ciągły tekst idzie do treści notatki; do YAML tylko krótkie, filtrowalne dane. Wyjątki: `Purpose`, `prawda`, `Rozstrzygniecie` – tam zapisujemy pełne zdanie, bo wtyczka je wyświetla.
9. Pliki z `Class: Test` są ignorowane przez reader – nawet jeśli mają klucze `kom_*`. Służą do prób i nie powinny trafiać do książki.

## 5. Hierarchia danych

```
Akt > Beat > Scena
```

Nie ma osobnego poziomu „jednostka". Relację beat ↔ scena zapisujemy **po stronie sceny** (`beat: "[[Beaty/...|...]]"`); wtyczka liczy stronę przeciwną z linków.

Siatka PlotGridu to widok, nie osobna baza: komórka to przecięcie beatu (wiersz) i kolumny (`arc`, `subplot` lub `mechanic`). Kolumna istnieje, gdy istnieje jej plik – niezależnie od tego, czy ma wypełnione komórki.

**Pliki użytkownika są źródłem prawdy.** Nazwy kluczy i folderów nie są z góry narzucone. Jeśli pole beatu nie jest jednym z wbudowanych, zmapuj je w pliku książki (`plotgrid_field_map`) przez edytor „Mapowanie pól..." w PlotGridzie — bez zmieniania plików beatu. Reader honoruje też `field_map_<Pole>` oraz `folder_<rola>`. Mapowanie jest odczytem: pliki pozostają takie, jak użytkownik je napisał.

## 6. Tworzenie i edycja

Używaj przycisków w PlotGridu zamiast ręcznego kopiowania plików:

- `+ Nowy beat / scena / Arc / Subplot / Mechanic / Secret / Decision` — kreator z rejestru `src/areas/writing/plotgrid/entitySpecs.ts` zapisuje pola zgodne z readerem,
- `+ Kolumna...` w menu „Widok" — dopisuje podkolumnę do **istniejącego** pliku kolumny (nie tworzy nowego pliku),
- prawy przycisk na nagłówku kolumny/podkolumny — zmiana nazwy, kolejność, ukrycie, usunięcie z liczbą dotkniętych beatów i kopią zapasową w `.feather-flame/backups/`.

Zmiany nazwy podkolumny i usunięcie przepisują/usuwają klucze w beatach. Kopie zapasowe powstają tylko przy tych destrukcyjnych operacjach; zwykłe poprawki frontmattera książki nie są kopiowane (świadoma decyzja).

## 7. Zasada rozszerzania modelu

Jeśli dodajesz nowe pole do klasy:

1. dodaj je do interfejsu w `src/models/`,
2. dodaj odczyt (z aliasami) w `src/services/PlotGridReader.ts`,
3. dodaj zapis w serwisie zapisu (`plotGridWriter.ts`, `decisionWriter.ts`, `BookConfigService.ts`),
4. dodaj je do rejestru `entitySpecs.ts`, jeśli ma być dostępne w kreatorze,
5. dodaj walidację w `PlotGridValidator.ts`, jeśli pole jest wymagane,
6. zaktualizuj `Wytyczne plików — frontmatter klas.md`,
7. `npm test` i `npm run build` (build synchronizuje `main.js`).

Zgodnie z `AGENTS.md`: kod wtyczki używa natywnego API Obsidiana, bez `innerHTML`, Reacta i Node `fs`; logika współdzielona jest w `services/`, typy w `models/`, UI obszaru w `areas/<obszar>/`. Po zmianie JS reload wtyczki, po zmianie CSS reload aplikacji.
