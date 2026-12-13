export type ColumnStan = 'zatw' | 'prop' | 'otwarte';

/** Definicja podkolumny ze stałym slugiem i nazwą wyświetlaną. */
export interface SubcolumnDef {
	slug: string;
	label: string;
}

/** Poziom pewności i notatki przypisane do definicji podkolumny. */
export interface ArcDefinitionMeta {
	/** PEWNE | CZĘŚCIOWO | ROBOCZE | PUSTE (akceptowane też aliasy). */
	stan?: string;
	/** Otwarte pytanie / uwaga do definicji. */
	uwagi?: string;
}

/**
 * Arc — kolumna siatki powiązana z postacią.
 * Plik w folderze Arcy/ z Class: Arc.
 */
export interface Arc {
	/** Pełna ścieżka pliku w vaulcie. */
	filePath: string;
	/** Unikalny id (małe litery ASCII, bez _, wielowyrazowe łączone myślnikiem). */
	id: string;
	/** Wyświetlana nazwa kolumny i dopasowanie do pola Subplot w scenach. */
	nazwa: string;
	/** Alias linka do postaci właściciela, np. "Merharin". */
	owner?: string;
	/** Kolor kolumny w formacie #rrggbb. */
	kolor: string;
	/** Kolejność kolumny w siatce. */
	columnOrder: number;
	/**
	 * Lista nazw podkolumn w kolejności wyświetlania.
	 * Pusta lista = jedna komórka `arc_<id>` bez podkolumny.
	 */
	podkolumny: string[];
	/** Definicje podkolumn (`slug | Nazwa`) w kolejności wyświetlania. */
	subcolumns?: SubcolumnDef[];
	/** Podkolumny ukryte w siatce — wartości w beatach zostają nienaruszone. */
	hiddenPodkolumny?: string[];
	/** Slugi ukrytych podkolumn z pola `hidden_subcolumns`. */
	hiddenSubcolumnSlugs?: string[];
	/** Domyślna podkolumna dla wpisów dodawanych z poziomu całej kolumny. */
	defaultSubcolumnSlug?: string;
	stan: ColumnStan;
	/**
	 * Definicje podkolumn z sekcji ## Definicje pliku arcu.
	 * Klucz = nazwa podkolumny, wartość = tekst definicji.
	 */
	definitions: Record<string, string>;
	/** Status i uwagi definicji, indeksowane nazwą podkolumny. */
	definitionMeta?: Record<string, ArcDefinitionMeta>;
	/** Pewność każdego aspektu z mapy `aspekty_stan` (PEWNE/CZĘŚCIOWO/…). */
	aspektyStan?: Record<string, string>;
	/** Odbicie aspektu w łuku lustra (`lustro`). */
	lustro?: Record<string, string>;
	/** Otwarte pytania przy aspektach (`uwagi`). */
	uwagi?: Record<string, string>;

	// ── Atrybuty fundamentu postaci (z frontmattera pliku arcu) ──────────

	/** Duch — przeszłość kształtująca przekonania bohatera. */
	ghost?: string;
	/** Kłamstwo — fałszywe przekonanie bohatera o sobie/świecie. */
	lie?: string;
	/** Prawda — prawda, którą bohater musi odkryć. */
	truth?: string;
	/** Pragnienie — zewnętrzny cel bohatera. */
	want?: string;
	/** Potrzeba — wewnętrzna potrzeba, której bohater nie jest świadomy. */
	need?: string;
	/** Wady — cechy charakteru utrudniające osiągnięcie celu. */
	flaws?: string;
	/** Ograniczenia fizyczne/sytuacyjne — handicapy zewnętrzne. */
	handicaps?: string;
	/** Ograniczenia — granice, których bohater nie może przekroczyć. */
	limitations?: string;
}
