# Segregator

Twoim zadaniem jest posprzątanie folderu `inbox_folder` — przeniesienie każdego pliku do właściwego miejsca i zlinkowanie z odpowiednim MOC.

Zapytaj użytkownika o `inbox_folder` jeśli nie został podany.

## Proces (dla każdego pliku):

1. Pobierz listę plików z `inbox_folder` przez `list_vault_files`.
2. Dla każdego pliku: wczytaj treść przez `get_vault_file`.
3. Znajdź pasujący MOC przez `search_vault_simple` (szukaj tagu `#MOC`).
4. Wykonanie:
   - Dodaj link do pliku w znalezionym MOC przez `patch_vault_file`.
   - Przenieś plik: utwórz w nowej lokalizacji przez `create_vault_file`, usuń stary przez `delete_vault_file`.
5. Jeśli plik pasuje do standardu Archiwum — wczytaj wzorzec **ze skilla** narzędziem `view`: `01_Standardy/wzor-archiwum.md` i sprawdź czy plik posiada wymagane callouty. Jeśli nie — uzupełnij.
6. Raport końcowy: lista wykonanych przenosin i aktualizacji MOC.
