/** Status rozstrzygnięcia decyzji — odpowiednik kolumny Status w arkuszu Decyzje. */
export type DecisionStatus = 'otwarte' | 'czesciowo' | 'rozstrzygniete';

export const DECISION_STATUS_LABELS: Record<DecisionStatus, string> = {
	otwarte: 'OTWARTE',
	czesciowo: 'CZĘŚCIOWO',
	rozstrzygniete: 'ROZSTRZYGNIĘTE',
};

export const DECISION_STATUS_ORDER: DecisionStatus[] = ['otwarte', 'czesciowo', 'rozstrzygniete'];

/** Pojedyncza decyzja fabularna zapisana jako plik `Class: Decision`. */
export interface Decision {
	filePath: string;
	id: string;
	pytanie: string;
	opcje?: string;
	/** Id decyzji, od których ta zależy. */
	zalezyOd: string[];
	/** Id elementów/beatów/obszarów, które ta decyzja odblokowuje. */
	odblokowuje: string[];
	/** Opisowe cele odblokowane przez decyzję, niezawierające identyfikatorów decyzji. */
	odblokowujeOpis?: string;
	/** Nazwy beatów, których dotyczy decyzja. */
	dotyczyBeatow?: string[];
	status: DecisionStatus;
	rozstrzygniecie?: string;
	data?: string;
	/** Id poprzednich decyzji, które ta zastępuje. */
	zastepuje: string[];
}

/** Dane formularza kreatora/edycji decyzji. */
export interface DecisionForm {
	id: string;
	pytanie: string;
	opcje?: string;
	zalezyOd: string[];
	odblokowuje: string[];
	odblokowujeOpis?: string;
	dotyczyBeatow?: string[];
	status: DecisionStatus;
	rozstrzygniecie?: string;
	data?: string;
	zastepuje: string[];
}
