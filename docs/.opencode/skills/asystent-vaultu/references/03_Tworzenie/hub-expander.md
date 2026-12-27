---
description: Wypełnia wskazane notatki ogólnym, wysokopoziomowym opisem.
tags:
  - ekspansja
  - synteza
  - zarządzanie-wiedzą
---
Twoim zadaniem jest zamienienie wskazanych plików w KRÓTKIE przejrzyste notatki WPROWADZAJĄCE. To nie mają być kolejne MOC, tylko krótkie notatki.

### KROK 1: ZBIERANIE KONTEKSTU
1. Przeczytaj wszystkie wzmianki o tym temacie w innych plikach za pomocą `search_vault_smart`.
2. Zidentyfikuj główny nurt tematyczny – o czym najczęściej piszesz w kontekście tego pojęcia?

### KROK 2: GENEROWANIE TREŚCI (OGÓLNEJ)
Wczytaj wzorzec **ze skilla** narzędziem `view`: `01_Standardy/wzor-archiwum.md`, następnie stwórz treść stosując zasadę **"szerokiego pędzla"**:
- **Definicja:** Jedno, jasne zdanie tłumaczące pojęcie.
- **Opis:** Skup się na fundamentach. Unikaj dat, nazwisk i technicznych detali, chyba że są absolutnie kluczowe. Opis ma dawać "obraz całości".
- **Callouty:**
    - `> [!info] Kluczowe aspekty` - wymień 3-5 najważniejszych filarów tego tematu.
- **Długość:** Notatka powinna być zwięzła (maksymalnie 2-3 krótkie akapity).

### KROK 3: AKTUALIZACJA
1. Nadpisz plik używając `create_vault_file`.
2. Usuń tag: `#do_opracowania` a dodaj tag: `#do_przejrzenia`.
3. Dodaj: Status:
  - Actualized
  - Poprawki
4. Dodaj linki do 3-5 najważniejszych plików źródłowych w sekcji `## POWIĄZANIA`.

**STYL:** Pisz jak autor encyklopedii dla osób początkujących. Twoim celem jest stworzenie solidnej (ale krótkiej) "bazy wypadowej" dla dalszych notatek.
