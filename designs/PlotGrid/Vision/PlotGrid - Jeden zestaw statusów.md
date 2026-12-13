---
file_type: Vision
obszar: writing
status: pomysł
priorytet: średni
tags: [plotgrid, statusy, model-danych]
last_updated: 2026-12-12
---

## Pomysł / cel

Zastąpić trzy skale pewności jedną, żeby nie trzeba było trzymać równoległych pól (`StatusZrodla` obok `stan`).

## Jak ma działać (docelowo)

- Kanoniczna skala: **pewne / częściowo / robocze / puste** (znaczniki wpisu `P`, `CZ`, `R`, `?`).
- `stan` beatu (`zatw` / `prop` / `otwarte`) jest aliasem: `zatw` = pewne, `prop` = robocze, `otwarte` = puste. Czytany nadal, zapisywany nie.
- Status beatu domyślnie **wynika z wpisów**: kolor i status komórki to najmniej pewny wpis (zgodnie z obecną regułą), a beatu najmniej pewna komórka. Ręczne pole `stan` działa jako nadpisanie.
- `StatusZrodla` w postaciach i sekretach czytany jako ten sam zestaw, bez wielkości liter i z polskimi znakami (`CZĘŚCIOWO`, `czesciowo`).
- Kryteria akceptacji: beat z samymi wpisami `(P)` jest „pewny” bez ustawiania `stan`; stare pliki z `stan: prop` pokazują się tak samo jak dotąd.

## Kontekst

Przy imporcie arkusza trzeba było mapować cztery statusy na trzy i zachować dokładny status w dodatkowym polu. Powiązane z decyzją o kolorze komórki wg najmniej pewnego wpisu.
