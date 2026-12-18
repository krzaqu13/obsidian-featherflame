---
description: Identyfikuje puste, ale często linkowane notatki (Huby)
tags:
  - automatyzacja
  - definicje
  - sprzątanie
---
Twoim zadaniem jest znalezienie "pustych serc" Twojego systemu wiedzy i zamienienie ich w KRÓTKIE przejrzyste notatki WPROWADZAJĄCE. To nie mają być kolejne MOC, tylko krótkie notatki.

### IDENTYFIKACJA HUBÓW

1. Przeskanuj vault (używając `list_vault_files`), aby znaleźć pliki:
   - Które mają tag `#do_opracowania`.
   - LUB które są niemal puste (poniżej 200 znaków).
2. Dla każdego kandydata sprawdź jego "ważność":
   - Użyj `search_vault_simple`, aby policzyć, ile razy tytuł tej notatki pojawia się w innych plikach jako link `[[ ]]`.
3. Wybierz do przetworzenia kilka notatek, które mają najwięcej powiązań (najwyższy priorytet).
4. Podaj listę takich notatek z kategoryzacją według kluczowości - TYLKO WYMIEŃ - nie rozpisuj się.
