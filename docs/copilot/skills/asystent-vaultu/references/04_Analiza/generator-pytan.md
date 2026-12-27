---
description: "Analizuje notatkę i generuje krytyczne pytania w formie Calloutów, aby pogłębić zrozumienie tematu."
tags: ["analiza", "nauka", "pytania"]
---
Twoim zadaniem jest pogłębienie treści notatki: {{target_file}}.

### PROCES:
1. Pobierz treść notatki za pomocą `get_vault_file`.
2. Przeanalizuj kluczowe tezy, fakty i luki w przedstawionej informacji.
3. Wygeneruj 3-5 pytań, które zmuszają do krytycznego myślenia lub poszukania dodatkowych źródeł.
4. **FORMATOWANIE:**
    - Na początku notatki dodaj tag: `#DoPracy`
    - Użyj specjalnego Calloutu `> [!question] Pytania do analizy`.
    - Każde pytanie powinno być sformatowane jako element listy z prefixem `!` (zgodnie z Twoim wzorcem dla rzeczy do dopracowania).
5. Dopisz tę sekcję na początku pliku {{target_file}} (zaraz pod nagłówkiem głównym), używając `patch_vault_file`.

**STYL:** Pytania powinny być konkretne i odnosić się bezpośrednio do treści notatki.
