/** Poziom pewności ustalenia — odpowiednik kolorów w arkuszu Legenda. */
export type EntryConfidence = 'pewne' | 'czesciowo' | 'robocze' | 'puste';

export const ENTRY_CONFIDENCE_ORDER: EntryConfidence[] = [
	'pewne', 'czesciowo', 'robocze', 'puste',
];

export const ENTRY_CONFIDENCE_LABELS: Record<EntryConfidence, string> = {
	pewne: 'PEWNE',
	czesciowo: 'CZĘŚCIOWO',
	robocze: 'ROBOCZE',
	puste: 'PUSTE',
};

export const ENTRY_CONFIDENCE_SHORT: Record<EntryConfidence, string> = {
	pewne: 'P',
	czesciowo: 'CZ',
	robocze: 'R',
	puste: '?',
};

/** Prefiks statusu wpisu w sekcji notatki beatu (wariant B — nawiasy okrągłe). */
export const ENTRY_STATUS_PREFIX: Record<EntryConfidence, string> = {
	pewne: '(P)',
	czesciowo: '(CZ)',
	robocze: '(R)',
	puste: '(?)',
};

const CODE_TO_CONFIDENCE: Record<string, EntryConfidence> = {
	P: 'pewne',
	CZ: 'czesciowo',
	R: 'robocze',
	'?': 'puste',
};

/** Rozpoznaje kod statusu z prefiksu `(P)`, `(CZ)`, `(R)` lub `(?)`. */
export function parseEntryStatusCode(code: string): EntryConfidence | undefined {
	return CODE_TO_CONFIDENCE[code.trim()];
}

const ALIASES: Record<string, EntryConfidence> = {
	pewne: 'pewne', pewny: 'pewne', approved: 'pewne', zatw: 'pewne', zielone: 'pewne',
	czesciowo: 'czesciowo', 'częściowo': 'czesciowo', partial: 'czesciowo', częściowy: 'czesciowo',
	robocze: 'robocze', roboczy: 'robocze', proposed: 'robocze', prop: 'robocze', żółte: 'robocze', zolte: 'robocze',
	puste: 'puste', pusty: 'puste', open: 'puste', otwarte: 'puste', puste_do_wymyslenia: 'puste',
};

/** Domyślny poziom dla wpisu, który nie ma jeszcze oznaczenia. */
export const DEFAULT_ENTRY_CONFIDENCE: EntryConfidence = 'robocze';

export function parseEntryConfidence(raw: unknown): EntryConfidence | undefined {
	if (typeof raw !== 'string' && typeof raw !== 'number' && typeof raw !== 'boolean') return undefined;
	const key = String(raw).trim().toLowerCase().replace(/\s+/g, '_');
	return ALIASES[key] ?? ALIASES[String(raw).trim().toLowerCase()];
}

/** Najsłabszy (najmniej pewny) poziom z listy — reguła „najsłabszy stan wygrywa". */
export function weakestConfidence(values: EntryConfidence[]): EntryConfidence | undefined {
	let weakest: EntryConfidence | undefined;
	for (const value of values) {
		if (!weakest || ENTRY_CONFIDENCE_ORDER.indexOf(value) > ENTRY_CONFIDENCE_ORDER.indexOf(weakest)) {
			weakest = value;
		}
	}
	return weakest;
}
