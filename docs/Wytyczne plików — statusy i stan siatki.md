---
file_type: Doc
obszar: docs
tags: [wytyczne, statusy, pewność, decyzje, plotgrid, featherflame]
last_updated: 2026-12-18
---

# Wytyczne plików — statusy i stan siatki (FeatherFlame)

> **UWAGA:** Szkielet — dostosuj do modelu danych FeatherFlame.

Wtyczka używa trzech niezależnych osi statusowych. Nie myl ich.

## 1. Stan pliku (`stan` / `Status`)

Dla `Beat`, `Arc`, `Subplot`, `Mechanic`, `Secret`:

| Wartość | Znaczenie |
|---|---|
| `zatw` / `approved` | Zatwierdzone ustalenie |
| `prop` / `proposed` | Propozycja |
| `otwarte` / `open` | Do doprecyzowania |

Reader akceptuje oba zapisy (polskie/angielskie). Jeśli ustawiony jest `Status`, ma pierwszeństwo przed `stan`.

Dla `Scene` status to etap pisania: `idea`, `outlined`, `draft`, `written`, `revised`, `final`, `todo`, `working`, `complete`. **To nie jest poziom pewności ustalenia.**

Dla `Decision`: `OTWARTE`, `CZĘŚCIOWO`, `ROZSTRZYGNIĘTE`.

## 2. Pewność wpisu (4 stany)

Dotyczy **pojedynczego wpisu w komórce**, nie całego pliku. Odpowiednik kolorów z Legenda.

| Wartość | Etykieta | Kolor |
|---|---|---|
| `pewne` | PEWNE | zielony |
| `czesciowo` | CZĘŚCIOWO | niebieski |
| `robocze` | ROBOCZE | żółty |
| `puste` | PUSTE | szary |

Zapis w pliku beatu — lista równoległa do listy wpisów:

```yaml
arc_merharin:
  - "Pierwszy wpis"
  - "Drugi wpis"
arc_merharin_stan:
  - PEWNE
  - ROBOCZE
```

- Indeks `arc_merharin_stan[1]` dotyczy `arc_merharin[1]`.
- Aliasy: `zatw`/`approved` → `pewne`; `partial` → `czesciowo`; `prop` → `robocze`; `otwarte`/`open` → `puste`.
- Wpis bez listy `_stan` = domyślnie **`robocze`**.
- Pusta komórka = **`puste`** (nie zapisywana w pliku).
- **Najsłabszy stan wygrywa** — komórka przyjmuje kolor najmniej pewnego wpisu.
- Kliknięcie etykiety `P / CZ / R / ?` w drawerze cyklicznie zmienia poziom i zapisuje listę `_stan`.

Liczniki czterech stanów w widoku ogólnym sidebara (gdy brak zaznaczenia).

## 3. Widoczność kolumn

Trzy mechanizmy, trzy miejsca zapisu:

| Co ukrywasz | Gdzie zapis | Efekt |
|---|---|---|
| Cała kolumna (Arc/Subplot/Mechanic) | `plotgrid_hidden_columns` w Book | znika ze wszystkich zakładek i z listy „Widoczność kolumn” |
| Tajemnice | `plotgrid_hidden_secrets: true` w Book | znika kolumna sekretów w macierzy |
| Jedna podkolumna | `hidden_subcolumns` w pliku właściciela (Arc/Subplot/Mechanic) | znika z siatki, wartości w beatach zostają |

Nie trzymamy w pamięci ani `localStorage` — po restarcie widoczność się zachowuje.

## 4. Decyzje

| Status w pliku | Etykieta w widoku |
|---|---|
| `OTWARTE` | OTWARTE |
| `CZĘŚCIOWO` | CZĘŚCIOWO |
| `ROZSTRZYGNIĘTE` | ROZSTRZYGNIĘTE |

Zależności:
- `ZalezyOd` — lista **id decyzji**; chip klikalny.
- `Odblokowuje` — tekst opisujący beaty/obszary.
- Decyzja **zablokowana**, jeśli choć jedna zależność nie jest `ROZSTRZYGNIĘTE`.
- `Zastępuje` — id poprzedniej decyzji; historia w `Rozstrzygniecie`.

## 5. Walidacja siatki

`PlotGridValidator` sprawdza m.in.:
- sekret w beacie bez pliku `Class: Secret`
- `reveal_target` nie wskazujący na istniejący beat
- sekret bez odsłony pełnej, odsłonę pełną bez wcześniejszego zasiewu, wiele odsłon pełnych w jednym beacie
- pustą kolumnę/podkolumnę, nieznany klucz komórki, niezgodne `Subplot` w scenie
- beaty bez `StoryTension`

Wynik w widoku ogólnym sidebara. `Class: Test` pomijany (nie raportowany jako zielony test).

## 6. Czego nie próbować

- Nie wpisuj poziomu pewności do treści wpisu (np. `[PEWNE] ...`) — użyj listy `_stan`.
- Nie zmieniaj nazwy podkolumny bezpośrednio w pliku, jeśli w beatach są wpisy — użyj menu wtyczki (przepisze klucze, zrobi kopie zapasowe).
- Nie ustawiaj `active: true` w kilku Bookach — aktywacja jednej zdejmuje znacznik z pozostałych.
- Nie twórz własnych pól `Class: Book` bez wpisu w `BOOK_CONFIG_KEYS` w `bookSetupLogic.ts` — populate/edit usunie nieznane klucze.