/** Confidence of an established fact — matches the legend colors. */
export type EntryConfidence = 'approved' | 'partial' | 'proposed' | 'open';

export const ENTRY_CONFIDENCE_ORDER: EntryConfidence[] = [
	'approved', 'partial', 'proposed', 'open',
];

export const ENTRY_CONFIDENCE_LABELS: Record<EntryConfidence, string> = {
	approved: 'Approved',
	partial: 'Partial',
	proposed: 'Proposed',
	open: 'Open',
};

export const ENTRY_CONFIDENCE_SHORT: Record<EntryConfidence, string> = {
	approved: 'A',
	partial: 'PT',
	proposed: 'PR',
	open: '?',
};

export const ENTRY_CONFIDENCE_ICONS: Record<EntryConfidence, string> = {
	approved: 'check-circle',
	partial: 'contrast',
	proposed: 'pencil',
	open: 'help-circle',
};

/** Status prefix of an entry in a beat note section (round parentheses). */
export const ENTRY_STATUS_PREFIX: Record<EntryConfidence, string> = {
	approved: '(A)',
	partial: '(PT)',
	proposed: '(PR)',
	open: '(?)',
};

const CODE_TO_CONFIDENCE: Record<string, EntryConfidence> = {
	A: 'approved',
	PT: 'partial',
	PR: 'proposed',
	'?': 'open',
};

/** Parses a status code from a `(A)`, `(PT)`, `(PR)` or `(?)` prefix. */
export function parseEntryStatusCode(code: string): EntryConfidence | undefined {
	return CODE_TO_CONFIDENCE[code.trim()];
}

const VALUES: Record<string, EntryConfidence> = {
	approved: 'approved',
	partial: 'partial',
	proposed: 'proposed',
	open: 'open',
	a: 'approved',
	pt: 'partial',
	pr: 'proposed',
	'?': 'open',
};

/** Default level for an entry that has no marker yet. */
export const DEFAULT_ENTRY_CONFIDENCE: EntryConfidence = 'proposed';

export function parseEntryConfidence(raw: unknown): EntryConfidence | undefined {
	if (typeof raw !== 'string' && typeof raw !== 'number' && typeof raw !== 'boolean') return undefined;
	const key = String(raw).trim().toLowerCase().replace(/\s+/g, '_');
	return VALUES[key];
}

/** Weakest (least certain) level in the list — weakest wins. */
export function weakestConfidence(values: EntryConfidence[]): EntryConfidence | undefined {
	let weakest: EntryConfidence | undefined;
	for (const value of values) {
		if (!weakest || ENTRY_CONFIDENCE_ORDER.indexOf(value) > ENTRY_CONFIDENCE_ORDER.indexOf(weakest)) {
			weakest = value;
		}
	}
	return weakest;
}
