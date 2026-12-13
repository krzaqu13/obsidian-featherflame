import { App, EventRef, Menu, Notice, setIcon, TFile } from 'obsidian';
import { FEATHER_FLAME_EVENT_DATA_CHANGED, FEATHER_FLAME_EVENT_SELECT_COLUMN } from '../../constants';
import { PlotGridWriter, type BeatCellMeta, type PlotGridColumnKind, type PlotGridColumnRef } from '../../services/plotGridWriter';
import { saveFrontmatterField as writeFrontmatterField } from '../../services/frontmatterFieldWriter';
import { SubcolumnChoiceModal, SubcolumnModal, SubcolumnPickerModal } from './plotgrid/components/SubcolumnModal';
import { ConfirmModal } from './SceneDetails';
import type FeatherFlamePlugin from '../../main';
import { PlotGridState, type GridCol, type PlotGridSelection, type PlotGridTabId } from './plotgrid/state/PlotGridState';
import {
	PlotGridReader,
	cellValue,
	columnSubcolumns,
	defaultSubcolumnSlugFor,
	getEntryStatuses,
	hasUnassignedSectionEntries,
	subcolumnLabelFor,
	visibleColumnSubcolumns,
} from '../../services/PlotGridReader';
import {
	buildSectionId,
	normalizeSubcolumnName,
	parseSectionId,
} from '../../services/beatSectionsLogic';
import { PlotGridMigrationService } from '../../services/plotGridMigrationService';
import { FixStructureModal } from './plotgrid/components/FixStructureModal';
import { SceneReader } from '../../services/SceneReader';
import { validatePlotGrid } from './PlotGridValidator';
import { renderPlotGridHeader, renderPlotGridTopbarControls, type PlotGridHeaderCallbacks } from './plotgrid/components/PlotGridHeader';
import { CreateEntityModal } from './plotgrid/components/CreateEntityModal';
import { getEntitySpec } from './plotgrid/entitySpecs';
import type { PlotGridDrawerCallbacks } from './plotgrid/drawer/PlotGridDrawer';
import { renderPlotGridMatrixView } from './plotgrid/views/PlotGridMatrixView';
import { renderPlotGridBeatsView } from './plotgrid/views/PlotGridBeatsView';
import { renderPlotGridScenesView } from './plotgrid/views/PlotGridScenesView';
import { renderPlotGridArcsView } from './plotgrid/views/PlotGridArcsView';
import { renderPlotGridSubplotsView } from './plotgrid/views/PlotGridSubplotsView';
import { renderPlotGridMechanicsView } from './plotgrid/views/PlotGridMechanicsView';
import { renderPlotGridSecretsView } from './plotgrid/views/PlotGridSecretsView';
import { renderPlotGridCharactersView } from './plotgrid/views/PlotGridCharactersView';
import { renderDecisionsView } from './plotgrid/views/PlotGridDecisionsView';
import { DecisionWriter } from '../../services/decisionWriter';
import { DecisionModal } from './plotgrid/components/DecisionModal';
import { DecisionUnlockMigrationModal, type DecisionUnlockMigrationPlan } from './plotgrid/components/DecisionUnlockMigrationModal';
import type { DecisionForm } from '../../models/Decision';
import type { Arc } from '../../models/Arc';
import type { Subplot } from '../../models/Subplot';
import type { Mechanic } from '../../models/Mechanic';
import { BOOK_ROLES } from '../../models/BookConfig';
import { FieldMappingModal } from './plotgrid/components/FieldMappingModal';
import { QuickEditModal } from './plotgrid/components/QuickEditModal';
import { CreateAreaModal, slugifyAreaName } from './plotgrid/components/CreateAreaModal';
import { MoveUnassignedEntriesModal } from './plotgrid/components/MoveUnassignedEntriesModal';
import { LinkSecretBeatsModal } from './plotgrid/components/LinkSecretBeatsModal';
import { proposeSecretBeatLinks } from '../../services/secretMatchingLogic';
import { fromCustomTabId, toCustomTabId } from './plotgrid/tabRegistry';
import { renderPlotGridCustomAreaView } from './plotgrid/views/PlotGridCustomAreaView';
import { ArcDefinitionModal } from './plotgrid/components/ArcDefinitionModal';
import { ArcDefinitionWriter } from '../../services/arcDefinitionWriter';
import { collectArcAspectNames } from '../../services/arcDefinitionLogic';
import { findDecisionById, migrateUnlockValues } from '../../services/openQuestionsLogic';
import type { EditableFieldType } from './plotgrid/components/EditableFieldRow';
import { NormalizeFrontmatterKeysModal } from './plotgrid/components/NormalizeFrontmatterKeysModal';
import {
	normalizeFrontmatterKeys,
	type FrontmatterKeyFilePlan,
} from '../../services/frontmatterKeys';

/**
 * Główny kontroler PlotGridu w obszarze Writing.
 * Łączy model aktywnej książki z 7 modułowymi zakładkami widoku i prawym drawerem.
 */
export class PlotGridView {
	private plugin: FeatherFlamePlugin;
	private container: HTMLElement;
	private state: PlotGridState = new PlotGridState();
	private keyHandler?: (e: KeyboardEvent) => void;
	/** Opóźnienie przebudowy DOM po kliknięciu komórki — inaczej dblclick nie ma szans się wyemitować. */
	private cellClickTimer: number | null = null;
	private onStateChange?: () => void;
	/** Pozycje przewijania tabel zapamiętane per zakładka (renderShell rebuilding DOM). */
	private readonly scrollPositions = new Map<PlotGridTabId, Array<{ left: number; top: number }>>();
	private renderedTab: PlotGridTabId | null = null;
	/** Chroni przed równoległym ładowaniem (np. render + project-changed) — stąd dublowały się komunikaty. */
	private loading = false;
	public isLoaded = false;
	private readonly writer: PlotGridWriter;
	private readonly decisionWriter: DecisionWriter;
	private readonly arcDefinitionWriter: ArcDefinitionWriter;
	/** Zdarzenie z lewego panelu plików — wybór kolumny zamiast usuniętego ff-pg-sidebar. */
	private selectColumnEventRef: EventRef | null = null;
	private pendingColumnPath: string | null = null;
	private frontmatterKeyChanges: FrontmatterKeyFilePlan[] = [];
	private activeQuickEditModal: QuickEditModal | null = null;

	constructor(plugin: FeatherFlamePlugin, container: HTMLElement, onStateChange?: () => void) {
		this.plugin = plugin;
		this.container = container;
		this.onStateChange = onStateChange;
		this.writer = new PlotGridWriter(plugin.app, plugin);
		this.decisionWriter = new DecisionWriter(plugin.app, plugin);
		this.arcDefinitionWriter = new ArcDefinitionWriter(plugin.app, plugin);
		this.selectColumnEventRef = plugin.app.workspace.on(
			FEATHER_FLAME_EVENT_SELECT_COLUMN as any,
			((payload: { filePath: string }) => this.selectColumnFromFile(payload?.filePath)) as any,
		);
	}

	setContainer(container: HTMLElement): void {
		this.container = container;
	}

	destroy(): void {
		if (this.cellClickTimer !== null) {
			window.clearTimeout(this.cellClickTimer);
			this.cellClickTimer = null;
		}
		if (this.selectColumnEventRef) {
			this.plugin.app.workspace.offref(this.selectColumnEventRef);
			this.selectColumnEventRef = null;
		}
		if (this.keyHandler) {
			window.removeEventListener('keydown', this.keyHandler);
			this.keyHandler = undefined;
		}
		this.plugin.getPlotGridDetailsView()?.clearContent();
	}

	// =========================================================================
	// Publiczny punkt wejścia
	// =========================================================================

	render(targetTab?: PlotGridTabId): void {
		const pendingArcId = this.plugin.consumePendingPlotGridArcId();
		if (pendingArcId) {
			this.state.selectedArcId = pendingArcId;
			this.state.arcsViewMode = 'single';
		}
		if (targetTab) {
			this.state.switchTab(targetTab);
			// Świeże otwarcie PlotGridu zawsze zaczyna się od przeglądu.
			if (!this.isLoaded && this.state.selection) {
				this.state.selection = null;
				this.state.closeDrawer();
			}
		}

		this.container.empty();
		this.container.addClass('ff-plotgrid-root');

		const project = this.plugin.projectManager.getActiveProject();
		if (!project?.rootFolder) {
			this.renderSetupNotice('Wybierz aktywną książkę w ustawieniach, aby zobaczyć PlotGrid.');
			return;
		}

		this.setupKeyboardShortcuts();
		if (!this.isLoaded) {
			if (!this.loading) {
				this.loading = true;
				void this.loadData().finally(() => {
					this.loading = false;
				});
			}
		} else {
			this.renderShell();
		}
	}

	async reload(): Promise<void> {
		this.isLoaded = false;
		if (this.loading) return;
		this.loading = true;
		try {
			await this.loadData();
		} finally {
			this.loading = false;
		}
	}

	/**
	 * Robi to samo, co dawne kliknięcie karty w ff-pg-sidebar: zaznacza kolumnę
	 * (arc / subplot / mechanic), otwiera drawer i odświeża widok.
	 */
	private selectColumnFromFile(filePath: string | undefined): void {
		if (!filePath) return;
		if (!this.isLoaded) {
			this.pendingColumnPath = filePath;
			return;
		}

		const arc = this.state.data.arcs.find(item => item.filePath === filePath);
		if (arc) {
			this.state.selectedArcId = arc.id;
			if (this.state.arcsViewMode === 'mirror') this.state.arcsViewMode = 'single';
			this.state.selectColumn(arc.id, 'arc', undefined);
			this.renderShell();
			return;
		}

		const subplot = this.state.data.subplots.find(item => item.filePath === filePath);
		if (subplot) {
			this.state.selectedSubplotId = subplot.id;
			this.state.selectColumn(subplot.id, 'subplot', undefined);
			this.renderShell();
			return;
		}

		const mechanic = this.state.data.mechanics.find(item => item.filePath === filePath);
		if (mechanic) {
			this.state.selectedMechanicId = mechanic.id;
			this.state.selectColumn(mechanic.id, 'mechanic', undefined);
			this.renderShell();
		}
	}

