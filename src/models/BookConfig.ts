import type { BeatDefinition, StoryBeatsSettings } from './StoryBeats';
import type { StructureProfile } from './StructureProfile';
import type { PlotGridFieldMapping } from './PlotGridMapping';

/**
 * Typy domenowe kreatora książki w ustawieniach wtyczki.
 *
 * Źródłem prawdy jest plik książki w vaulcie (`Class: Book`), a nie stan UI.
 * Stan formularza (draft) oraz aktywna książka są zapisywane w `plugin.settings.books`.
 */

export type BookRole = 'beats' | 'scenes' | 'arcs' | 'subplots' | 'mechanics' | 'secrets' | 'decisions' | 'characters';

export const BOOK_ROLES: BookRole[] = [
	'beats',
	'scenes',
	'arcs',
	'subplots',
	'mechanics',
	'secrets',
	'decisions',
	'characters',
];

export interface RoleDefinition {
	label: string;
	className: string;
	description: string;
	folderHints: string[];
	requiredKeys: string[];
	systemFields: string[];
}

export const ROLE_DEFS: Record<BookRole, RoleDefinition> = {
	beats: {
		label: 'Beats',
		className: 'Beat',
		description: 'Story structure points (e.g. Inciting Incident, Midpoint).',
		folderHints: ['Beats'],
		requiredKeys: ['id', 'Order', 'Beat Model'],
		systemFields: ['StoryTension', 'StoryPacing', 'Beat Model', 'Order', 'Act', 'Range'],
	},
	scenes: {
		label: 'Scenes',
		className: 'Scene',
		description: 'Manuscript scenes and chapters.',
		folderHints: ['Scenes'],
		requiredKeys: ['Title', 'Chapter', 'Act'],
		systemFields: ['Order', 'Act', 'Beat', 'Status'],
	},
	arcs: {
		label: 'Arcs',
		className: 'Arc',
		description: 'Character arcs and how they change.',
		folderHints: ['Arcs'],
		requiredKeys: ['name', 'owner', 'color', 'column_order', 'status'],
		systemFields: ['id', 'name', 'column_order'],
	},
	subplots: {
		label: 'Subplots',
		className: 'Subplot',
		description: 'Subplots running alongside the main plot.',
		folderHints: ['Subplots'],
		requiredKeys: ['name', 'color', 'column_order', 'status'],
		systemFields: ['id', 'name', 'column_order'],
	},
	mechanics: {
		label: 'Mechanics',
		className: 'Mechanic',
		description: 'Technical columns, such as tension or pacing.',
		folderHints: ['Mechanics'],
		requiredKeys: ['name', 'color', 'column_order'],
		systemFields: ['id', 'name', 'column_order'],
	},
	secrets: {
		label: 'Secrets',
		className: 'Secret',
		description: 'Plot secrets and how they are revealed.',
		folderHints: ['Secrets'],
		requiredKeys: ['title', 'truth', 'known_by', 'reveal_target'],
		systemFields: ['id'],
	},
	decisions: {
		label: 'Decisions',
		className: 'Decision',
		description: 'A log of plot decisions and their dependencies.',
		folderHints: ['Decisions'],
		requiredKeys: ['id', 'question', 'status'],
		systemFields: ['id', 'question', 'status'],
	},
	characters: {
		label: 'Characters',
		className: 'Character',
		description: "The book's cast and their roles in arcs.",
		folderHints: ['Characters'],
		requiredKeys: ['name'],
		systemFields: ['name', 'approved_facts', 'source_confidence'],
	},
};

/** Konfiguracja zapisywana w pliku książki (frontmatter). */
export interface BookFileConfig {
	schema_version: number;
	beats_system: string;
	folders: Partial<Record<BookRole, string | null>>;
	fieldAliases: string[];
	systemFieldMap: Record<string, string>;
	customAreas: string[];
	customAreaFolders: Record<string, string>;
	customAreaNames: Record<string, string>;
	customAreaColors: Record<string, string>;
	/** Widoczność kolumn PlotGridu — zapisywana w pliku książki, nie w pamięci. */
	hiddenColumns?: string[];
	hiddenSecrets?: boolean;
	/**
	 * Własne mapowanie pól plików beatu na komórki i zdarzenia sekretów.
	 * Źródłem prawdy są pliki użytkownika — nie zakładamy tu żadnych nazw kluczy.
	 */
	fieldMappings?: PlotGridFieldMapping[];
	/** Aktywna książka — znacznik `active: true` w pliku md, nie wskaźnik w `data.json`. */
	active?: boolean;
	/** Pełny profil struktury — źródło prawdy w pliku książki. */
	structureProfile?: StructureProfile;
	/** Systemy beatów książki — źródło prawdy w pliku książki. */
	storyBeats?: StoryBeatsSettings;
	/** Dane widoków — dotychczas trzymane w projekcie, teraz w pliku książki. */
	title?: string;
	icon?: string;
	color?: string;
	beatModelName?: string;
	customBeats?: BeatDefinition[];
}

