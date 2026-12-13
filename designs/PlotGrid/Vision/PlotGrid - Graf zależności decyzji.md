---
file_type: Vision
obszar: writing
status: pomysł
priorytet: średni
tags: [plotgrid, decyzje]
last_updated: 2026-12-12
---

## Pomysł / cel

Zrobić z listy decyzji graf, po którym widać, co można rozstrzygać teraz, a co czeka na inne decyzje.

## Jak ma działać (docelowo)

- `zalezy_od`, `odblokowuje` i `zastepuje` jako listy id; wolny tekst w `odblokowuje` migrowany parserem („#12”, „D12”) z podglądem, resztą zostaje w nowym polu `odblokowuje_opis`.
- Odwrotne pole `zastapione_przez` liczone, nie zapisywane; zastąpiona decyzja domyślnie ukryta (filtr już istnieje).
- Walidacje: odwołanie do nieistniejącego id, cykl zależności, decyzja rozstrzygnięta zależna od otwartej, otwarta decyzja z rozstrzygniętymi zależnymi.
- Filtr „Do rozstrzygnięcia teraz”: otwarte decyzje, których wszystkie zależności są rozstrzygnięte.
- Opcjonalne pole `dotyczy_beatow` (nazwy beatów) i link z szuflady beatu do związanych decyzji.
- Data decyzji (`data`, ISO) ustawiana przy zmianie statusu na rozstrzygnięte.
- Kryteria akceptacji: 47 decyzji z arkusza ładuje się bez ostrzeżeń o brakujących id; cykl A→B→A jest zgłoszony.

## Kontekst

W arkuszu zależności to ciągi typu „1, 3”, a „Odblokowuje” to zdanie. Import zachował je jako listę z jednym elementem tekstowym.
