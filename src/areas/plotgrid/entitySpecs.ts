import type { BookRole } from '../../models/BookConfig';
import { createBeatId } from '../../services/beatId';
import type { CreateEntityField } from './components/CreateEntityModal';

/**
 * Kontrakt tworzenia pliku dla klas widocznych w PlotGridzie.
 * Klucze pól są tymi, których używa `PlotGridReader` — dzięki temu nowy plik
 * jest od razu widoczny w siatce z poprawną nazwą, kolorem i powiązaniami.
 */
export interface EntitySpec {
	className: string;
	role: BookRole;
	fallbackFolder: string;
	/** Pole, z którego brana jest nazwa pliku. */
	nameKey: string;
	/** Beaty dostają numer porządkowy w nazwie pliku. */
	beatPrefix?: boolean;
	fields: CreateEntityField[];
}

export interface EntityFieldDefaults {
	order?: number;
	beatModel?: string;
}

const color = (value: string): CreateEntityField => ({
	key: 'color', label: 'Color', default: value,
	hint: 'Grid column color, #rrggbb format',
});

const columns = (): CreateEntityField[] => [
	{ key: 'id', label: 'Id', required: true, hint: 'Lowercase ASCII, hyphens instead of spaces' },
	{ key: 'name', label: 'Name', required: true },
	color('#6366f1'),
	{ key: 'column_order', label: 'Column order', type: 'number', default: 1 },
	{ key: 'subcolumns', label: 'Subcolumns', type: 'list', hint: 'e.g. Lie, Action & goal' },
	{ key: 'status', label: 'Status', default: 'approved', hint: 'approved | proposed | open' },
];

/** Single-class specification or `null` when the class is unsupported. */
export function getEntitySpec(className: string, defaults: EntityFieldDefaults = {}): EntitySpec | null {
	switch (className) {
		case 'Beat':
			return {
				className,
				role: 'beats',
				fallbackFolder: 'Beats',
				nameKey: 'title',
				beatPrefix: true,
				fields: [
					{ key: 'id', label: 'Id', required: true, default: createBeatId() },
					{ key: 'title', label: 'Name', required: true, default: 'New beat' },
					{ key: 'Act', label: 'Act', type: 'number', default: 1 },
					{ key: 'Order', label: 'Order', type: 'number', default: defaults.order ?? 1 },
					{ key: 'Beat Model', label: 'Beat Model', default: defaults.beatModel ?? 'Story Beat' },
					{ key: 'Purpose', label: 'Beat purpose', type: 'textarea' },
					{ key: 'Range', label: 'Range', hint: 'e.g. 1-10' },
					{ key: 'StoryTension', label: 'Tension (1–10)', type: 'number' },
					{ key: 'StoryPacing', label: 'Pacing (1–10)', type: 'number' },
					{ key: 'pov', label: 'POV', hint: 'Character alias' },
				],
			};
		case 'Scene':
			return {
				className,
				role: 'scenes',
				fallbackFolder: 'Scenes',
				nameKey: 'title',
				fields: [
					{ key: 'title', label: 'Title', required: true, default: 'New scene' },
					{ key: 'Act', label: 'Act', type: 'number', default: 1 },
					{ key: 'Chapter', label: 'Chapter', type: 'number', default: 1 },
					{ key: 'Subplot', label: 'Subplots', type: 'list', hint: 'e.g. Hero Arc' },
					{ key: 'Status', label: 'Status', default: 'idea' },
				],
			};
		case 'Arc':
			return {
				className,
				role: 'arcs',
				fallbackFolder: 'Arcs',
				nameKey: 'name',
				fields: [
					...columns(),
					{ key: 'owner', label: 'Owner', hint: 'Character alias' },
					{ key: 'ghost', label: 'Ghost', type: 'textarea' },
					{ key: 'lie', label: 'Lie', type: 'textarea' },
					{ key: 'truth', label: 'Truth', type: 'textarea' },
					{ key: 'want', label: 'Want', type: 'textarea' },
					{ key: 'need', label: 'Need', type: 'textarea' },
				],
			};
		case 'Subplot':
			return {
				className,
				role: 'subplots',
				fallbackFolder: 'Subplots',
				nameKey: 'name',
				fields: [
					...columns(),
					{ key: 'description', label: 'Description', type: 'textarea' },
				],
			};
		case 'Mechanic':
			return {
				className,
				role: 'mechanics',
				fallbackFolder: 'Mechanics',
				nameKey: 'name',
				fields: [
					{ key: 'id', label: 'Id', required: true },
					{ key: 'name', label: 'Name', required: true },
					color('#f59e0b'),
					{ key: 'column_order', label: 'Column order', type: 'number', default: 1 },
					{ key: 'subcolumns', label: 'Subcolumns', type: 'list' },
				],
			};
		case 'Secret':
			return {
				className,
				role: 'secrets',
				fallbackFolder: 'Secrets',
				nameKey: 'title',
				fields: [
					{ key: 'title', label: 'Title', required: true, default: 'New secret' },
					{ key: 'stage', label: 'Stage', hint: 'e.g. 1, Rule, Framing' },
					{ key: 'reader_question', label: 'Reader question', type: 'textarea' },
					{ key: 'truth', label: 'Truth', type: 'textarea' },
					{ key: 'how', label: 'How (event / collision)', type: 'textarea' },
					{ key: 'beats', label: 'Beats (reference)', hint: 'e.g. Hook, Calling' },
					{ key: 'dimension_notes', label: 'Dimension & notes', type: 'textarea' },
					{ key: 'known_by', label: 'Known by', type: 'list', hint: 'Character aliases' },
					{ key: 'reveal_target', label: 'Reveal beat', hint: 'Beat name' },
					{ key: 'twist', label: 'Twist', default: 'false', hint: 'true | false' },
					{ key: 'seed_required', label: 'Seed required', default: 'true', hint: 'true | false' },
					{ key: 'source_confidence', label: 'Source confidence', default: 'proposed', hint: 'approved | partial | proposed | open' },
					{ key: 'status', label: 'Status', default: 'open', hint: 'approved | proposed | open' },
				],
			};
		case 'Character':
			return {
				className,
				role: 'characters',
				fallbackFolder: 'Characters',
				nameKey: 'name',
				fields: [
					{ key: 'name', label: 'Name', required: true, default: 'New character' },
					{ key: 'approved_facts', label: 'Approved facts', type: 'textarea' },
					{ key: 'source_confidence', label: 'Source confidence', default: 'proposed', hint: 'approved | partial | proposed | open' },
					{ key: 'open_questions', label: 'Open questions', type: 'textarea' },
				],
			};
		case 'Decision':
			return {
				className,
				role: 'decisions',
				fallbackFolder: 'Decisions',
				nameKey: 'id',
				fields: [
					{ key: 'id', label: 'Id', required: true, hint: 'e.g. 1.0 or D1' },
					{ key: 'question', label: 'Question', type: 'textarea', required: true },
					{ key: 'options', label: 'Options / notes', type: 'textarea' },
					{ key: 'depends_on', label: 'Depends on', type: 'list', hint: 'Previous decision IDs' },
					{ key: 'unlocks', label: 'Unlocks', type: 'list', hint: 'e.g. Beats, Cast' },
					{ key: 'status', label: 'Status', default: 'open', hint: 'open | partial | resolved' },
					{ key: 'resolution', label: 'Your decision', type: 'textarea' },
					{ key: 'date', label: 'Date', hint: 'YYYY-MM-DD' },
					{ key: 'supersedes', label: 'Supersedes', hint: 'Previous decision ID' },
				],
			};
		default:
			return null;
	}
}
