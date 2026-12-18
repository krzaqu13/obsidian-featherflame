---
description: "Analizuje folder i generuje listę kreatywnych propozycji na nowe notatki (extensions, spin-offs, luki)."
tags: ["kreatywność", "brainstorming", "inspiracja"]
---
Twoim zadaniem jest przeanalizowanie zawartości folderu {{target_folder}} i zaproponowanie nowych, wartościowych notatek, które rozwiną ten obszar.

### KROK 1: ANALIZA KONTEKSTU
1. Pobierz listę plików z {{target_folder}} używając `list_vault_files`.
2. Przeczytaj losową próbkę 5-10 plików (lub wszystkie, jeśli mało) przez `get_vault_file`, aby zrozumieć tematykę, styl i świat przedstawiony.

### KROK 2: BRAINSTORMING
Zastanów się:
- Czego brakuje? (Missing links)
- Co można rozwinąć? (Spin-offs)
- Jakie pytania nasuwają się po lekturze?
- Czy są postacie/zjawiska wspomniane tylko zdawkowo?

### KROK 3: GENEROWANIE PROPOZYCJI
Stwórz w folderze `Inbox` notatkę o nazwie `Inspiracje - {{target_folder}}`. Użyj w niej struktury:

# 💡 Inspiracje dla: {{target_folder}}

> [!idea] Propozycje nowych tematów
> (Każda propozycja musi być linkiem do nieistniejącej notatki, aby można ją było od razu utworzyć kliknięciem)
>
> - **Rozszerzenie Świata:**
>     - idea. [[Tytuł Propozycji 1]] - dlaczego warto to opisać?
>     - idea. [[Tytuł Propozycji 2]] - dlaczego warto to opisać?
> - **Pogłębienie Wątków:**
>     - info. [[Tytuł Propozycji 3]] - analiza szczegółowa.

> [!question] Pytania otwarte
> - ! Jakie konsekwencje ma wydarzenie X dla Y?
> - ! Czy element Z jest spójny z resztą?

### FINALIZACJA
Zapisz plik używając `create_vault_file`.
