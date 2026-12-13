import type { EntryConfidence } from './EntryConfidence';

export type BeatStan = 'zatw' | 'prop' | 'otwarte';

export type BeatSectionIssueKind =
	| 'unclosed-start'
	| 'orphan-end'
	| 'duplicate-section'
	| 'unknown-status-prefix';

export interface BeatSectionIssue {
	kind: BeatSectionIssueKind;
	sectionId: string;
	line: number;
	detail: string;
}

export interface BeatMappedAttribute {
	/** Etykieta kolumny/atrybutu (np. „Faza / Lokacja"). */
	label: string;
	/** Surowy tekst wartości z frontmattera. */
	value: string;
	/** Klucz źródłowy w frontmatterze beatu (do zapisu inline). */
	sourceKey: string;
	/** Czy wyświetlać jako osobną kolumnę w tabeli `Beats`. */
	showInTable: boolean;
}

export interface Beat {
	/** Pełna ścieżka pliku w vaulcie. */
	filePath: string;
	/** Wyświetlana nazwa (basename lub pole title/name z FM). */
	name: string;
	/** Akt (pole Act w FM). */
	act: number;
	/** Kolejność w ramach aktu (pole Order). */
	order: number;
	/** Zakres procentowy napięcia, np. "0-8" (pole Range). */
	range?: string;
	/** Cel narracyjny beatu (pole Purpose / Opis). */
	purpose?: string;
	/** Napięcie narracyjne 1–10 (pole StoryTension). */
	tension?: number;
	/** Tempo narracyjne 1–10 (pole StoryPacing). */
	pacing?: number;
	/** Alias linka do postaci POV, np. "Merharin". */
	pov?: string;
	/** Stawka 0–5. */
	stawka?: number;
	/** Stan beatu (stary klucz polski). Domyślnie 'otwarte'. */
	stan: BeatStan;
	/** Status beatu: 'approved' | 'proposed' | 'open' lub polskie 'pewne'/'częściowo'/'robocze'/'puste'. */
	status?: string;
	/**
	 * Zdarzenia sekretów — klucze `secret_seed` / `secret_partial` /
	 * `secret_reveal` / `secret_undermine` z frontmattera (lub stare polskie
	 * aliasy `sekret_zasiew` itd.). Każda tablica zawiera id sekretów
	 * (basename pliku Sekretu), wyodrębniony z linku [[Sekrety/S1|S1]] → "S1".
	 */
	sekretZasiew: string[];
	sekretCzesciowo: string[];
	sekretPelne: string[];
	sekretPodwazenie: string[];
	/**
	 * Komórki siatki z sekcji w treści beatu (oraz fallback z frontmattera przed migracją).
	 * Klucz = `<kind>_<ownerId>[_<subSlug>]`.
	 */
	cells: Record<string, string[]>;
	/** Poziomy pewności wpisów, klucz wg `cells`. */
	entryStatuses: Record<string, EntryConfidence[]>;
	/** Identyfikatory sekcji obecnych w treści notatki (markery firefly:section). */
	bodySectionIds?: string[];
	/** Problemy składniowe wykryte podczas parsowania sekcji w treści beatu. */
	sectionIssues?: BeatSectionIssue[];
	/** Pozostałości starego formatu we frontmatterze (`arc_*`, `subplot_*`, `mechanic_*`, `kom_*`, `*_stan`). */
	legacyCellKeys?: string[];
	/** Wartości legacy zachowane osobno, aby migracja nie zgubiła ich przy nakładaniu na treść beatu. */
	legacyCells?: Record<string, string[]>;
	legacyEntryStatuses?: Record<string, EntryConfidence[]>;
	/** Atrybuty wiersza beatu zmapowane przez `plotgrid_field_map` (`typ: 'attribute'`). */
	mappedAttributes?: Record<string, BeatMappedAttribute>;
	/** Dodatkowe pola frontmattera nieobsługiwane wbudowanie (do wglądu w inspektorze). */
	extraFields?: Record<string, string>;
}
