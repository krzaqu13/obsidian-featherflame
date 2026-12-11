import type { EntryConfidence } from './EntryConfidence';

/**
 * Character — postać / grupa z arkusza Obsada.
 * Plik w folderze Postacie/ z Class: Character.
 */
export interface Character {
	/** Pełna ścieżka pliku w vaulcie. */
	filePath: string;
	/** Id postaci (z pola `id` albo znormalizowany basename). */
	id: string;
	/** Wyświetlana nazwa postaci (pole `name` lub basename). */
	name: string;
	/** Zatwierdzone lub robocze fakty o postaci (pole `PewneFakty`). */
	pewneFakty?: string;
	/** Lista otwartych pytań / braków [?] (pole `DoWymyslenia`). */
	doWymyslenia?: string;
	/** Poziom pewności źródła (pole `StatusZrodla`: PEWNE/CZĘŚCIOWO/ROBOCZE/PUSTE). */
	statusZrodla?: EntryConfidence;
	/** Role postaci w poszczególnych łukach (wszystkie klucze `RolaWLuku*`). */
	roleWLukach: Record<string, string>;
}
