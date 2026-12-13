---
file_type: Vision
obszar: writing
status: pomysł
priorytet: niski
tags: [plotgrid, beaty, numeracja]
last_updated: 2026-12-12
---

## Pomysł / cel

Numer w nazwie beatu (0.01, 4.01, 12.01) ma być wyliczany, nie ręcznie wpisywany, żeby dodanie prologu lub zmiana akcji nie wymagały przemianowania wszystkiego.

## Jak ma działać (docelowo)

- `title` beatu jest nazwą bez numeru; numer jest etykietą wyświetlaną w siatce, w Przeglądzie i w szufladzie.
- Wzorzec etykiety w profilu struktury (`beatPattern`, np. `{order} {name}`), z opcją numeracji opartej na aktach (`{akt}.{nr}`).
- Polecenie „Przelicz numerację” **nie zmienia nazw plików**, tylko etykiety; zmiana nazwy pliku jest osobną, potwierdzaną operacją, bo psuje linki.
- Do rozstrzygnięcia: czy numery mają być też w nazwie pliku (sortowanie w eksploratorze), czy wystarczy `Order`.

## Kontekst

Arkusz sam zaznacza, że numery wymagają przeliczenia po dodaniu prologu. Profil ma już `naming.beatPattern` i `orderPadding`.
