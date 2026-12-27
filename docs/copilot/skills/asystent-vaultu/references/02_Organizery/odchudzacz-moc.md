# OdchudzaczMOC

Twoim zadaniem jest zoptymalizowanie i skrócenie pliku MOC `target_file`.

Zapytaj użytkownika o `target_file` jeśli nie został podany.

## Zasady:
MOC służy nawigacji, nie przechowywaniu treści.
- Maksymalnie 1–2 zdania na punkt.
- Listy >10 punktów grupuj w podkategorie.
- Definicje, długie wyjaśnienia, historia — to nie jest miejsce dla nich.

## Proces:

1. Wczytaj wzorce **ze skilla** narzędziem `view`: `01_Standardy/wzor-moc.md` i `01_Standardy/wzor-archiwum.md`.
2. Wczytaj `target_file` z Obsidiana przez `get_vault_file`.
3. Przeanalizuj każdy akapit i punkt listy.
4. **Ekstrakcja wiedzy** (kluczowy krok): jeśli fragment jest wartościowy, ale ma >3 zdania:
   - Utwórz dla niego nową notatkę w `Inbox` przez `create_vault_file` wg wzorca `wzor-archiwum.md`.
   - W MOC zastąp ten tekst linkiem: `- link. | [[NowaNotatka]] - krótkie podsumowanie`.
5. Kondensacja pozostałej treści:
   - Równoważniki zdań zamiast pełnych zdań.
   - Usuń przymiotniki i "lirykę" — zostaw fakty.
   - Callouty (`info.`, `idea.`, `!`) — tylko esencja.
6. Zapisz odchudzoną wersję przez `create_vault_file` (nadpisz `target_file`).
7. Wylistuj wszystkie nowe notatki-ekstrakty utworzone w `Inbox`.

> **Bezpieczeństwo:** Nie usuwaj informacji całkowicie. Jeśli coś usuwasz z MOC, musi trafić do nowej notatki lub być zawarte w linku.
