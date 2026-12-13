---
file_type: Vision
obszar: writing
status: pomysł
priorytet: wysoki
tags: [plotgrid, arci, podkolumny]
last_updated: 2026-12-12
---

## Pomysł / cel

Rozdzielić dwa pojęcia, które dziś są sklejone: **aspekt łuku** (definicja, status, uwagi, lustro w tabeli luster) i **podkolumna** (miejsce na wpisy w siatce beatów). Cel: łuk może mieć 20 aspektów i jedną podkolumnę, bez zalewania beatów pustymi sekcjami.

## Jak ma działać (docelowo)

- Podkolumna istnieje tylko wtedy, gdy jest wpisana w `podkolumny` w pliku łuku. Klucze definicji (`## Definicje` / `### Aspekt`, `definicje`), `aspekty_stan`, `uwagi` i `lustro` tworzą wyłącznie **aspekty**.
- Aspekt bez podkolumny jest widoczny w tabeli definicji i w widoku luster, ale nie ma sekcji w beatach.
- Jedyną drogą od aspektu do podkolumny jest istniejąca akcja „Dodaj jako podkolumnę” (`addAsSubcolumn`).
- Ukryta podkolumna (`hidden_subcolumns`) nadal ma swoje sekcje w beatach, ale nie jest wymagana przy uzupełnianiu (patrz [[PlotGrid - Brak zapisu przy otwarciu beatu]]).
- **Migracja** w „Napraw strukturę”, z podglądem: dla łuku bez `podkolumny`, ale z definicjami, wtyczka pokazuje „Dotąd N definicji było podkolumnami”. Dwie opcje: *zachowaj jako podkolumny* (domyślna, gdy któryś beat ma niepuste sekcje tych podkolumn) albo *zostaw jako aspekty*.
- Kryteria akceptacji: łuk z 19 definicjami i jedną podkolumną daje w beacie dokładnie jedną sekcję łuku; stary vault bez zmian w `podkolumny` zachowuje się jak dotąd, dopóki użytkownik nie zatwierdzi migracji.

## Kontekst

Znalezione przy przenoszeniu arkusza PlotGrid v.3.6 do wtyczki: w `parseArc`, gdy `podkolumny` jest puste, nazwy podkolumn są brane z kluczy definicji. Przy 19 aspektach i 12 beatach to ponad 200 pustych sekcji. Powiązane z zastrzeżeniem w notatce o podkolumnach (dane znikają lub się dublują). W wygenerowanym projekcie obejście to jedna podkolumna „Wpływ na łuk”.
