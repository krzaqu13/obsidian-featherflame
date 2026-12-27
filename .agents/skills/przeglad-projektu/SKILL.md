---
name: przeglad-projektu
description: Okresowy przegląd FeatherFlame. Użyj, gdy użytkownik prosi o przegląd projektu lub porządki.
---

# Przegląd projektu

Użytkownik nie programuje: pisz po polsku, krótko i prostym językiem.
Jedno uruchomienie = jeden plik.

## 1. Stan repozytorium
- Sprawdź gałąź i `git status`. Przy niezapisanych zmianach zatrzymaj się i zapytaj.
- Nie usuwaj cudzych zmian ani stashy.

## 2. Przegląd (bez czytania całych plików)
- Uruchom `npm run gates` i `npm run review`.
- Pokaż do 5 największych plików i zaproponuj jeden do podziału: nazwa, liczba linii,
  proponowane nowe pliki, ryzyko.
- **Poczekaj na zgodę użytkownika.**

## 3. Podział
- Po zgodzie wykonaj `.agents/skills/podzial-plikow/SKILL.md`.