	// =========================================================================
	// Ładowanie i synchronizacja danych
	// =========================================================================

	private async loadData(): Promise<void> {
		const project = this.plugin.projectManager.getActiveProject();
		if (!project?.rootFolder) return;

		const root = project.rootFolder.replace(/\\/g, '/').replace(/\/$/, '');

		// Stan widoku jest zapisany w pliku książki — nie tylko w pamięci.
		const bookFile = this.plugin.bookConfigService.getBookFile(project.filePath);
		const bookConfig = bookFile ? this.plugin.bookConfigService.getConfigFromCache(bookFile) : null;
		if (bookConfig) {
			this.state.hiddenCols = new Set(bookConfig.hiddenColumns ?? []);
			this.state.hiddenSecrets = bookConfig.hiddenSecrets ?? false;
		}

		// Foldery i mapowania z pliku książki — użytkownik może nazwać pola
		// i katalogi dowolnie, reader nie zakłada angielskich nazw na sztywno.
		const folders: Partial<Record<string, string[]>> = {};
		for (const role of BOOK_ROLES) {
			const folder = bookConfig?.folders?.[role];
			if (folder) folders[role] = [folder];
		}
		this.state.fieldMappings = bookConfig?.fieldMappings ?? [];
		// Własne zakładki (Etap 8.6) — definicje żyją w pliku książki.
		this.state.customAreas = (bookConfig?.customAreas ?? []).map(id => ({
			id,
			name: bookConfig?.customAreaNames?.[id] ?? id,
			folder: bookConfig?.customAreaFolders?.[id] ?? `${root}/${id}`,
			color: bookConfig?.customAreaColors?.[id],
		}));
		const reader = new PlotGridReader(this.plugin.app, root, {
			folders,
			systemFieldMap: bookConfig?.systemFieldMap,
			fieldMappings: this.state.fieldMappings,
		});
		const sceneReader = new SceneReader(this.plugin.app);

		// Wczytaj wszystkie dane
		this.state.data.beats = await reader.readBeats();
		this.state.detectedBeatFields = reader.detectBeatFields(
			this.state.fieldMappings.map(mapping => mapping.pole),
		);
		this.state.data.arcs = await reader.readArcs();
		this.state.data.subplots = reader.readSubplots();
		this.state.data.mechanics = reader.readMechanics();
		this.state.data.secrets = reader.readSecrets();
		this.state.data.decisions = reader.readDecisions();
		this.state.data.characters = reader.readCharacters();
		this.state.data.scenes = sceneReader.getAllScenes(this.plugin);
		this.frontmatterKeyChanges = reader.readFrontmatterKeyChanges();

		// Właściciele własnych obszarów to pliki Class: Arc w folderze zakładki.
		// Czytając je osobnym readerem, trzymamy siatkę główną w czystości.
		this.state.customOwners.clear();
		this.state.customCols.clear();
		for (const area of this.state.customAreas) {
			const areaReader = new PlotGridReader(this.plugin.app, root, {
				folders: { arcs: [area.folder] },
				systemFieldMap: bookConfig?.systemFieldMap,
				fieldMappings: this.state.fieldMappings,
			});
			const prefix = `${area.folder.replace(/\\/g, '/').replace(/\/$/, '').toLowerCase()}/`;
			const owners = (await areaReader.readArcs())
				.filter(owner => owner.filePath.toLowerCase().startsWith(prefix));
			this.state.customOwners.set(area.id, owners);
			this.state.customCols.set(
				area.id,
				owners.map(owner => this.makeGridCol('Arc', 'arc', owner))
					.sort((a, b) => a.source.columnOrder - b.source.columnOrder),
			);
		}

		const normalizedRoot = root.toLowerCase();
		const legendFile = this.plugin.app.vault.getMarkdownFiles().find(file =>
			file.path.toLowerCase().startsWith(normalizedRoot)
			&& ['legenda', 'legend'].includes(file.basename.toLowerCase()));
		this.state.legendFilePath = legendFile?.path ?? null;

		// Syntetyczne mechaniki zachowujemy tylko jako fallback dla niezmigrowanych beatów.
		if (this.state.data.beats.some(b => (b.legacyCellKeys?.length ?? 0) > 0)) {
			const existingIds = new Set([
				...this.state.data.arcs.map(a => a.id.toLowerCase()),
				...this.state.data.subplots.map(s => s.id.toLowerCase()),
				...this.state.data.mechanics.map(m => m.id.toLowerCase()),
			]);
			const synthMechs = reader.synthesizeMissingColumns(this.state.data.beats, existingIds);
			this.state.data.mechanics = [...this.state.data.mechanics, ...synthMechs];
		}

		// Zaktualizuj mapę przyjaznych etykiet dla dekoracji kłódek w edytorze beatów.
		this.refreshSectionLabelMap();

		this.isLoaded = true;
		this.state.data.cols = this.buildCols();
		this.runValidation();
		// Kliknięcie karty w panelu plików przed zakończeniem ładowania
		// zostaje zastosowane, gdy dane kolumn są już dostępne.
		const pendingPath = this.pendingColumnPath;
		this.pendingColumnPath = null;
		if (pendingPath) this.selectColumnFromFile(pendingPath);
		// Przy otwarciu PlotGridu nie zaznaczamy żadnej komórki — widok
		// pokazuje ogólne liczniki i walidację.
		this.renderShell();
		this.activeQuickEditModal?.refresh();
		this.onStateChange?.();
	}

