---
file_type: Vision
obszar: writing
status: pomysł
priorytet: średni
tags: [plotgrid, sekrety, odslony]
last_updated: 2026-12-12
---

## Pomysł / cel

Zamienić tekstowe pole `Beat` w sekretach („Hook, Calling, 8.01–12.01”) na powiązanie, które wtyczka rozumie, i pokazać drabinę odsłon.

## Jak ma działać (docelowo)

- Szuflada sekretu ma przycisk „Powiąż z beatami”. Wtyczka parsuje pole `Beat` (nazwy beatów lub ich fragment po numerze, zakresy numerów) i **proponuje** listę beatów. Nic nie jest zapisywane bez zatwierdzenia.
- Zatwierdzone powiązanie ustawia `reveal_target` oraz znaczniki zasiewu / częściowo / pełna w beatach (istniejące pola `sekret_*`).
- Widok „Drabina odsłon”: wiersze to etapy odsłon (1-6, Zasada, Ramy), kolumny to beaty, w komórce znacznik S/P/R/U.
- Walidacja: sekret bez beatu odsłony, beat odsłony bez zasiewu (gdy `zasiew_wymagany: tak`).
- Kryteria akceptacji: sekret z polem „Hook, Calling” daje propozycję dwóch beatów; odrzucenie propozycji nie zmienia plików.

## Kontekst

W arkuszu ta kolumna miała tylko wartość informacyjną, więc import zostawił ją jako tekst. Powiązane z [[PlotGrid - Jeden zestaw statusów]].
