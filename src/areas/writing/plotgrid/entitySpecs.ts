import type { BookRole } from '../../../models/BookConfig';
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
	key: 'kolor', label: 'Kolor', default: value,
	hint: 'Kolumna w siatce, format #rrggbb',
});

const columns = (): CreateEntityField[] => [
	{ key: 'id', label: 'Id', required: true, hint: 'Małe litery ASCII, myślniki zamiast spacji' },
	{ key: 'nazwa', label: 'Nazwa', required: true },
	color('#6366f1'),
	{ key: 'column_order', label: 'Kolejność kolumny', type: 'number', default: 1 },
	{ key: 'podkolumny', label: 'Podkolumny', type: 'list', hint: 'Np. Kłamstwo, Czyn i cel' },
	{ key: 'stan', label: 'Stan', default: 'zatw', hint: 'zatw | prop | otwarte' },
];

/** Specyfikacja pojedynczej klasy lub `null`, gdy klasa nie jest obsługiwana. */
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
					{ key: 'title', label: 'Nazwa', required: true, default: 'Nowy beat' },
					{ key: 'Act', label: 'Akt', type: 'number', default: 1 },
					{ key: 'Order', label: 'Order', type: 'number', default: defaults.order ?? 1 },
					{ key: 'Beat Model', label: 'Beat Model', default: defaults.beatModel ?? 'Story Beat' },
					{ key: 'Purpose', label: 'Cel beatu', type: 'textarea' },
					{ key: 'Range', label: 'Range', hint: 'Np. 1-10' },
					{ key: 'StoryTension', label: 'Napięcie (1–10)', type: 'number' },
					{ key: 'StoryPacing', label: 'Tempo (1–10)', type: 'number' },
					{ key: 'pov', label: 'POV', hint: 'Alias postaci' },
					{ key: 'stan', label: 'Stan', default: 'otwarte', hint: 'zatw | prop | otwarte' },
				],
			};
		case 'Scene':
			return {
				className,
				role: 'scenes',
				fallbackFolder: 'Scenes',
				nameKey: 'title',
				fields: [
					{ key: 'title', label: 'Tytuł', required: true, default: 'Nowa scena' },
					{ key: 'Act', label: 'Akt', type: 'number', default: 1 },
					{ key: 'Chapter', label: 'Rozdział', type: 'number', default: 1 },
					{ key: 'Subplot', label: 'Wątki', type: 'list', hint: 'Np. Łuk Merharina' },
					{ key: 'Status', label: 'Status', default: 'Planowane' },
				],
			};
		case 'Arc':
			return {
				className,
				role: 'arcs',
				fallbackFolder: 'Arcs',
				nameKey: 'nazwa',
				fields: [
					...columns(),
					{ key: 'owner', label: 'Właściciel', hint: 'Alias postaci' },
					{ key: 'ghost', label: 'Duch', type: 'textarea' },
					{ key: 'lie', label: 'Kłamstwo', type: 'textarea' },
					{ key: 'truth', label: 'Prawda', type: 'textarea' },
					{ key: 'want', label: 'Pragnienie', type: 'textarea' },
					{ key: 'need', label: 'Potrzeba', type: 'textarea' },
				],
			};
		case 'Subplot':
			return {
				className,
				role: 'subplots',
				fallbackFolder: 'Subplots',
				nameKey: 'nazwa',
				fields: [
					...columns(),
					{ key: 'opis', label: 'Opis', type: 'textarea' },
				],
			};
		case 'Mechanic':
			return {
				className,
				role: 'mechanics',
				fallbackFolder: 'Mechanics',
				nameKey: 'nazwa',
				fields: [
					{ key: 'id', label: 'Id', required: true },
					{ key: 'nazwa', label: 'Nazwa', required: true },
					color('#f59e0b'),
					{ key: 'column_order', label: 'Kolejność kolumny', type: 'number', default: 1 },
					{ key: 'podkolumny', label: 'Podkolumny', type: 'list' },
				],
			};
		case 'Secret':
			return {
				className,
				role: 'secrets',
				fallbackFolder: 'Secrets',
				nameKey: 'tytul',
				fields: [
					{ key: 'tytul', label: 'Tytuł', required: true, default: 'Nowa tajemnica' },
					{ key: 'Etap', label: 'Etap', hint: 'Np. 1, Zasada, Ramy' },
					{ key: 'PytanieCzytelnika', label: 'Pytanie czytelnika', type: 'textarea' },
					{ key: 'prawda', label: 'Prawda', type: 'textarea' },
					{ key: 'Jak', label: 'Jak (zdarzenie / zderzenie)', type: 'textarea' },
					{ key: 'Beat', label: 'Beaty (odwołanie)', hint: 'Np. Hook, Calling' },
					{ key: 'WymiarIUwagi', label: 'Wymiar i uwagi', type: 'textarea' },
					{ key: 'kto_wie', label: 'Wiedzący', type: 'list', hint: 'Aliasy postaci' },
					{ key: 'reveal_target', label: 'Beat odsłony', hint: 'Nazwa beatu' },
					{ key: 'twist', label: 'Zwrot', default: 'nie', hint: 'tak | nie' },
					{ key: 'zasiew_wymagany', label: 'Zasiew wymagany', default: 'tak', hint: 'tak | nie' },
					{ key: 'StatusZrodla', label: 'Pewność źródła', default: 'ROBOCZE', hint: 'PEWNE | CZĘŚCIOWO | ROBOCZE | PUSTE' },
					{ key: 'stan', label: 'Stan', default: 'otwarte', hint: 'zatw | prop | otwarte' },
				],
			};
		case 'Character':
			return {
				className,
				role: 'characters',
				fallbackFolder: 'Postacie',
				nameKey: 'name',
				fields: [
					{ key: 'name', label: 'Imię / nazwa', required: true, default: 'Nowa postać' },
					{ key: 'PewneFakty', label: 'Pewne fakty', type: 'textarea' },
					{ key: 'StatusZrodla', label: 'Pewność źródła', default: 'ROBOCZE', hint: 'PEWNE | CZĘŚCIOWO | ROBOCZE | PUSTE' },
					{ key: 'DoWymyslenia', label: 'Do wymyślenia [?]', type: 'textarea' },
				],
			};
		case 'Decision':
			return {
				className,
				role: 'decisions',
				fallbackFolder: 'Decyzje',
				nameKey: 'id',
				fields: [
					{ key: 'id', label: 'Id', required: true, hint: 'Np. 1.0 lub D1' },
					{ key: 'pytanie', label: 'Pytanie', type: 'textarea', required: true },
					{ key: 'opcje', label: 'Opcje / uwagi', type: 'textarea' },
					{ key: 'zalezy_od', label: 'Zależy od', type: 'list', hint: 'Id poprzednich decyzji' },
					{ key: 'odblokowuje', label: 'Odblokowuje', type: 'list', hint: 'Np. Oś beatów, Obsada' },
					{ key: 'status', label: 'Status', default: 'otwarte', hint: 'otwarte | czesciowo | rozstrzygniete' },
					{ key: 'rozstrzygniecie', label: 'Twoja decyzja', type: 'textarea' },
					{ key: 'data', label: 'Data', hint: 'DD-MM-RRRR' },
					{ key: 'zastepuje', label: 'Zastępuje', hint: 'Id poprzedniej decyzji' },
				],
			};
		default:
			return null;
	}
}