	/** Otwiera kreator pliku — kontrakt klasy pochodzi z rejestru encji. */
	private openCreateEntity(className: string, folderOverride?: string): void {
		const project = this.plugin.projectManager.getActiveProject();
		if (!project) return;
		const spec = getEntitySpec(className, {
			order: this.state.data.beats.length + 1,
			beatModel: this.plugin.structureManager.getActiveProfile()?.name ?? 'Story Beat',
		});
		if (!spec) {
			new Notice(`Nieobsługiwana klasa: ${className}`);
			return;
		}

		const bookFile = this.plugin.bookConfigService.getBookFile(project.filePath);
		const config = bookFile ? this.plugin.bookConfigService.getConfigFromCache(bookFile) : null;
		const folder = folderOverride || config?.folders?.[spec.role] || `${project.rootFolder}/${spec.fallbackFolder}`;

		new CreateEntityModal(this.plugin.app, {
			className,
			fields: spec.fields,
			prepare: async () => { await this.plugin.bookService.ensureFolder(folder); },
			buildFilePath: (values) => {
				const raw = values[spec.nameKey] || `Nowy ${className}`;
				const name = raw.replace(/[\\/:*?"<>|]/g, '-').trim() || `Nowy ${className}`;
				const orderValue = Number(values['Order']);
				const prefix = spec.beatPrefix && Number.isFinite(orderValue) && orderValue > 0
					? `${String(orderValue).padStart(2, '0')} - ` : '';
				return `${folder}/${prefix}${name}.md`;
			},
			onCreated: (path) => { void this.afterEntityCreated(path, className); },
		}).open();
	}

	private async afterEntityCreated(path: string, className: string): Promise<void> {
		await this.loadData();
		const data = this.state.data;
		switch (className) {
			case 'Beat':
				this.state.selectBeat(path);
				break;
			case 'Scene':
				this.state.selectScene(path);
				break;
			case 'Arc': {
				const arc = data.arcs.find(item => item.filePath === path);
				if (arc) this.state.selectColumn(arc.id, 'arc');
				break;
			}
			case 'Subplot': {
				const subplot = data.subplots.find(item => item.filePath === path);
				if (subplot) this.state.selectColumn(subplot.id, 'subplot');
				break;
			}
			case 'Mechanic': {
				const mechanic = data.mechanics.find(item => item.filePath === path);
				if (mechanic) this.state.selectColumn(mechanic.id, 'mechanic');
				break;
			}
			case 'Secret': {
				const secret = data.secrets.find(item => item.filePath === path);
				if (secret) this.state.selectSecret(secret.id);
				break;
			}
			case 'Character': {
				this.state.selectCharacter(path);
				break;
			}
		}
		this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_DATA_CHANGED as any);
		this.renderShell();
		this.activeQuickEditModal?.refresh();
		this.onStateChange?.();
	}

	private createNewBeat(): void {
		this.openCreateEntity('Beat');
	}

	/** Menu klasy w nagłówku otwiera kreator dla wybranego typu pliku. */
	private createFileOfClass(className: string, folderOverride?: string): void {
		this.openCreateEntity(className, folderOverride);
	}

	/** Etap 8.6: zakładka własna = folder + wpisy w pliku książki. */
	private createArea(): void {
		const project = this.plugin.projectManager.getActiveProject();
		const bookFile = project ? this.plugin.bookConfigService.getBookFile(project.filePath) : null;
		const rootFolder = project?.rootFolder;
		if (!rootFolder || !bookFile) {
			new Notice('Najpierw wybierz książkę z plikiem frontmattera.');
			return;
		}
		const config = this.plugin.bookConfigService.getConfigFromCache(bookFile);
		new CreateAreaModal(this.plugin.app, {
			existingNames: this.state.customAreas.map(area => area.name),
			onSubmit: async (name, color) => {
				const base = slugifyAreaName(name);
				const used = new Set(config?.customAreas ?? []);
				let id = base;
				let suffix = 2;
				while (used.has(id)) id = `${base}-${suffix++}`;
				const folder = `${rootFolder.replace(/\\/g, '/').replace(/\/$/, '')}/${id}`;
				await this.plugin.bookService.ensureFolder(folder);
				await this.plugin.bookConfigService.patchConfig(bookFile, {
					customAreas: [...used, id],
					customAreaFolders: { ...(config?.customAreaFolders ?? {}), [id]: folder },
					customAreaNames: { ...(config?.customAreaNames ?? {}), [id]: name },
					customAreaColors: { ...(config?.customAreaColors ?? {}), [id]: color },
				});
				await this.reload();
				const tabId = toCustomTabId(id);
				this.state.switchTab(tabId);
				this.plugin.areaManager.setActiveTab('plotgrid', tabId);
				this.renderShell();
				this.onStateChange?.();
				new Notice(`Utworzono zakładkę „${name}".`);
			},
		}).open();
	}

	/** Przenosi beat w listie i zapisuje nową kolejność w polach `Order`. */
	private async reorderBeats(sourcePath: string, targetPath: string): Promise<void> {
		const beats = [...this.state.data.beats];
		const from = beats.findIndex(beat => beat.filePath === sourcePath);
		const to = beats.findIndex(beat => beat.filePath === targetPath);
		if (from < 0 || to < 0 || from === to) return;

		const [moved] = beats.splice(from, 1);
		beats.splice(to, 0, moved!);

		try {
			for (let i = 0; i < beats.length; i++) {
				const beat = beats[i]!;
				if (beat.order === i + 1) continue;
				const file = this.plugin.app.vault.getAbstractFileByPath(beat.filePath);
				if (!(file instanceof TFile)) continue;
				await this.plugin.app.fileManager.processFrontMatter(file, fm => {
					fm['Order'] = i + 1;
				});
			}
			await this.loadData();
		} catch (error) {
			new Notice(`Nie udało się zmienić kolejności: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	private refreshSectionLabelMap(): void {
		const register = (
			kind: PlotGridColumnKind,
			col: Arc | Subplot | Mechanic,
		): void => {
			this.plugin.beatSectionLabels.set(buildSectionId(kind, col.id, null), col.nazwa);
			for (const sub of columnSubcolumns(col)) {
				this.plugin.beatSectionLabels.set(
					buildSectionId(kind, col.id, sub.slug),
					`${col.nazwa} · ${sub.label}`,
				);
			}
		};
		for (const arc of this.state.data.arcs) register('arc', arc);
		for (const sub of this.state.data.subplots) register('subplot', sub);
		for (const mech of this.state.data.mechanics) register('mechanic', mech);
	}

	/** Tworzy `GridCol` z encji — współdzielone przez siatkę i własne obszary. */
	private makeGridCol(
		type: 'Arc' | 'Subplot' | 'Mechanic',
		kind: PlotGridColumnKind,
		source: Arc | Subplot | Mechanic,
	): GridCol {
		const allSubs = columnSubcolumns(source);
		const visible = visibleColumnSubcolumns(source);
		const hasSubcolumns = allSubs.length > 0;
		const leaves: Array<string | null> = visible.length > 0
			? visible.map(s => s.slug)
			: [null];
		if (hasSubcolumns && hasUnassignedSectionEntries(this.state.data.beats, source.id, kind)) {
			leaves.push(null);
		}
		const leafLabels = new Map(allSubs.map(s => [s.slug, s.label]));
		return {
			type,
			source,
			leaves,
			hasSubcolumns,
			leafLabels,
			color: source.kolor,
		};
	}

	private buildCols(): GridCol[] {
		const cols: GridCol[] = [];
		for (const arc of this.state.data.arcs) cols.push(this.makeGridCol('Arc', 'arc', arc));
		for (const sub of this.state.data.subplots) cols.push(this.makeGridCol('Subplot', 'subplot', sub));
		for (const mech of this.state.data.mechanics) cols.push(this.makeGridCol('Mechanic', 'mechanic', mech));

		return cols.sort((a, b) => a.source.columnOrder - b.source.columnOrder);
	}

	private runValidation(): void {
		this.state.data.validation = validatePlotGrid(
			this.state.data.beats,
			this.state.data.arcs,
			this.state.data.subplots,
			this.state.data.mechanics,
			this.state.data.secrets,
			this.state.data.scenes,
			this.state.fieldMappings,
			this.state.data.characters,
			this.frontmatterKeyChanges,
			this.state.data.decisions,
		);
	}

	// =========================================================================
	// Kreator i edycja kolumn (podkolumn)
	// =========================================================================

	private columnRef(col: GridCol): PlotGridColumnRef {
		return {
			filePath: col.source.filePath,
			id: col.source.id,
			kind: col.type.toLowerCase() as PlotGridColumnKind,
			label: col.source.nazwa,
		};
	}

	/** Dodaje podkolumnę do istniejącego pliku Arc/Subplot/Mechanic (z wyborem właściciela). */
	private addColumn(): void {
		const cols = this.state.data.cols;
		if (cols.length === 0) {
			new Notice('Najpierw utwórz plik Arc, Subplot lub Mechanic.');
			return;
		}
		new SubcolumnModal(this.plugin.app, {
			title: 'Nowa podkolumna',
			label: 'Nazwa podkolumny',
			submitLabel: 'Dodaj',
			hint: 'Kolumna jest dopisywana do wybranego pliku — nie powstaje nowy plik.',
			choices: cols.map(col => ({
				value: col.source.filePath,
				label: `${col.type}: ${col.source.nazwa}`,
			})),
			choiceLabel: 'Właściciel kolumny',
			onSubmit: (name, filePath) => {
				const col = cols.find(item => item.source.filePath === filePath);
				if (col) this.addSubcolumnTo(col, name);
			},
		}).open();
	}

	/**
	 * Krok 8.3 planu PlotGrid: „+ Kolumna" w widokach Arcs / Subplots / Mechanics
	 * dopisuje podkolumnę do aktywnego właściciela — bez wyboru pliku.
	 */
	private addColumnToActive(ownerId: string, cols?: GridCol[]): void {
		const col = (cols ?? this.state.data.cols).find(item => item.source.id === ownerId);
		if (!col) {
			new Notice('Nie znaleziono właściciela kolumny.');
			return;
		}
		new SubcolumnModal(this.plugin.app, {
			title: 'Nowa podkolumna',
			label: 'Nazwa podkolumny',
			submitLabel: 'Dodaj',
			hint: `Kolumna zostanie dopisana do „${col.source.nazwa}" — nie powstaje nowy plik.`,
			onSubmit: name => this.addSubcolumnTo(col, name),
		}).open();
	}

	/** Wspólny zapis podkolumny dla macierzy i widoków kolumn (kroki 8.3 i 8.4). */
	private addSubcolumnTo(col: GridCol, name: string): void {
		const allSubs = columnSubcolumns(col.source);
		const norm = normalizeSubcolumnName(name);
		const dup = allSubs.find(s => normalizeSubcolumnName(s.label) === norm);
		if (dup && !(col.source.hiddenSubcolumnSlugs ?? []).includes(dup.slug)) {
			new Notice(`Podkolumna kolidująca z „${dup.label}" już istnieje.`);
			return;
		}

		const ref = this.columnRef(col);
		const hasExistingUnassigned = hasUnassignedSectionEntries(this.state.data.beats, col.source.id, ref.kind);

		const runAdd = (moveEntries: boolean): void => {
			void this.writer.addSubcolumn(
				ref,
				name,
				moveEntries ? { moveUnassignedFromBeats: this.state.data.beats } : undefined,
			)
				.then(() => this.reload())
				.catch(err => new Notice(err instanceof Error ? err.message : String(err)));
		};

		if (hasExistingUnassigned) {
			new SubcolumnChoiceModal(this.plugin.app, {
				title: 'Istniejące wpisy w kolumnie',
				message: `Kolumna „${col.source.nazwa}" ma już wpisy bez podkolumny. Co z nimi zrobić po dodaniu „${name}"?`,
				choices: [
					{
						label: `Przenieś do „${name}"`,
						primary: true,
						onSelect: () => runAdd(true),
					},
					{
						label: 'Zostaw w „(bez podkolumny)"',
						onSelect: () => runAdd(false),
					},
					{
						label: 'Anuluj',
						onSelect: () => {},
					},
				],
			}).open();
			return;
		}

		runAdd(false);
	}

	private openMoveUnassignedEntries(colId: string): void {
		const col = this.state.findGridCol(colId);
		if (!col) {
			new Notice('Nie znaleziono kolumny.');
			return;
		}
		const targets = columnSubcolumns(col.source);
		const beats = this.state.data.beats.flatMap(beat => {
			const entryCount = cellValue(
				beat,
				col.source.id,
				null,
				col.type.toLowerCase() as PlotGridColumnKind,
			).length;
			return entryCount > 0 ? [{ beatName: beat.name, entryCount }] : [];
		});
		if (targets.length === 0 || beats.length === 0) {
			new Notice('Brak wpisów lub podkolumn docelowych do przeniesienia.');
			return;
		}
		const defaultSlug = defaultSubcolumnSlugFor(col.source);
		new MoveUnassignedEntriesModal(
			this.plugin.app,
			beats,
			targets.map(target => ({ slug: target.slug, label: target.label })),
			defaultSlug,
			async targetSlug => {
				const result = await this.writer.moveUnassignedEntries(
					this.columnRef(col),
					targetSlug,
					this.state.data.beats,
				);
				await this.reload();
				return result.affectedBeats;
			},
		).open();
	}

	private openSecretBeatLinkProposal(secretId: string): void {
		const secret = this.state.data.secrets.find(item => item.id === secretId);
		if (!secret) {
			new Notice(`Nie znaleziono sekretu „${secretId}".`);
			return;
		}
		const proposal = proposeSecretBeatLinks(secret, this.state.data.beats);
		new LinkSecretBeatsModal(
			this.plugin.app,
			secret.id,
			proposal.beats,
			proposal.unmatchedTokens,
			async () => {
				await this.writer.linkSecretToBeats(secret, proposal.beats);
				await this.reload();
			},
		).open();
	}

	// =========================================================================
	// Mapowanie pól i własne definicje podkolumn
	// =========================================================================

	/** Edytor mapowań zapisywanych w pliku książki (`plotgrid_field_map`). */
	private openFieldMappingModal(): void {
		const project = this.plugin.projectManager.getActiveProject();
		const bookFile = project ? this.plugin.bookConfigService.getBookFile(project.filePath) : null;
		if (!bookFile) {
			new Notice('Najpierw wybierz książkę z plikiem frontmattera.');
			return;
		}

		new FieldMappingModal(this.plugin.app, {
			mappings: this.state.fieldMappings,
			detectedFields: this.state.detectedBeatFields,
			columns: this.state.data.cols.map(col => ({
				id: col.source.id,
				label: col.source.nazwa,
				kind: col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic',
				subs: col.leaves.filter((sub): sub is string => !!sub),
			})),
			secrets: this.state.data.secrets.map(secret => ({
				id: secret.id,
				label: secret.tytul || secret.id,
			})),
			onSubmit: async (mappings) => {
				await this.plugin.bookConfigService.patchConfig(bookFile, { fieldMappings: mappings });
				await this.reload();
				new Notice('Zapisano mapowanie pól książki.');
			},
		}).open();
	}

	/** Edytor lub kreator własnej definicji podkolumny/aspektu arcu. */
	private openArcDefinitionModal(arcId: string, sub?: string, mirrorPartnerId?: string): void {
		const arc = this.state.data.arcs.find(item => item.id === arcId);
		if (!arc?.filePath) {
			new Notice('Nie znaleziono pliku łuku.');
			return;
		}
		const isCreate = !sub;
		const partner = mirrorPartnerId
			? this.state.data.arcs.find(item => item.id === mirrorPartnerId)
			: undefined;
		const meta = sub ? arc.definitionMeta?.[sub] : undefined;
		const existingNames = collectArcAspectNames(arc);

		new ArcDefinitionModal(this.plugin.app, {
			arcName: arc.nazwa,
			mode: isCreate ? 'create' : 'edit',
			sub: sub ?? '',
			tekst: sub ? (arc.definitions?.[sub] ?? '') : '',
			stan: sub ? (meta?.stan ?? arc.aspektyStan?.[sub] ?? '') : '',
			uwagi: sub ? (meta?.uwagi ?? arc.uwagi?.[sub] ?? '') : '',
			lustro: sub ? (arc.lustro?.[sub] ?? partner?.lustro?.[sub] ?? '') : '',
			isSubcolumn: sub ? arc.podkolumny.includes(sub) : true,
			existingNames,
			mirrorPartnerName: partner?.nazwa,
			onSubmit: async (payload) => {
				await this.arcDefinitionWriter.setDefinition(arc.filePath, payload.name, {
					tekst: payload.tekst,
					stan: payload.stan,
					uwagi: payload.uwagi,
					lustro: payload.lustro,
					addAsSubcolumn: payload.addAsSubcolumn,
				});
				if (payload.mirrorSyncToPartner && partner?.filePath) {
					await this.arcDefinitionWriter.setDefinition(partner.filePath, payload.name, {
						lustro: payload.lustro,
					});
				}
				this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_DATA_CHANGED as any);
				await this.reload();
				new Notice(isCreate
					? `Dodano definicję „${payload.name}".`
					: `Zapisano definicję „${payload.name}".`);
			},
			onDelete: !isCreate && sub
				? async () => {
					await this.arcDefinitionWriter.removeDefinition(arc.filePath, sub);
					this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_DATA_CHANGED as any);
					await this.reload();
					new Notice(`Usunięto definicję „${sub}".`);
				}
				: undefined,
		}).open();
	}

	/** Otwiera plik postaci przypisanej jako właściciel łuku. */
	private openArcOwner(ownerName: string): void {
		const project = this.plugin.projectManager.getActiveProject();
		const root = project?.rootFolder?.toLowerCase().replace(/\/$/, '') ?? '';
		const targetNorm = ownerName.trim().toLowerCase();
		const match = this.plugin.app.vault.getMarkdownFiles().find(file => {
			if (root && !file.path.toLowerCase().startsWith(root)) return false;
			if (file.basename.toLowerCase() === targetNorm) return true;
			const fmName = this.plugin.app.metadataCache.getFileCache(file)?.frontmatter?.['name'];
			return typeof fmName === 'string' && fmName.trim().toLowerCase() === targetNorm;
		});
		if (match) {
			void this.plugin.app.workspace.openLinkText(match.path, '', false);
		} else {
			void this.plugin.app.workspace.openLinkText(ownerName, project?.filePath ?? '', false);
		}
	}

	/** Zapisuje pojedyncze pole frontmattera w wybranym pliku projektu. */
	private async saveFrontmatterField(
		filePath: string,
		key: string,
		rawValue: string,
		type: EditableFieldType,
	): Promise<void> {
		const saved = await writeFrontmatterField(this.plugin.app, filePath, key, rawValue, type);
		if (!saved) return;
		this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_DATA_CHANGED as any);
		await this.loadData();
		this.renderShell();
	}

	private async moveSubcolumn(col: GridCol, subSlug: string, delta: number): Promise<void> {
		const slugs = col.leaves.filter((leaf): leaf is string => !!leaf);
		const from = slugs.indexOf(subSlug);
		const to = from + delta;
		if (from < 0 || to < 0 || to >= slugs.length) return;
		const next = [...slugs];
		next.splice(to, 0, ...next.splice(from, 1));
		await this.writer.reorderSubcolumns(this.columnRef(col), next);
		await this.reload();
	}

	/** Menu nagłówka kolumny: zmiana nazwy, kolejność, ukrycie, scalanie, usunięcie. */
	private showColumnMenu(col: GridCol, sub: string | null, event: MouseEvent): void {
		const ref = this.columnRef(col);
		const menu = new Menu();

		if (sub) {
			const subLabel = subcolumnLabelFor(col.source, sub) ?? sub;
			const allSubs = columnSubcolumns(col.source);
			const otherSubs = allSubs.filter(s => s.slug !== sub);

			menu.addItem(item => item
				.setTitle('Zmień nazwę...')
				.setIcon('pencil')
				.onClick(() => {
					new SubcolumnModal(this.plugin.app, {
						title: 'Zmień nazwę podkolumny',
						label: 'Nowa nazwa',
						initialValue: subLabel,
						onSubmit: next => {
							if (next === subLabel) return;
							void this.writer.renameSubcolumn(ref, sub, next, this.state.data.beats, true)
								.then(result => {
									new Notice(`Zmieniono nazwę. Zaktualizowano nagłówki w ${result.affectedBeats} beatach.`);
									return this.reload();
								})
								.catch(err => new Notice(err instanceof Error ? err.message : String(err)));
						},
					}).open();
				}));
			menu.addItem(item => item
				.setTitle('Przesuń w lewo')
				.setIcon('arrow-left')
				.onClick(() => void this.moveSubcolumn(col, sub, -1)));
			menu.addItem(item => item
				.setTitle('Przesuń w prawo')
				.setIcon('arrow-right')
				.onClick(() => void this.moveSubcolumn(col, sub, 1)));
			menu.addItem(item => item
				.setTitle('Ukryj')
				.setIcon('eye-off')
				.onClick(() => void this.writer.hideSubcolumn(ref, sub).then(() => this.reload())));

			if (otherSubs.length > 0) {
				menu.addItem(item => item
					.setTitle('Scal z inną...')
					.setIcon('merge')
					.onClick(() => {
						new SubcolumnPickerModal(this.plugin.app, {
							title: `Scal „${subLabel}"`,
							description: 'Wpisy tej podkolumny zostaną dopisane na koniec wybranej podkolumny docelowej, a źródło zostanie usunięte. Przed zmianą powstanie kopia zapasowa.',
							label: 'Podkolumna docelowa',
							choices: otherSubs.map(s => ({ value: s.slug, label: s.label })),
							submitLabel: 'Scal',
							onSubmit: targetSlug => {
								void this.writer.mergeSubcolumn(ref, sub, targetSlug, this.state.data.beats)
									.then(result => {
										new Notice(`Scalono podkolumnę (zaktualizowano ${result.affectedBeats} beatów).`);
										return this.reload();
									})
									.catch(err => new Notice(err instanceof Error ? err.message : String(err)));
							},
						}).open();
					}));
			}

			menu.addSeparator();
			menu.addItem(item => item
				.setTitle('Usuń...')
				.setIcon('trash')
				.onClick(() => {
					const secId = buildSectionId(ref.kind, ref.id, sub);
					let beatCount = 0;
					let entryCount = 0;
					for (const beat of this.state.data.beats) {
						const vals = cellValue(beat, ref.id, sub, ref.kind);
						if (vals.length > 0 || beat.bodySectionIds?.includes(secId)) {
							beatCount++;
							entryCount += vals.length;
						}
					}
					new ConfirmModal(this.plugin.app, {
						title: 'Usuń podkolumnę',
						message: `Usunąć „${subLabel}"? Wpisy (${entryCount}) w ${beatCount} beatach zostaną usunięte. Przed zmianą powstaną kopie w .feather-flame/backups/.`,
						confirmLabel: 'Usuń',
						onConfirm: () => {
							void this.writer.removeSubcolumn(ref, sub, this.state.data.beats)
								.then(result => {
									new Notice(`Usunięto podkolumnę z ${result.affectedBeats} beatów.`);
									return this.reload();
								});
						},
					}).open();
				}));
		} else {
			menu.addItem(item => item
				.setTitle('Dodaj podkolumnę...')
				.setIcon('plus')
				.onClick(() => this.addColumn()));

			const hiddenSlugs = col.source.hiddenSubcolumnSlugs ?? [];
			for (const slug of hiddenSlugs) {
				const label = subcolumnLabelFor(col.source, slug) ?? slug;
				menu.addItem(item => item
					.setTitle(`Przywróć: ${label}`)
					.setIcon('eye')
					.onClick(() => void this.writer.unhideSubcolumn(ref, slug).then(() => this.reload())));
			}

			menu.addItem(item => item
				.setTitle('Ukryj całą kolumnę')
				.setIcon('eye-off')
				.onClick(() => {
					this.state.hiddenCols.add(col.source.id);
					this.persistViewState();
					this.renderShell();
				}));
		}
		menu.showAtMouseEvent(event);
	}

	// =========================================================================
	// Zaznaczanie komórek i otwarcie edytora podwójnym kliknięciem
	// =========================================================================

	/** Zaznacza komórkę od razu, ale odracza przebudowę DOM, by zdążyć wyłapać dblclick. */
	private selectCellWithDelay(
		beatFilePath: string,
		colId: string,
		sub: string | null,
		colType: 'arc' | 'subplot' | 'mechanic',
	): void {
		this.state.selectCell(beatFilePath, colId, sub, colType);
		if (this.cellClickTimer !== null) window.clearTimeout(this.cellClickTimer);
		this.cellClickTimer = window.setTimeout(() => {
			this.cellClickTimer = null;
			this.renderShell();
		}, 220);
	}

	/** Podwójne kliknięcie komórki — otwiera wyskakujący edytor komórki. */
	private editCell(
		beatFilePath: string,
		colId: string,
		sub: string | null,
		colType: 'arc' | 'subplot' | 'mechanic',
	): void {
		if (this.cellClickTimer !== null) {
			window.clearTimeout(this.cellClickTimer);
			this.cellClickTimer = null;
		}
		this.openDetailsPopup({ kind: 'cell', beatFilePath, colId, sub, colType });
	}

	// =========================================================================
	// Renderowanie powłoki (Shell)
	// =========================================================================

	private renderShell(): void {
		// Zapisz przewijanie aktualnie wyświetlanej zakładki, zanim DOM zostanie zniszczony.
		this.captureScroll();
		this.container.empty();
		this.container.addClass('ff-plotgrid-root');

		const project = this.plugin.projectManager.getActiveProject();
		if (!project) return;

		// Pasek zakładek i kontrolek nad tabelą (styl Notion, bez zewnętrznego topbara)
		renderPlotGridHeader(this.container, this.state, project, this.getHeaderCallbacks());

		// Obszar roboczy: Widok Główny + Prawy Drawer
		const workspace = this.container.createDiv('ff-pg-workspace');
		const viewContainer = workspace.createDiv('ff-pg-active-view-container');

		switch (this.state.activeTab) {
			case 'plotgrid':
				renderPlotGridMatrixView(viewContainer, this.state, {
					onSelectCell: (beatFilePath, colId, sub, colType) =>
						this.selectCellWithDelay(beatFilePath, colId, sub, colType),
					onEditCell: (beatFilePath, colId, sub, colType) =>
						this.editCell(beatFilePath, colId, sub, colType),
					onSelectColumn: (colId, colType, sub) => {
						this.state.selectColumn(colId, colType, sub);
						this.renderShell();
					},
					onEditColumn: (colId, colType, sub) => {
						this.openDetailsPopup({ kind: 'column', colId, colType, sub });
					},
					onSelectSecret: (secretId) => {
						this.state.selectSecret(secretId);
						this.renderShell();
					},
					onSelectBeat: (beatFilePath) => {
						this.state.selectBeat(beatFilePath);
						this.renderShell();
					},
					onEditBeat: (beatFilePath) => {
						this.openDetailsPopup({ kind: 'beat', beatFilePath });
					},
					onAddBeat: () => void this.createNewBeat(),
					onReorderBeat: (source, target) => void this.reorderBeats(source, target),
					onCreateFile: (className) => void this.createFileOfClass(className),
					onColumnMenu: (col, sub, event) => this.showColumnMenu(col, sub, event),
					onFilterColumns: (anchorEl) => this.showColumnFilterPopover(anchorEl),
				});
				break;

			case 'beats':
				renderPlotGridBeatsView(viewContainer, this.state, {
					onSelectBeat: (beatFilePath) => {
						this.state.selectBeat(beatFilePath);
						this.renderShell();
					},
					onEditBeat: (beatFilePath) => {
						this.openDetailsPopup({ kind: 'beat', beatFilePath });
					},
					onSelectSecret: (secretId) => {
						this.state.selectSecret(secretId);
						this.renderShell();
					},
					onMapFields: () => this.openFieldMappingModal(),
				});
				break;

			case 'scenes':
				renderPlotGridScenesView(viewContainer, this.state, {
					onSelectScene: (sceneFilePath) => {
						this.state.selectScene(sceneFilePath);
						this.renderShell();
					},
					onEditScene: (sceneFilePath) => {
						this.openDetailsPopup({ kind: 'scene', sceneFilePath });
					},
				});
				break;

			case 'arcs':
				renderPlotGridArcsView(viewContainer, this.state, {
					onSelectColumn: (arcId, sub) => {
						this.state.selectedArcId = arcId;
						this.state.selectColumn(arcId, 'arc', sub);
						this.renderShell();
					},
					onEditColumn: (arcId, sub) => {
						this.openDetailsPopup({ kind: 'column', colId: arcId, colType: 'arc', sub });
					},
					onEditBeat: (beatFilePath) => {
						this.openDetailsPopup({ kind: 'beat', beatFilePath });
					},
					onSelectCell: (beatFilePath, colId, sub, colType) =>
						this.selectCellWithDelay(beatFilePath, colId, sub, colType),
					onEditCell: (beatFilePath, colId, sub, colType) =>
						this.editCell(beatFilePath, colId, sub, colType),
					onEditDefinition: (arcId, sub, mirrorPartnerId) =>
						this.openArcDefinitionModal(arcId, sub, mirrorPartnerId),
					onOpenOwner: (ownerName) => this.openArcOwner(ownerName),
					onOpenWorldCharacters: (arcId, ownerName) =>
						void this.plugin.openWorldbuildingCharacters({ arcId, ownerName }),
					onRefreshView: () => this.renderShell(),
					onAddColumn: (ownerId) => this.addColumnToActive(ownerId),
					onColumnMenu: (col, sub, event) => this.showColumnMenu(col, sub, event),
				});
				break;

			case 'subplots':
				renderPlotGridSubplotsView(viewContainer, this.state, {
					onSelectColumn: (subplotId, sub) => {
						this.state.selectedSubplotId = subplotId;
						this.state.selectColumn(subplotId, 'subplot', sub);
						this.renderShell();
					},
					onEditColumn: (subplotId, sub) => {
						this.openDetailsPopup({ kind: 'column', colId: subplotId, colType: 'subplot', sub });
					},
					onEditBeat: (beatFilePath) => {
						this.openDetailsPopup({ kind: 'beat', beatFilePath });
					},
					onSelectCell: (beatFilePath, colId, sub, colType) =>
						this.selectCellWithDelay(beatFilePath, colId, sub, colType),
					onEditCell: (beatFilePath, colId, sub, colType) =>
						this.editCell(beatFilePath, colId, sub, colType),
					onAddColumn: (ownerId) => this.addColumnToActive(ownerId),
					onColumnMenu: (col, sub, event) => this.showColumnMenu(col, sub, event),
				});
				break;

			case 'mechanics':
				renderPlotGridMechanicsView(viewContainer, this.state, {
					onSelectColumn: (mechanicId, sub) => {
						this.state.selectedMechanicId = mechanicId;
						this.state.selectColumn(mechanicId, 'mechanic', sub);
						this.renderShell();
					},
					onEditColumn: (mechanicId, sub) => {
						this.openDetailsPopup({ kind: 'column', colId: mechanicId, colType: 'mechanic', sub });
					},
					onEditBeat: (beatFilePath) => {
						this.openDetailsPopup({ kind: 'beat', beatFilePath });
					},
					onSelectCell: (beatFilePath, colId, sub, colType) =>
						this.selectCellWithDelay(beatFilePath, colId, sub, colType),
					onEditCell: (beatFilePath, colId, sub, colType) =>
						this.editCell(beatFilePath, colId, sub, colType),
					onAddColumn: (ownerId) => this.addColumnToActive(ownerId),
					onColumnMenu: (col, sub, event) => this.showColumnMenu(col, sub, event),
				});
				break;

			case 'secrets':
				renderPlotGridSecretsView(viewContainer, this.state, {
					onSelectSecret: (secretId) => {
						this.state.selectSecret(secretId);
						this.renderShell();
					},
					onEditSecret: (secretId) => {
						this.openDetailsPopup({ kind: 'secret', secretId });
					},
					onSelectBeat: (beatFilePath) => {
						this.state.selectBeat(beatFilePath);
						this.renderShell();
					},
					onToggleSecretEvent: async (beatFilePath, secretId, kind) => {
						const secret = this.state.data.secrets.find(s => s.id === secretId);
						const added = await this.writer.toggleSecretEvent(
							beatFilePath,
							{ id: secretId, filePath: secret?.filePath },
							kind,
						);
						await this.reload();
						new Notice(added
							? `Dodano zdarzenie (${kind}) dla ${secretId}.`
							: `Usunięto zdarzenie (${kind}) dla ${secretId}.`);
					},
					onRefreshView: () => this.renderShell(),
				});
				break;

			case 'characters':
				renderPlotGridCharactersView(viewContainer, this.state, {
					onSelectCharacter: (characterFilePath) => {
						this.state.selectCharacter(characterFilePath);
						this.renderShell();
					},
					onEditCharacter: (characterFilePath) => {
						this.openDetailsPopup({ kind: 'character', characterFilePath });
					},
					onOpenFile: (filePath) => void this.plugin.app.workspace.openLinkText(filePath, '', false),
					onRefreshView: () => this.renderShell(),
				});
				break;

			case 'decisions':
				renderDecisionsView(viewContainer, this.state, {
					onNewDecision: () => this.editDecision(),
					onEditDecision: (filePath) => this.editDecision(filePath),
					onOpenFile: (filePath) => void this.plugin.app.workspace.openLinkText(filePath, '', false),
					onOpenDecision: (id) => {
						const decision = findDecisionById(this.state.data.decisions, id);
						if (decision) {
							this.editDecision(decision.filePath);
						} else {
							new Notice(`Brak decyzji o id „${id}".`);
						}
					},
					onShowBeat: (beatFilePath) => {
						this.state.switchTab('plotgrid');
						this.plugin.areaManager.setActiveTab('plotgrid', 'plotgrid');
						this.state.selectBeat(beatFilePath);
						this.renderShell();
						this.onStateChange?.();
					},
					onOpenTab: (tabId) => {
						this.state.switchTab(tabId);
						this.plugin.areaManager.setActiveTab('plotgrid', tabId);
						this.renderShell();
						this.onStateChange?.();
					},
					onMigrateUnlocks: () => this.openDecisionUnlockMigration(),
					onRefreshView: () => this.renderShell(),
				});
				break;

			default: {
				const areaId = fromCustomTabId(this.state.activeTab);
				const area = this.state.customAreas.find(item => item.id === areaId);
				if (!area) break;
				const cols = this.state.customCols.get(area.id) ?? [];
				renderPlotGridCustomAreaView(viewContainer, this.state, {
					area,
					cols,
					onSelectColumn: (colId, sub) => {
						this.state.selectedArcId = colId;
						this.state.selectColumn(colId, 'arc', sub);
						this.renderShell();
					},
					onSelectCell: (beatFilePath, colId, sub) =>
						this.selectCellWithDelay(beatFilePath, colId, sub, 'arc'),
					onEditCell: (beatFilePath, colId, sub) =>
						this.editCell(beatFilePath, colId, sub, 'arc'),
					onEditColumn: (colId, sub) => {
						this.openDetailsPopup({ kind: 'column', colId, colType: 'arc', sub });
					},
					onEditBeat: (beatFilePath) => {
						this.openDetailsPopup({ kind: 'beat', beatFilePath });
					},
					onColumnMenu: (col, sub, event) => this.showColumnMenu(col, sub, event),
					onAddColumn: (ownerId) => this.addColumnToActive(ownerId, cols),
					onCreateOwner: () => this.createFileOfClass('Arc', area.folder),
					onRefreshView: () => this.renderShell(),
				});
				break;
			}
		}

		// Kliknięcie poza elementami siatki czyści zaznaczenie — w sidebarze
		// pojawia się wtedy widok ogólny z licznikami i walidacją.
		this.container.onclick = (event: MouseEvent) => {
			const target = event.target as HTMLElement;
			if (target.closest('table, button, input, select, textarea, a, .ff-pg-cell-more-indicator')) return;
			if (!this.state.selection) return;
			this.state.selection = null;
			this.state.closeDrawer();
			this.plugin.getPlotGridDetailsView()?.clearContent();
			this.renderShell();
		};

		// 3. Przywróć pozycję przewijania i zaktualizuj szczegóły
		this.renderedTab = this.state.activeTab;
		this.restoreScroll();
		this.updateDetailsSidebar();
	}

	/** Zapisuje scrollLeft/scrollTop kontenerów tabel przed przebudową DOM. */
	private captureScroll(): void {
		if (!this.renderedTab) return;
		const wraps = Array.from(this.container.querySelectorAll<HTMLElement>('.ff-pg-scroll-wrap'));
		this.scrollPositions.set(
			this.renderedTab,
			wraps.map(wrap => ({ left: wrap.scrollLeft, top: wrap.scrollTop })),
		);
	}

	/** Odtwarza pozycję przewijania dla aktywnej zakładki po przebudowie DOM. */
	private restoreScroll(): void {
		const saved = this.scrollPositions.get(this.state.activeTab);
		if (!saved) return;
		const wraps = Array.from(this.container.querySelectorAll<HTMLElement>('.ff-pg-scroll-wrap'));
		saved.forEach((pos, index) => {
			const wrap = wraps[index];
			if (!wrap) return;
			wrap.scrollLeft = pos.left;
			wrap.scrollTop = pos.top;
		});
	}

	// =========================================================================
	// Prawy sidebar ze szczegółami PlotGrid
	// =========================================================================

	private async updateDetailsSidebar(): Promise<void> {
		// Nawet gdy nic nie jest zaznaczone, panel musi być otwarty — pokazuje
		// wtedy widok ogólny (liczniki i walidację).
		const detailsView = await this.plugin.openPlotGridDetails();
		if (!detailsView) return;
		detailsView.updateContent(this.state, this.getDrawerCallbacks());
	}

	/** Otwiera zaznaczenie (lub element wskazany z menu kolumny) w wyskakującym edytorze. */
	private openQuickEdit(selection?: PlotGridSelection): void {
		if (selection) {
			this.state.selection = selection;
			this.state.drawerMode = selection.kind === 'column' ? 'column' : 'cell';
			this.state.drawerOpen = true;
		}
		if (!this.state.selection) {
			new Notice('Najpierw wybierz komórkę, kolumnę lub inny element PlotGridu.');
			return;
		}
		const modal = new QuickEditModal(this.plugin.app, {
			state: this.state,
			callbacks: this.getDrawerCallbacks(),
			onAddSubcolumn: (col) => this.addColumnToActive(col.source.id, [col]),
			onOpenColumnMenu: (col, sub, event) => this.showColumnMenu(col, sub, event),
			onEditArcDefinition: (arcId, sub) => this.openArcDefinitionModal(arcId, sub),
		});
		const origOnClose = modal.onClose.bind(modal);
		modal.onClose = () => {
			if (this.activeQuickEditModal === modal) this.activeQuickEditModal = null;
			origOnClose();
		};
		this.activeQuickEditModal = modal;
		modal.open();
	}

	/** Otwiera ulepszone okno szczegółów (popup) — używa QuickEditModal. */
	private openDetailsPopup(selection: PlotGridSelection): void {
		this.openQuickEdit(selection);
	}

	private getDrawerCallbacks(): PlotGridDrawerCallbacks {
		return {
			onClose: () => {
				this.state.closeDrawer();
				this.state.selection = null;
				this.plugin.getPlotGridDetailsView()?.clearContent();
				this.renderShell();
			},
			onModeChange: (mode) => {
				if (mode === 'column' && this.state.selection?.kind === 'cell') {
					const sel = this.state.selection;
					this.state.selection = {
						kind: 'column',
						colId: sel.colId,
						colType: sel.colType,
						sub: sel.sub,
					};
				} else if (mode === 'cell' && this.state.selection?.kind === 'column') {
					const sel = this.state.selection;
					const colId = sel.colId;
					const colType = sel.colType;
					const col = this.state.findGridCol(colId);
					const sub = sel.sub !== undefined
						? sel.sub
						: (col ? defaultSubcolumnSlugFor(col.source) : null);

					let targetBeat = (this.state.lastSelectedCell && this.state.lastSelectedCell.colId.toLowerCase() === colId.toLowerCase())
						? this.state.data.beats.find(b => b.filePath === this.state.lastSelectedCell!.beatFilePath)
						: null;

					if (!targetBeat && col) {
						targetBeat = this.state.data.beats.find(b => cellValue(b, col.source.id, sub, colType).length > 0);
					}
					if (!targetBeat) {
						targetBeat = this.state.data.beats[0];
					}

					if (targetBeat && col) {
						this.state.selection = {
							kind: 'cell',
							beatFilePath: targetBeat.filePath,
							colId: col.source.id,
							sub,
							colType,
						};
						this.state.lastSelectedCell = { ...this.state.selection };
					}
				}
				this.state.drawerMode = mode;
				this.renderShell();
			},
			onOpenFile: (filePath) => {
				this.plugin.app.workspace.openLinkText(filePath, '', true);
			},
			onShowInPlotGrid: (colId, beatFilePath) => {
				this.state.switchTab('plotgrid');
				this.plugin.areaManager.setActiveTab('plotgrid', 'plotgrid');
				if (colId) {
					this.state.selectColumn(colId, 'arc');
				} else if (beatFilePath) {
					this.state.selectBeat(beatFilePath);
				}
				this.renderShell();
				this.onStateChange?.();
			},
			onShowBeat: (beatFilePath) => {
				this.state.switchTab('plotgrid');
				this.plugin.areaManager.setActiveTab('plotgrid', 'plotgrid');
				this.state.selectBeat(beatFilePath);
				this.renderShell();
				this.onStateChange?.();
			},
			...this.getEntryCallbacks(),
			onSaveField: (filePath, key, rawValue, type) =>
				this.saveFrontmatterField(filePath, key, rawValue, type),
			onMapFields: () => this.openFieldMappingModal(),
			onFixStructure: () => void this.openFixStructureModal(),
			onNormalizeFrontmatterKeys: source => this.openNormalizeFrontmatterKeysModal(source),
			onMoveUnassignedEntries: colId => this.openMoveUnassignedEntries(colId),
			onLinkSecretBeats: secretId => this.openSecretBeatLinkProposal(secretId),
			onOpenDecision: id => {
				const decision = findDecisionById(this.state.data.decisions, id);
				if (decision) this.editDecision(decision.filePath);
				else new Notice(`Brak decyzji o id „${id}".`);
			},
			onOpenTab: (tabId) => {
				this.state.switchTab(tabId);
				this.plugin.areaManager.setActiveTab('plotgrid', tabId);
				this.renderShell();
				this.onStateChange?.();
			},
			onRefreshOverview: () => this.updateDetailsSidebar(),
		};
	}

	private resolveCellMeta(beatFilePath: string, key: string): BeatCellMeta {
		const parsed = parseSectionId(key);
		if (!parsed) {
			return { ownerLabel: key };
		}
		const col = this.state.findGridCol(parsed.ownerId, parsed.kind);
		const ownerLabel = col?.source.nazwa ?? parsed.ownerId;
		const subLabel = parsed.subSlug && col
			? (subcolumnLabelFor(col.source, parsed.subSlug) ?? parsed.subSlug)
			: parsed.subSlug ?? undefined;
		const beat = this.state.data.beats.find(b => b.filePath === beatFilePath);
		const seedEntries = beat && col
			? cellValue(beat, col.source.id, parsed.subSlug, parsed.kind)
			: undefined;
		const seedStatuses = beat ? getEntryStatuses(beat, key) : undefined;
		return { ownerLabel, subLabel, seedEntries, seedStatuses };
	}

	/** Callbacki edycji wpisów komórek — zapisy idą do sekcji w treści beatu. */
	private getEntryCallbacks(): Pick<
		PlotGridDrawerCallbacks,
		'onAddEntry' | 'onEditEntry' | 'onDeleteEntry' | 'onSetEntryStatus'
	> {
		return {
			onAddEntry: async (beatFilePath, key, value) => {
				const file = this.plugin.app.vault.getAbstractFileByPath(beatFilePath);
				if (!(file instanceof TFile)) return;
				await this.writer.addEntry(beatFilePath, key, value, this.resolveCellMeta(beatFilePath, key));
				new Notice(`Dodano wpis w "${file.basename}".`);
				await this.loadData();
				this.renderShell();
			},
			onEditEntry: async (beatFilePath, key, index, value) => {
				const file = this.plugin.app.vault.getAbstractFileByPath(beatFilePath);
				if (!(file instanceof TFile)) return;
				await this.writer.editEntry(beatFilePath, key, index, value, this.resolveCellMeta(beatFilePath, key));
				new Notice(`Zapisano wpis w "${file.basename}".`);
				await this.loadData();
				this.renderShell();
			},
			onSetEntryStatus: async (beatFilePath, key, index, status) => {
				await this.writer.setEntryStatus(beatFilePath, key, index, status, this.resolveCellMeta(beatFilePath, key));
				await this.loadData();
				this.renderShell();
			},
			onDeleteEntry: async (beatFilePath, key, index) => {
				const file = this.plugin.app.vault.getAbstractFileByPath(beatFilePath);
				if (!(file instanceof TFile)) return;
				await this.writer.deleteEntry(beatFilePath, key, index, this.resolveCellMeta(beatFilePath, key));
				new Notice(`Usunięto wpis z "${file.basename}".`);
				await this.loadData();
				this.renderShell();
			},
		};
	}

	private async openFixStructureModal(): Promise<void> {
		const project = this.plugin.projectManager.getActiveProject();
		const bookFile = project ? this.plugin.bookConfigService.getBookFile(project.filePath) : null;
		const migrator = new PlotGridMigrationService(this.plugin.app, this.plugin);
		const plan = await migrator.preparePlan({
			arcs: this.state.data.arcs,
			subplots: this.state.data.subplots,
			mechanics: this.state.data.mechanics,
			beats: this.state.data.beats,
			fieldMappings: this.state.fieldMappings,
		});

		new FixStructureModal(this.plugin.app, plan, async arcAspectActions => {
			const report = await migrator.executePlan(
				plan,
				bookFile,
				this.state.fieldMappings,
				arcAspectActions,
			);
			await this.reload();
			return report;
		}).open();
	}

	private openNormalizeFrontmatterKeysModal(source: string): void {
		const plan = this.frontmatterKeyChanges.find(item => item.filePath === source);
		const file = this.plugin.app.vault.getAbstractFileByPath(source);
		if (!plan || !(file instanceof TFile)) {
			new Notice('Nie znaleziono pliku ani planu normalizacji kluczy.');
			return;
		}

		new NormalizeFrontmatterKeysModal(this.plugin.app, plan, async () => {
			const backupsCreated = await this.writer.backup([file]);
			if (backupsCreated !== 1) {
				throw new Error('Nie udało się utworzyć kopii zapasowej. Plik nie został zmieniony.');
			}
			await this.plugin.app.fileManager.processFrontMatter(file, fm => {
				normalizeFrontmatterKeys(fm, plan.changes);
			});
			await this.reload();
		}).open();
	}

	// =========================================================================
	// Kontrolki Topbara (Badges, Menu Widoku, Nowe elementy)
	// =========================================================================

	private getHeaderCallbacks(): PlotGridHeaderCallbacks {
		return {
			onTabChange: (tabId) => {
				this.state.switchTab(tabId);
				this.plugin.areaManager.setActiveTab('plotgrid', tabId);
				this.renderShell();
				this.onStateChange?.();
			},
			onRescan: async () => {
				new Notice('Ponowne skanowanie plików książki...');
				await this.reload();
			},
			onFilterColumns: (anchorEl) => {
				this.showColumnFilterPopover(anchorEl);
			},
			onAddColumn: () => this.addColumn(),
			onMapFields: () => this.openFieldMappingModal(),
			onFixStructure: () => void this.openFixStructureModal(),
			onCreateArea: () => this.createArea(),
			onCreateOwner: (areaId) => {
				const area = this.state.customAreas.find(item => item.id === areaId);
				if (area) this.createFileOfClass('Arc', area.folder);
			},
			onNewDecision: () => this.editDecision(),
			onNewBeat: () => this.handleNewEntity('Beat'),
			onNewScene: () => this.handleNewEntity('Scene'),
			onNewArc: () => this.handleNewEntity('Arc'),
			onNewSubplot: () => this.handleNewEntity('Subplot'),
			onNewMechanic: () => this.handleNewEntity('Mechanic'),
			onNewSecret: () => this.handleNewEntity('Secret'),
			onNewCharacter: () => this.handleNewEntity('Character'),
			onZoomIn: () => {
				this.state.zoomIn();
				this.renderShell();
			},
			onZoomOut: () => {
				this.state.zoomOut();
				this.renderShell();
			},
			onResetZoom: () => {
				this.state.resetZoom();
				this.renderShell();
			},
		};
	}

	buildTopbarControls(rightEl: HTMLElement): void {
		const project = this.plugin.projectManager.getActiveProject();
		if (!project) return;

		renderPlotGridTopbarControls(rightEl, this.state, project, this.getHeaderCallbacks());
	}

	// =========================================================================
	// Filtrowanie kolumn (Dropdown / Popover)
	// =========================================================================

	/** Zapisuje widoczność kolumn i tajemnic do pliku aktywnej książki. */
	private persistViewState(): void {
		const project = this.plugin.projectManager.getActiveProject();
		if (!project) return;
		const file = this.plugin.bookConfigService.getBookFile(project.filePath);
		if (!file) return;
		void this.plugin.bookConfigService.patchConfig(file, {
			hiddenColumns: [...this.state.hiddenCols],
			hiddenSecrets: this.state.hiddenSecrets,
		});
	}

	private showColumnFilterPopover(anchorEl: HTMLElement): void {
		const existing = document.querySelector('.ff-pg-filter-popover');
		if (existing) {
			existing.remove();
			return;
		}

		const popover = document.body.createDiv('ff-pg-filter-popover');
		const rect = anchorEl.getBoundingClientRect();
		popover.style.top = `${rect.bottom + 6}px`;
		if (rect.left + 260 > window.innerWidth) {
			popover.style.right = `${Math.max(10, window.innerWidth - rect.right)}px`;
			popover.style.left = 'auto';
		} else {
			popover.style.left = `${rect.left}px`;
		}

		popover.createDiv({ cls: 'ff-pg-popover-title', text: 'Widoczność kolumn' });

		const list = popover.createDiv('ff-pg-popover-list');
		for (const col of this.state.data.cols) {
			const id = col.source.id;
			const isHidden = this.state.hiddenCols.has(id);

			const item = list.createEl('label', { cls: 'ff-pg-popover-item' });
			const cb = item.createEl('input', { attr: { type: 'checkbox' } });
			cb.checked = !isHidden;

			const dot = item.createSpan({ cls: 'ff-pg-col-dot' });
			dot.style.background = col.color;
			item.createSpan({ text: col.source.nazwa });

			cb.addEventListener('change', () => {
				if (cb.checked) {
					this.state.hiddenCols.delete(id);
				} else {
					this.state.hiddenCols.add(id);
				}
				this.persistViewState();
				this.renderShell();
				this.onStateChange?.();
			});
		}

		// Przełącznik dla Tajemnic
		const secItem = list.createEl('label', { cls: 'ff-pg-popover-item' });
		const secCb = secItem.createEl('input', { attr: { type: 'checkbox' } });
		secCb.checked = !this.state.hiddenSecrets;
		const secDot = secItem.createSpan({ cls: 'ff-pg-col-dot' });
		secDot.style.background = 'var(--interactive-accent)';
		secItem.createSpan({ text: 'Tajemnice (Secrets)' });
		secCb.addEventListener('change', () => {
			this.state.hiddenSecrets = !secCb.checked;
			this.persistViewState();
			this.renderShell();
			this.onStateChange?.();
		});

		const closeHandler = (e: MouseEvent) => {
			if (!popover.contains(e.target as Node) && !anchorEl.contains(e.target as Node)) {
				popover.remove();
				document.removeEventListener('click', closeHandler);
			}
		};
		setTimeout(() => document.addEventListener('click', closeHandler), 10);
	}

	// =========================================================================
	// Skróty klawiszowe
	// =========================================================================

	private gridCells(): Array<Array<{
		beatFilePath: string;
		colId: string;
		sub: string | null;
		colType: 'arc' | 'subplot' | 'mechanic';
	}>> {
		const columns = this.state.data.cols.flatMap(col => {
			const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
			const leaves = col.leaves.length > 0 ? col.leaves : [null];
			return leaves.map(sub => ({ colId: col.source.id, sub, colType }));
		});
		return this.state.data.beats.map(beat => columns.map(col => ({
			beatFilePath: beat.filePath,
			...col,
		})));
	}

	private currentGridPosition(cells: ReturnType<PlotGridView['gridCells']>): { row: number; col: number } {
		const selection = this.state.selection;
		if (selection?.kind === 'cell') {
			const row = cells.findIndex(items => items.some(item => item.beatFilePath === selection.beatFilePath));
			const col = row >= 0
				? cells[row]!.findIndex(item => item.colId === selection.colId && item.sub === selection.sub)
				: 0;
			return { row: Math.max(0, row), col: Math.max(0, col) };
		}
		if (selection?.kind === 'beat') {
			const row = cells.findIndex(items => items[0]?.beatFilePath === selection.beatFilePath);
			return { row: Math.max(0, row), col: 0 };
		}
		if (selection?.kind === 'column') {
			const col = cells[0]?.findIndex(item => item.colId === selection.colId && item.sub === selection.sub) ?? 0;
			const remembered = this.state.lastSelectedCell;
			const row = remembered
				? cells.findIndex(items => items.some(item => item.beatFilePath === remembered.beatFilePath))
				: 0;
			return { row: Math.max(0, row), col: Math.max(0, col) };
		}
		return { row: 0, col: 0 };
	}

	/** Przesuwa zaznaczenie o wiersz/kolumnę w macierzy. */
	private moveSelection(dRow: number, dCol: number): void {
		if (this.state.activeTab !== 'plotgrid') return;
		const cells = this.gridCells();
		if (cells.length === 0 || cells[0]!.length === 0) return;

		const position = this.currentGridPosition(cells);
		const row = Math.min(Math.max(position.row + dRow, 0), cells.length - 1);
		const colCount = cells[row]!.length;
		const col = Math.min(Math.max(position.col + dCol, 0), colCount - 1);
		const target = cells[row]![col]!;

		this.state.selectCell(target.beatFilePath, target.colId, target.sub, target.colType);
		this.renderShell();
		this.container.querySelector('.ff-pg-matrix-cell.is-selected')
			?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	}

	/** Enter otwiera plik odpowiadający aktualnemu zaznaczeniu. */
	private openCurrentSelection(): void {
		const selection = this.state.selection;
		if (!selection) return;
		let path: string | undefined;
		switch (selection.kind) {
			case 'cell':
			case 'beat':
				path = selection.beatFilePath;
				break;
			case 'scene':
				path = selection.sceneFilePath;
				break;
			case 'column':
				path = this.state.findGridCol(selection.colId)?.source.filePath;
				break;
			case 'secret':
				path = this.state.data.secrets.find(secret => secret.id === selection.secretId)?.filePath;
				break;
			case 'character':
				path = selection.characterFilePath;
				break;
		}
		if (path) void this.plugin.app.workspace.openLinkText(path, '', false);
	}

	private setupKeyboardShortcuts(): void {
		if (this.keyHandler) return;
		this.keyHandler = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && this.state.selection) {
				this.state.closeDrawer();
				this.state.selection = null;
				this.plugin.getPlotGridDetailsView()?.clearContent();
				this.renderShell();
				return;
			}
			// Shift+Enter działa na każdej zakładce — otwiera edytor zaznaczenia w oknie.
			if (e.key === 'Enter' && e.shiftKey) {
				const focused = document.activeElement as HTMLElement | null;
				if (focused && (
					focused.matches('input, textarea, select') ||
					focused.isContentEditable ||
					focused.closest('.modal-container')
				)) return;
				e.preventDefault();
				this.openQuickEdit();
				return;
			}
			if (this.state.activeTab !== 'plotgrid') return;

			const active = document.activeElement as HTMLElement | null;
			if (active && (
				active.matches('input, textarea, select') ||
				active.isContentEditable ||
				active.closest('.modal-container')
			)) return;

			const moves: Record<string, [number, number]> = {
				ArrowUp: [-1, 0],
				ArrowDown: [1, 0],
				ArrowLeft: [0, -1],
				ArrowRight: [0, 1],
			};
			const delta = moves[e.key];
			if (delta) {
				e.preventDefault();
				this.moveSelection(delta[0], delta[1]);
				return;
			}
			if (e.key === 'Enter') {
				e.preventDefault();
				this.openCurrentSelection();
			}
		};
		window.addEventListener('keydown', this.keyHandler);
	}

	// =========================================================================
	// Obsługa tworzenia nowych elementów
	// =========================================================================

	private handleNewEntity(type: string): void {
		this.createFileOfClass(type);
	}

	/** Kreator/edycja decyzji w dzienniku (zakładka Decyzje). */
	private editDecision(filePath?: string): void {
		const existing = filePath
			? this.state.data.decisions.find(item => item.filePath === filePath)
			: undefined;
		const form: DecisionForm = existing
			? {
				id: existing.id,
				pytanie: existing.pytanie,
				opcje: existing.opcje,
				zalezyOd: [...existing.zalezyOd],
				odblokowuje: [...existing.odblokowuje],
				odblokowujeOpis: existing.odblokowujeOpis,
				dotyczyBeatow: [...(existing.dotyczyBeatow ?? [])],
				status: existing.status,
				rozstrzygniecie: existing.rozstrzygniecie,
				data: existing.data,
				zastepuje: [...existing.zastepuje],
			}
			: {
				id: `D${this.state.data.decisions.length + 1}`,
				pytanie: '',
				zalezyOd: [],
				odblokowuje: [],
				status: 'otwarte',
				zastepuje: [],
			};

		new DecisionModal(this.plugin.app, form, async next => {
			const submitted = next.status === 'rozstrzygniete'
				&& (!existing || existing.status !== 'rozstrzygniete')
				? { ...next, data: new Date().toISOString().slice(0, 10) }
				: next;
			if (existing) {
				await this.decisionWriter.update(existing.filePath, submitted);
			} else {
				await this.decisionWriter.create(submitted);
			}
			await this.reload();
		}).open();
	}

	private openDecisionUnlockMigration(): void {
		const plans: DecisionUnlockMigrationPlan[] = this.state.data.decisions
			.map(decision => {
				const migration = migrateUnlockValues(decision.odblokowuje);
				return {
					decision,
					ids: migration.ids,
					description: [decision.odblokowujeOpis, migration.description]
						.filter((value): value is string => Boolean(value?.trim()))
						.join('; '),
				};
			})
			.filter(plan => plan.ids.length > 0 || plan.description !== (plan.decision.odblokowujeOpis ?? ''));
		if (plans.length === 0) {
			new Notice('Nie znaleziono pól „Odblokowuje” wymagających migracji.');
			return;
		}

		new DecisionUnlockMigrationModal(this.plugin.app, plans, async selected => {
			const files = selected.map(plan => this.plugin.app.vault.getAbstractFileByPath(plan.decision.filePath));
			if (files.some(file => !(file instanceof TFile))) {
				throw new Error('Nie znaleziono wszystkich plików decyzji.');
			}
			const validFiles = files.filter((file): file is TFile => file instanceof TFile);
			const expectedBackups = new Set(validFiles.map(file => file.path)).size;
			const backups = await this.writer.backup(validFiles);
			if (backups !== expectedBackups) {
				throw new Error(`Kopia zapasowa objęła ${backups} z ${expectedBackups} plików. Migracja została anulowana.`);
			}
			for (const plan of selected) {
				const decision = plan.decision;
				await this.decisionWriter.update(decision.filePath, {
					id: decision.id,
					pytanie: decision.pytanie,
					opcje: decision.opcje,
					zalezyOd: decision.zalezyOd,
					odblokowuje: plan.ids,
					odblokowujeOpis: plan.description || undefined,
					dotyczyBeatow: decision.dotyczyBeatow,
					status: decision.status,
					rozstrzygniecie: decision.rozstrzygniecie,
					data: decision.data,
					zastepuje: decision.zastepuje,
				});
			}
			await this.reload();
			new Notice(`Zmigrowano ${selected.length} pól „Odblokowuje”.`);
		}).open();
	}

	// =========================================================================
	// Komunikat braku konfiguracji (Setup Notice)
	// =========================================================================

	private renderSetupNotice(message: string): void {
		// Niezależnie od liczby wywołań renderu w main section jest jeden komunikat.
		this.container.querySelector('.feather-flame-placeholder')?.remove();
		const box = this.container.createDiv('feather-flame-placeholder');
		setIcon(box.createDiv({ cls: 'feather-flame-placeholder-icon' }), 'library');
		box.createEl('h2', { cls: 'feather-flame-placeholder-title', text: 'PlotGrid — Siatka Narracyjna' });
		box.createEl('p', { cls: 'feather-flame-placeholder-subtitle', text: message });

		const btn = box.createEl('button', {
			cls: 'mod-cta',
			text: 'Przejdź do Ustawień Książek',
		});
		btn.addEventListener('click', () => {
			(this.plugin.app as any).setting?.open?.();
			(this.plugin.app as any).setting?.openTabById?.(this.plugin.manifest.id);
		});
	}
}
