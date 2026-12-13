---
file_type: Vision
obszar: writing
status: pomysł
priorytet: wysoki
tags: [plotgrid, beaty, sekcje]
last_updated: 2026-12-12
---

## Pomysł / cel

Otwarcie pliku beatu nie powinno go zmieniać. Dziś `handleBeatFileOpen` woła `fillMissingSections` i dopisuje do treści puste sekcje wszystkich kolumn i podkolumn (także ukrytych).

## Jak ma działać (docelowo)

- Otwarcie beatu jest operacją tylko do odczytu.
- Sekcja powstaje leniwie: przy pierwszym wpisie w komórce (zapis z szuflady) albo gdy użytkownik uruchomi polecenie „Uzupełnij sekcje beatu”.
- Polecenie pokazuje przed zapisem, ile sekcji doda w ilu beatach, i tworzy kopię zapasową jak „Napraw strukturę”.
- Ustawienie „Uzupełniaj sekcje przy otwarciu beatu” jest domyślnie wyłączone; po włączeniu zachowanie jak dziś.
- Brak sekcji w walidacji ma poziom `info`, nie `warn`. Brak sekcji i pusta sekcja są dla siatki tym samym.
- Kryteria akceptacji: otwarcie 12 beatów nie zmienia żadnego pliku (data modyfikacji i zawartość); komórka bez sekcji renderuje się jak pusta i zapisuje poprawnie przy pierwszym wpisie.

## Kontekst

Plugin ma już `createIfEmpty: false` w funkcji zapisu sekcji, więc lazy-tworzenie jest w zasięgu. Samo-modyfikowanie plików przy otwarciu psuje synchronizację, diffy w git i historię plików. Wiąże się z [[PlotGrid - Aspekt łuku a podkolumna]].
