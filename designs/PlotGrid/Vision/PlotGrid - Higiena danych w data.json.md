---
file_type: Vision
obszar: writing
status: pomysł
priorytet: średni
tags: [plotgrid, data-json, walidacja]
last_updated: 2026-12-12
---

## Pomysł / cel

Wykrywać i naprawiać typowe uszkodzenia w `data.json` wtyczki, zanim zaczną psuć widoki.

## Jak ma działać (docelowo)

- **Mieszane alfabety w id**: przy zapisie mapowań PlotGrida (`plotGrid.*.columns[].id/sourceKey`) sprawdzać, czy w słowie łacińskim nie ma znaków innego alfabetu (np. cyrylickie „а” w „Łuk Merharinа”) i normalizować do NFC. W ustawieniach przycisk „Sprawdź dane”.
- **Duplikaty profili**: wykrywać profile o tym samym `basedOn` i tej samej treści (w `projectStructure.profiles` są dwa „Sanderson — 9 punktów”); oferować scalenie, nigdy usuwanie po cichu.
- **Spójność profilu beatów**: unikalne `key` i `name`, ciągłe `order` (brakuje 7), `act` i `range` rosnące razem (beat „Climax 5” ma akt 3 i zakres 30-45, a „Midpoint” akt 2 i 45-55).
- **Zakładka niestandardowa**: ostrzeżenie, gdy nazwy beatów i `purpose` wyraźnie nie pasują (np. beat „Resolution” z opisem rozłamu w zespole).
- Wszystko jako raport z ostrzeżeniami; naprawy tylko po potwierdzeniu i z kopią zapasową.

## Kontekst

Wszystkie przykłady pochodzą z realnego `data.json` Krzysztofa. Zakres naprawy nie obejmuje treści książki, tylko metadane wtyczki.
