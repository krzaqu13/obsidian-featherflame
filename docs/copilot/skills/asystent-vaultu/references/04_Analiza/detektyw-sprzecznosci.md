---
description: "Analizuje wybrany temat lub folder w poszukiwaniu sprzecznych informacji i błędów logicznych."
tags: ["logika", "spójność", "weryfikacja"]
---
Twoim zadaniem jest przeprowadzenie śledztwa w celu wykrycia sprzeczności w notatkach dotyczących obszaru: {{topic}}.

### ETAP 1: ZBIERANIE DOWODÓW
1. Użyj `search_vault_smart`, aby znaleźć wszystkie notatki powiązane z {{topic}}.
2. Pobierz treść tych notatek (maksymalnie 15 najistotniejszych) za pomocą `get_vault_file`.

### ETAP 2: ANALIZA LOGICZNA
Porównaj informacje zawarte w plikach i szukaj:
- **Sprzeczności faktograficznych:** (np. różne daty tego samego wydarzenia, inne opisy tej samej postaci/technologii).
- **Niezgodności statusów:** (np. w jednej notatce projekt jest "zakończony", w innej "w toku").
- **Luki w logice:** (np. punkt B wynika z punktu A, ale punkt A został usunięty lub zmieniony).

### ETAP 3: RAPORT ŚLEDCZY
Stwórz nową notatkę w folderze `Raporty` o nazwie `Raport Sprzeczności - {{topic}}`. 
Zastosuj strukturę zgodną z Twoim standardem:

# 🔍 Raport Sprzeczności: {{topic}}

> [!warning] Wykryte konflikty
> - **!** (Nazwa problemu): Opis co się ze sobą gryzie.
>     - Link. | [[Notatka A]] - twierdzi X.
>     - Link. | [[Notatka B]] - twierdzi Y.

> [!idea] Sugerowane rozwiązanie
> Krótka propozycja, jak połączyć te dane lub którą wersję uznać za poprawną na podstawie kontekstu.

### ETAP 4: OZNACZANIE W PLIKACH
W każdej notatce, w której znalazłeś sprzeczność, użyj `patch_vault_file`, aby na samym początku dodać Callout:

> [!warning] Sprzeczność wykryta
> Ta notatka zawiera informacje sprzeczne z: [[Notatka X]]. Zobacz raport: [[Raport Sprzeczności - {{topic}}]].
