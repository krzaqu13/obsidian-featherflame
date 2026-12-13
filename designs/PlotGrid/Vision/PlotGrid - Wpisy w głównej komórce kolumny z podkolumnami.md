---
file_type: Vision
obszar: writing
status: pomysł
priorytet: średni
tags: [plotgrid, podkolumny, komorki]
last_updated: 2026-12-12
---

## Pomysł / cel

Uporządkować, co się dzieje z wpisem, który leży w sekcji głównej kolumny (`arc_x`), gdy kolumna ma podkolumny (`arc_x_slug`).

## Jak ma działać (docelowo)

- Kolumna może mieć opcjonalną **podkolumnę domyślną** (`podkolumna_domyslna: slug`). Nowe wpisy z szuflady kolumny trafiają do niej.
- Kolumna z jedną podkolumną: podkolumna jest domyślną automatycznie, a nagłówek podkolumny w siatce jest ukryty.
- Wpisy z sekcji głównej widać w „(bez podkolumny)”; w szufladzie kolumny przycisk „Przenieś wszystkie do podkolumny…” (podgląd, kopia zapasowa) korzysta z istniejącego mechanizmu `moveUnassignedFromBeats`.
- Walidacja nie ostrzega o sekcji głównej, jeśli ma wpisy i istnieje podkolumna domyślna.
- Kryteria akceptacji: arc z jedną podkolumną wygląda w siatce jak kolumna bez podkolumn; masowe przeniesienie nie gubi ani nie dubluje wpisów.

## Kontekst

W moim imporcie arkusza kolumna „Wpływ na łuk” musiała zostać podkolumną tylko dlatego, że łuk ma podkolumny. Powiązane z [[PlotGrid - Aspekt łuku a podkolumna]].
