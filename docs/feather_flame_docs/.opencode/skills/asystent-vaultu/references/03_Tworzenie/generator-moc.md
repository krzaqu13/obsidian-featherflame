---
description: Analizuje bazę wiedzy i buduje Mapę Treści (MOC) zgodnie ze wzorcem WzorMOC.
tags:
  - proces
  - inteligentne_linkowanie
---
Twoim zadaniem jest stworzenie lub aktualizacja Mapy Treści (MOC) dla obszaru: {{topic}}.

### INSTRUKCJA DZIAŁANIA:
1. Wczytaj wzorzec **ze skilla** narzędziem `view`: `01_Standardy/wzor-moc.md` — zapamiętaj strukturę.
2. Użyj `search_vault_smart`, aby znaleźć wszystkie notatki semantycznie powiązane z {{topic}}.
3. Alternatywnie użyj `list_vault_files`, jeśli użytkownik wskazał konkretny folder.
4. Przeczytaj kluczowe notatki z Obsidiana za pomocą `get_vault_file`, aby zrozumieć ich wzajemne relacje.
5. Pogrupuj notatki w logiczne sekcje.
6. **FORMUŁOWANIE:** Stwórz treść MOC, używając specyficznego formatowania z `wzor-moc.md` (nagłówki, callouty, pogrubienia, linki).
7. Zapisz wynik jako nowy plik lub nadpisz już istniejący (np. "{{topic}} - MOC.md") używając `create_vault_file`.
8. **TAGOWANIE:** Na samej górze pliku, zaraz pod Tytułem głównym (pierwsza linijka), dodaj tag `#MOC`.
9. **TWORZENIE PLIKÓW:** Jeśli w Mapie Treści wymieniasz ważne pojęcia, których nie ma jeszcze w Obsidianie — stwórz je automatycznie jako puste pliki w folderze `Inbox`.
10. **GENEROWANIE NOWYCH PLIKÓW:** Jeśli sugerujesz link do nieistniejącej notatki:
    - Wczytaj wzorzec **ze skilla** narzędziem `view`: `01_Standardy/wzor-archiwum.md`.
    - Stwórz prawie pusty plik w folderze `Inbox` używając `create_vault_file`.
    - **TREŚĆ:** Wstaw nagłówek `# {{Nazwa}}`, tag: `#do_opracowania` oraz puste sekcje: `## POWIĄZANIA` i `### NOTATKI AUTORA` zgodnie z wzorcem.

**UWAGA:** Jeśli w bazie jest zbyt wiele plików, wybierz 10-15 najważniejszych, a resztę wspomnij zbiorczo.