export function createEmptyBookConfig(): BookFileConfig {
	return {
		schema_version: 1,
		beats_system: 'custom',
		folders: {},
		fieldAliases: [],
		systemFieldMap: {},
		customAreas: [],
		customAreaFolders: {},
		customAreaNames: {},
		customAreaColors: {},
		hiddenColumns: [],
		hiddenSecrets: false,
		fieldMappings: [],
		active: false,
	};
}

/** Niedokończony formularz kreatora, przechowywany w `plugin.settings.books.setupDraft`. */
export type ConfirmSubTab = 'files' | 'book' | 'content';

export interface BookSetupDraft {
	showSetup: boolean;
	mode: 'create' | 'existing';
	name: string;
	targetFolder: string;
	bookRootFolder: string | null;
	activeTab: BookRole | 'confirm';
	editingBookPath: string | null;
	selectedTemplateId: string;
	roleAssignments: RoleAssignment[];
	systemFieldMap: Record<string, string>;
	/**
	 * Decyzje dla pól systemowych, dla których nie wykryto klucza w plikach.
	 * Klucz: `${role}:${field}`; wartość `create` dodaje atrybut do plików roli przy zapisie książki,
	 * `ignore` oznacza świadome pozostawienie bez mapowania.
	 */
	systemFieldDecisions: Record<string, 'create' | 'ignore'>;
	manuallyCleared: BookRole[];
	/** Które klasy mają dostać plik przykładowy przy tworzeniu książki od zera. */
	includeSamples: Record<BookRole, boolean>;
	/** Aktywna podzakładka w „Zatwierdź i zapisz". */
	confirmSubTab: ConfirmSubTab;
	/** Definicje beatów tworzone w kreatorze dla opcji Custom. */
	customBeats?: BeatDefinition[];
	/** Nazwa własnego modelu beatów w kreatorze (domyślnie „Custom"). */
	customBeatModelName?: string;
}

export function createEmptyDraft(patch: Partial<BookSetupDraft> = {}): BookSetupDraft {
	return {
		showSetup: true,
		mode: 'create',
		name: '',
		targetFolder: '',
		bookRootFolder: null,
		activeTab: 'beats',
		editingBookPath: null,
		selectedTemplateId: 'save_the_cat',
		roleAssignments: BOOK_ROLES.map(role => ({ role, folderPath: null, auto: false })),
		systemFieldMap: {},
		systemFieldDecisions: {},
		manuallyCleared: [],
		includeSamples: Object.fromEntries(BOOK_ROLES.map(role => [role, true])) as unknown as Record<BookRole, boolean>,
		confirmSubTab: 'files',
		customBeats: [],
		customBeatModelName: 'Custom',
		...patch,
	};
}

export interface RoleAssignment {
	role: BookRole;
	folderPath: string | null;
	auto?: boolean;
}

export interface FileEntry {
	path: string;
	frontmatter: Record<string, unknown>;
}

export interface FolderInfo {
	path: string;
	name: string;
	files: FileEntry[];
}

export interface RoleSuggestion {
	role: BookRole;
	folderPath: string | null;
	fileCount: number;
	reason: 'name' | 'class' | null;
}

export type FileStatus = 'ready' | 'needs-update' | 'decision';

export interface ScanEntry {
	path: string;
	role: BookRole;
	status: FileStatus;
	className: string | null;
	missingKeys: string[];
	availableKeys: string[];
	issues: string[];
}

export interface ScanResult {
	byRole: Record<BookRole, ScanEntry[]>;
	entries: ScanEntry[];
}

export interface FieldAnalysis {
	field: string;
	detectedKey: string | null;
	availableKeys: string[];
}

export type FixKind = 'add-class' | 'add-field' | 'rename-field';

export interface FieldFix {
	kind: FixKind;
	key: string;
	value?: unknown;
	from?: string;
	to?: string;
}

export interface FileRepair {
	path: string;
	role: BookRole;
	fixes: FieldFix[];
	diff: string[];
}

export interface RepairPlan {
	role: BookRole;
	files: FileRepair[];
}

export interface PreviewBeat {
	/** Ścieżka pliku — pozwala połączyć podgląd beata z wpisem analizy frontmattera. */
	path?: string;
	name: string;
	act: number;
	order: number;
	purpose: string;
	tension?: string;
}

export interface BooksSettingsState {
	activeBookPath: string | null;
	setupDraft: BookSetupDraft | null;
	setupRecovery?: BookSetupRecovery | null;
}

export interface BookSetupRecovery {
	schemaVersion: 1;
	attemptId: string;
	phase: 'saving' | 'failed' | 'discarding' | 'partial-discard';
	effects: BookSetupEffect[];
	blockedPaths: string[];
	error: string | null;
}

export interface BookSetupFieldState {
	exists: boolean;
	value?: unknown;
}

export type BookSetupEffect =
	| { kind: 'created-folder'; path: string; status: 'pending' | 'created' }
	| { kind: 'created-file'; path: string; contentHash: string; status: 'pending' | 'created' }
	| {
			kind: 'frontmatter';
			path: string;
			before: Record<string, BookSetupFieldState>;
			after: Record<string, BookSetupFieldState>;
			frontmatterCreated?: boolean;
	  }
	| { kind: 'setting'; key: 'books.activeBookPath'; before: string | null; after: string | null }
	| { kind: 'active-book-override'; before: string | null; after: string | null };
