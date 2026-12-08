---
file_type: Doc
obszar: docs
tags: [wytyczne, statusy, pewność, decyzje, plotgrid]
last_updated: 2026-12-08
---

# Wytyczne plików — statusy i stan siatki

Wtyczka używa trzech niezależnych osi statusowych. Nie myl ich.

## 1. Stan pliku (`stan` / `Status`)

Dla `Beat`, `Arc`, `Subplot` i `Secret`:

| Wartość | Znaczenie |
|---|---|
| `zatw` | Zatwierdzone ustalenie |
| `prop` | Propozycja |
| `otwarte` | Do doprecyzowania |

Reader akceptuje też `Status: approved|proposed|open`. Jeśli ustawiony jest `Status`, ma pierwszeństwo przed `stan`.

Dla `Scene` status jest etapem pisania: `idea`, `outlined`, `draft`, `written`, `revised`, `final`, `todo`, `working`, `complete`. **To nie jest poziom pewności ustalenia.**

## 2. Pewność wpisu (4 stany)

Odpowiednik kolorów z arkusza „Legenda". Dotyczy **pojedynczego wpisu w komórce**, nie całego pliku.

| Wartość | Etykieta | Kolor |
|---|---|---|
| `pewne` | PEWNE | zielony |
| `czesciowo` | CZĘŚCIOWO | niebieski |
| `robocze` | ROBOCZE | żółty |
| `puste` | PUSTE | szary |

Zapis w pliku beatu to lista równoległa do listy wpisów:

```yaml
arc_merharin:
  - "Pierwszy wpis"
  - "Drugi wpis"
arc_merharin_stan:
  - PEWNE
  - ROBOCZE
```

- Indeks `arc_merharin_stan[1]` dotyczy `arc_merharin[1]`.
- Reader akceptuje aliasy: `zatw`, `approved` → `pewne`; `partial` → `czesciowo`; `prop` → `robocze`; `otwarte`, `open` → `puste`.
- Wpis bez listy `_stan` dostaje domyślnie **`robocze`**.
- Pusta komórka (beat × podkolumna) liczy się jako **`puste`**, ale nie jest zapisywana w pliku.
- Reguła z wytycznych v2: **najsłabszy stan wygrywa** – komórka przyjmuje kolor najmniej pewnego wpisu.
- Kliknięcie etykiety `P / CZ / R / ?` w drawerze cyklicznie zmienia poziom i zapisuje listę `_stan`.

Liczniki czterech stanów pokazuje widok ogólny w prawym sidebarze (gdy nie ma zaznaczenia). Tekst wpisów w komórkach pozostaje w kolorze motywu – kolor niesie tło komórki i etykieta w szczegółach.

## 3. Widoczność kolumn

Trzy mechanizmy, trzy różne miejsca zapisu:

| Co ukrywasz | Gdzie zapis | Efekt |
|---|---|---|
| Cała kolumna (Arc/Subplot/Mechanic) | `plotgrid_hidden_columns` w pliku książki | znika ze wszystkich zakładek i z listy w „Widoczność kolumn" |
| Tajemnice | `plotgrid_hidden_secrets: true` w pliku książki | znika kolumna sekretów w macierzy i zakładka Secrets pokazuje komunikat |
| Jedna podkolumna | `hidden_subcolumns` w pliku właściciela (Arc/Subplot/Mechanic) | znika z siatki, wartości w beatach zostają; przywrócenie dostępne z menu nagłówka kolumny |

Nie trzymamy tego w pamięci ani w `localStorage` – po restarcie Obsidiana widoczność się zachowuje.

## 4. Decyzje

Dziennik decyzji (`Class: Decision`) ma własny status:

| Status w pliku | Etykieta w widoku |
|---|---|
| `OTWARTE` | OTWARTE |
| `CZĘŚCIOWO` | CZĘŚCIOWO |
| `ROZSTRZYGNIĘTE` | ROZSTRZYGNIĘTE |

Zależności:

- `ZalezyOd` – lista **id decyzji**; chip jest klikalny i otwiera formularz tej decyzji,
- `Odblokowuje` – tekst opisujący beaty, obszary albo elementy, które odblokowuje,
- decyzja jest oznaczona jako **zablokowana**, jeśli choć jedna z jej zależności nie jest `ROZSTRZYGNIĘTE`,
- `Zastępuje` przechowuje id poprzedniej decyzji; pełna historia z datami zostaje w `Rozstrzygniecie`.

## 5. Walidacja siatki

`PlotGridValidator` sprawdza m.in.:

- sekret wskazany w beacie, ale bez pliku `Class: Secret`,
- `reveal_target` nie wskazujący na istniejący beat,
- sekret bez odsłony pełnej, odsłonę pełną bez wcześniejszego zasiewu, wiele odsłon pełnych w jednym beacie,
- pustą kolumnę/podkolumnę, nieznany klucz komórki, niezgodne pole `Subplot` w scenie,
- beaty bez `StoryTension`.

Wynik jest w widoku ogólnym sidebara. Reguła „Class: Test jest pomijany" jest realizowana na poziomie readera i **nie jest raportowana jako zielony test**.

## 6. Czego nie próbować

- Nie wpisuj poziomu pewności do treści wpisu (np. `[PEWNE] ...`) – użyj listy `_stan`.
- Nie zmieniaj nazwy podkolumny bezpośrednio w pliku, jeśli w beatach są już wpisy – użyj menu wtyczki, które przepisze klucze i zrobi kopie zapasowe.
- Nie ustawiaj `active: true` w kilku plikach książek – aktywacja jednej zdejmuje znacznik z pozostałych.
- Nie twórz własnych pól `Class: Book` bez wpisu w `BOOK_CONFIG_KEYS` w `bookSetupLogic.ts` – populate/edit książki usunie nieznane klucze konfiguracji.
