/** Decision resolution status — Status column in the Decisions sheet. */
export type DecisionStatus = 'open' | 'partial' | 'resolved';

export const DECISION_STATUS_LABELS: Record<DecisionStatus, string> = {
	open: 'Open',
	partial: 'Partial',
	resolved: 'Resolved',
};

export const DECISION_STATUS_ORDER: DecisionStatus[] = ['open', 'partial', 'resolved'];

/** A plot decision stored as a `Class: Decision` file. */
export interface Decision {
	filePath: string;
	id: string;
	question: string;
	options?: string;
	/** Ids of decisions this one depends on. */
	dependsOn: string[];
	/** Ids of items/beats/areas this decision unlocks. */
	unlocks: string[];
	/** Descriptive unlock targets that are not decision ids. */
	unlocksNote?: string;
	/** Beat names this decision relates to. */
	relatedBeats?: string[];
	status: DecisionStatus;
	resolution?: string;
	date?: string;
	/** Ids of earlier decisions this one supersedes. */
	supersedes: string[];
}

/** Form data for creating or editing a decision. */
export interface DecisionForm {
	id: string;
	question: string;
	options?: string;
	dependsOn: string[];
	unlocks: string[];
	unlocksNote?: string;
	relatedBeats?: string[];
	status: DecisionStatus;
	resolution?: string;
	date?: string;
	supersedes: string[];
}
