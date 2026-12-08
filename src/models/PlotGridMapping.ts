import type { SecretEventKind } from './Secret';

/**
 * Mapowanie dowolnego pola frontmattera beatu na element PlotGridu.
 *
 * Źródłem prawdy są pliki użytkownika — nie narzucamy nazw kluczy. Użytkownik
 * wskazuje pole (`pole`) i mówi, gdzie ma trafić jego wartość (`cel`).
 */
export type PlotGridMappingType = 'cell' | 'secret' | 'attribute' | 'ignore';

/** Typ kolumny, gdy `cel` nie ma jeszcze prefiksu. */
export type PlotGridColumnType = 'arc' | 'subplot' | 'mechanic';

/** Sposób interpretacji wielolinijkowego tekstu przy mapowaniu na komórkę. */
export type PlotGridTextMode = 'lines' | 'block';

export interface PlotGridFieldMapping {
	/** Klucz frontmattera w plikach Beat (źródło danych). */
	pole: string;
	/** Co robimy z wartością: komórka, zdarzenie sekretu, atrybut beatu albo pomijamy. */
	typ: PlotGridMappingType;
	/**
	 * Cel. Dla `cell`: pełny klucz komórki (`arc_merharin`, `mechanic_izolacja`)
	 * albo sam id kolumny — wtedy używany jest `kolumna`. Dla `secret`: id sekretu.
	 * Dla `attribute`: identyfikator/etykieta atrybutu (domyślnie jak `pole`).
	 */
	cel: string;
	/** Opcjonalna podkolumna — doklejana do klucza komórki jako `_<nazwa>`. */
	podkolumna?: string;
	/** Prefiks kolumny, gdy `cel` nie zawiera prefiksu. Domyślnie `mechanic`. */
	kolumna?: PlotGridColumnType;
	/** Rodzaj zdarzenia sekretu — wymagany, gdy `typ: 'secret'`. */
	zdarzenie?: SecretEventKind;
	/** Etykieta wyświetlana w edytorze mapowań, tabeli Beats i inspektorze. */
	etykieta?: string;
	/** `'lines'` rozbija po nowej linii na osobne wpisy; `'block'` zachowuje jeden wpis. */
	trybTekstu?: PlotGridTextMode;
	/** Dla `typ: 'attribute'`: czy pokazywać jako kolumnę w tabeli `Beats` (domyślnie true). */
	pokazWTabeli?: boolean;
}

/** Konfiguracja odczytu przekazywana do `PlotGridReader`. */
export interface PlotGridReaderOptions {
	/** Foldery ról z pliku książki (`folder_<rola>`) jako ścieżki względne roota. */
	folders?: Partial<Record<string, string[]>>;
	/** Mapowanie pól systemowych (z `field_map_<Pole>`) na klucze użytkownika. */
	systemFieldMap?: Record<string, string>;
	/** Mapowania pól beatu na komórki, atrybuty i sekrety. */
	fieldMappings?: PlotGridFieldMapping[];
}

/** Klucze frontmattera beatu, których nie proponujemy do mapowania. */
export const BEAT_STRUCTURAL_KEYS = new Set([
	'class', 'title', 'name', 'order', 'act', 'range', 'purpose',
	'storytension', 'storypacing', 'pov', 'stawka', 'stan', 'status',
	'secret_seed', 'secret_partial', 'secret_reveal', 'secret_undermine',
	'sekret_zasiew', 'sekret_czesciowo', 'sekret_pelne', 'sekret_podwazenie',
]);
