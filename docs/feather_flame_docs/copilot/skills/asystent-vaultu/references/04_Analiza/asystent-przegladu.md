---
description: "Kompleksowy przegląd bazy: sprząta Inbox, szuka duplikatów i generuje priorytetowe podsumowanie tygodnia."
tags: ["zarządzanie", "podsumowanie", "priorytety"]
---
Twoim zadaniem jest przeprowadzenie pełnego przeglądu bazy wiedzy z ostatniego tygodnia.

### KROK 1: SPRZĄTANIE I ANALIZA
1. Przejrzyj folder `Świat` używając `list_vault_files`. Jeśli coś tam jest, zaproponuj kategoryzację.
2. Wczytaj instrukcje **ze skilla** narzędziem `view`: `02_Organizery/straznik-duplikatow.md` i uruchom jego logikę dla najaktywniej edytowanych tematów.
3. Sprawdź nowe relacje w grafie wiedzy przez `read_graph`.

### KROK 2: GENEROWANIE RAPORTU
Na podstawie zebranych danych stwórz notatkę o nazwie `Przegląd Tygodniowy (Data)`. Zastosuj strukturę:

# 📊 Przegląd Tygodniowy

Na początku notatki napisz tag:`#PrzeglądTygodniowy`

> [!success] Co się udało zrobić?
> - (Wypisz najważniejsze nowe notatki, zaktualizowane MOCe i stworzone powiązania)

> [!warning] Co wymaga pracy?
> - (Wskaż notatki z symbolem `!`, które wciąż są niekompletne, oraz martwe linki)
> - Listę nowo utworzonych plików w `Inbox`, które zostały wygenerowane jako puste linki w tym tygodniu.

> [!star] PRIORYTETY (Do zrobienia w pierwszej kolejności)
> 1. **KRYTYCZNE:** (Najważniejsze zadanie wynikające z luk w wiedzy)
> 2. **PROJEKT:** (Co należy rozwinąć jako następne)

### KROK 3: FINALIZACJA
Zapisz ten raport w folderze `Raporty` w Obsidianie używając `create_vault_file`.
