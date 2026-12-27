---
description: "Wyszukuje powtarzające się terminy w folderze i wyciąga je do nowych notatek w Inbox."
tags: ["refaktoryzacja", "porządek", "ekstrakcja"]
---
Przeanalizuj folder {{target_folder}} w poszukiwaniu powtarzających się kluczowych pojęć i zamień je na aktywne linki.

### KROK 1: IDENTYFIKACJA TERMINÓW
1. Przeczytaj pliki z {{target_folder}} przez `get_vault_file`.
2. Znajdź terminy (2-4 słowa), które:
   - Pojawiają się w co najmniej 2 różnych plikach.
   - Nie są jeszcze linkami (nie są w nawiasach `[[ ]]`).
   - Brzmią jak nazwy własne, przedmioty, postacie lub ważne zjawiska.

### KROK 2: TWORZENIE NOWYCH NOTATEK
Dla każdego nowo odkrytego terminu:
1. Sprawdź, czy notatka o tej nazwie istnieje (użyj `search_vault_simple`). Jeśli nie:
   - Wczytaj wzorzec **ze skilla** narzędziem `view`: `01_Standardy/wzor-archiwum.md`.
   - Stwórz nową notatkę w `Inbox` zgodnie z tym wzorcem przez `create_vault_file`.
   - Dodaj tag `#do_opracowania` i w sekcji `## POWIĄZANIA` wskaż pliki źródłowe.

### KROK 3: AUTOMATYCZNE LINKOWANIE (Refaktoryzacja)
1. Wróć do plików w folderze {{target_folder}}, w których znalazłeś dany termin.
2. Użyj narzędzia `patch_vault_file`, aby zamienić każde wystąpienie czystego tekstu na link `[[Termin]]`.
3. **Zasada:** Linkuj tylko pierwsze wystąpienie terminu w danej notatce, aby uniknąć przeładowania (tzw. over-linking).

### KROK 4: RAPORT ZMIAN
Na koniec wygeneruj raport w formie tabeli:
- **Termin** | **Liczba stworzonych linków** | **Nowa notatka w folderze Inbox (Tak/Nie)**
