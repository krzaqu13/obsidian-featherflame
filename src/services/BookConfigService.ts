/**
 * Operacje na plikach książki w vaulcie. Czysta logika mieszka w `bookSetupLogic.ts`,
 * tutaj jest wyłącznie most do API Obsidian (vault / metadataCache / fileManager).
 */
import { App, TFile, TFolder } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import {
	BOOK_ROLES,
	ROLE_DEFS,
	createEmptyBookConfig,
	type BookFileConfig,
	type BookRole,
	type FileEntry,
	type FolderInfo,
	type PreviewBeat,
	type RoleAssignment,
	type RoleSuggestion,
	type RepairPlan,
	type ScanResult,
} from '../models/BookConfig';
import type { BeatDefinition } from '../models/StoryBeats';
import {
	bookConfigToFrontmatter,
	commonParentFolder,
	configFromDraftData,
	generateBookFileContent,
	inferRoleAssignments,
	normPath,
	parseBookConfigFromFrontmatter,
	parseBookFile,
	pathBasename,
	pathDirname,
	pathIsInside,
	readMappedValue,
	safeFileName,
	scanBook,
	updateBookFileContent,
} from './bookSetupLogic';

export class BookConfigService {
	/** Świeżo ustawiona książka — metadataCache Obsidiana może jeszcze nie nadążyć. */
	private activePathOverride: string | null = null;

	constructor(
		private readonly app: App,
		private readonly plugin: FeatherFlamePlugin,
	) {}

	// ── Pliki książki ───────────────────────────────────────────────────────

	/** Wszystkie pliki `Class: Book` (oraz legacy `Class: Project`) w vaulcie. */
	getBookFiles(): TFile[] {
		return this.app.vault.getMarkdownFiles().filter(file => {
			const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
			const value = fm?.['Class'] ?? fm?.['class'];
			return typeof value === 'string' && ['book', 'project', 'książka', 'ksiazka'].includes(value.toLowerCase().trim());
		});
	}

	getBookFile(path: string | null | undefined): TFile | null {
		if (!path) return null;
		const file = this.app.vault.getAbstractFileByPath(normPath(path));
		return file instanceof TFile ? file : null;
	}

	/** Aktywna książka wg znacznika `active: true` w pliku. */
	getActiveBookFile(): TFile | null {
		const override = this.getBookFile(this.activePathOverride);
		if (override) return override;
		const marked = this.getBookFiles().find(file => this.getConfigFromCache(file)?.active === true);
		if (marked) return marked;
		// Tylko tymczasowo: książki zapisane przed dodaniem znacznika.
		return this.getBookFile(this.plugin.settings.books?.activeBookPath ?? null);
	}

	/** Ustawia znacznik aktywności w pliku i zdejmuje go z pozostałych książek. */
	async setActiveBook(path: string): Promise<void> {
		const target = this.getBookFile(path);
		if (!target) throw new Error('Plik książki nie istnieje w vaulcie.');
		this.activePathOverride = target.path;
		for (const file of this.getBookFiles()) {
			if (file.path !== target.path && this.getConfigFromCache(file)?.active) {
				await this.patchConfig(file, { active: false });
			}
		}
		await this.patchConfig(target, { active: true });
	}

	/** Zdejmuje znacznik aktywności — plik zostaje w vaulcie. */
	async deactivateActiveBook(): Promise<void> {
		this.activePathOverride = null;
		const active = this.getBookFiles().find(file => this.getConfigFromCache(file)?.active === true);
		if (active) await this.patchConfig(active, { active: false });
	}

	/**
	 * Jednorazowa migracja: stary wskaźnik z `data.json` → `active: true` w pliku.
	 * Jeśli pliki już mają znacznik, wygrywa on i wskaźnik jest tylko czyszczony.
	 */
	async migrateActiveBookFlag(): Promise<void> {
		const books = this.plugin.settings.books;
		const legacyPath = books?.activeBookPath;
		if (!books || !legacyPath) return;

		const marked = this.getBookFiles().find(file => this.getConfigFromCache(file)?.active === true);
		if (!marked && this.getBookFile(legacyPath)) {
			await this.setActiveBook(legacyPath);
		}
		books.activeBookPath = null;
		await this.plugin.saveSettings();
	}

	async readConfig(file: TFile): Promise<BookFileConfig | null> {
		try {
			return parseBookFile(await this.app.vault.read(file));
		} catch {
			return null;
		}
	}

	/** Szybki odczyt z metadataCache — wystarczający do podglądu w UI. */
	getConfigFromCache(file: TFile): BookFileConfig | null {
		return parseBookConfigFromFrontmatter(this.getFrontmatter(file));
	}

	async createBookFile(bookRoot: string, name: string, config: BookFileConfig): Promise<TFile> {
		const root = await this.plugin.bookService.ensureFolder(bookRoot);
		const filePath = `${normPath(root.path)}/${safeFileName(name)}.md`;
		const existing = this.app.vault.getAbstractFileByPath(filePath);
		if (existing instanceof TFile) {
			// Plik książki jest źródłem prawdy — przy kolizji nazwy zachowujemy
			// dane widoku i pozostałe pola, których nowy config nie niesie.
			const previous = await this.readConfig(existing);
			const merged: BookFileConfig = {
				...(previous ?? createEmptyBookConfig()),
				...config,
				folders: { ...(previous?.folders ?? {}), ...config.folders },
				systemFieldMap: { ...(previous?.systemFieldMap ?? {}), ...config.systemFieldMap },
				fieldMappings: config.fieldMappings ?? previous?.fieldMappings ?? [],
			};
			await this.writeConfig(existing, merged);
			return existing;
		}
		return await this.app.vault.create(filePath, generateBookFileContent(config, name));
	}

	async writeConfig(file: TFile, config: BookFileConfig): Promise<void> {
		// `process` czyta najświeższą treść w momencie zapisu — plik książki może
		// być równolegle edytowany w Obsidianie. Zwykły read + modify nadpisałby
		// zmiany użytkownika w treści notatki.
		await this.app.vault.process(file, content => updateBookFileContent(content, config));
	}

	async patchConfig(file: TFile, patch: Partial<BookFileConfig>): Promise<BookFileConfig> {
		// Odczyt, scalenie i zapis odbywają się wewnątrz jednego `vault.process`,
		// więc patch nie nadpisze zmian wprowadzonych w pliku w międzyczasie.
		let next: BookFileConfig = createEmptyBookConfig();
		await this.app.vault.process(file, content => {
			const current = parseBookFile(content) ?? createEmptyBookConfig();
			next = {
				...current,
				...patch,
				folders: { ...current.folders, ...(patch.folders ?? {}) },
				systemFieldMap: { ...current.systemFieldMap, ...(patch.systemFieldMap ?? {}) },
				customAreaFolders: { ...current.customAreaFolders, ...(patch.customAreaFolders ?? {}) },
				customAreaNames: { ...current.customAreaNames, ...(patch.customAreaNames ?? {}) },
				customAreaColors: { ...current.customAreaColors, ...(patch.customAreaColors ?? {}) },
			};
			return updateBookFileContent(content, next);
		});
		return next;
	}

	/** Katalog książki wyznaczony z folderów ról (fallback: folder pliku książki). */
	getBookRoot(config: BookFileConfig, bookFilePath: string): string {
		const folders = BOOK_ROLES.map(role => config.folders[role]).filter((value): value is string => !!value);
		return commonParentFolder(folders, pathDirname(bookFilePath));
	}

	/**
	 * Konfiguracja z danych formularza — użytkownik nie musi ręcznie pisać frontmattera.
	 * `base` to poprzednia konfiguracja edytowanej książki; bez niej pola, których
	 * formularz nie pokazuje (custom_beats, customArea*, dane widoku), zostałyby
	 * wyczyszczone przy zapisie.
	 */
	configFromDraft(
		assignments: RoleAssignment[],
		templateId: string,
		systemFieldMap: Record<string, string>,
		base?: BookFileConfig | null,
		extras?: { customBeats?: BeatDefinition[]; beatModelName?: string },
	): BookFileConfig {
		return configFromDraftData(base ?? null, assignments, templateId, systemFieldMap, extras);
	}

	// ── Vault → dane czystej logiki ─────────────────────────────────────────

	private resolveFolder(path: string): TFolder | null {
		const normalized = normPath(path);
		if (!normalized) return null;
		const direct = this.app.vault.getAbstractFileByPath(normalized);
		if (direct instanceof TFolder) return direct;

		const lower = normalized.toLowerCase();
		return this.app.vault.getAllLoadedFiles().find(
			(file): file is TFolder => file instanceof TFolder && file.path.toLowerCase() === lower,
		) ?? null;
	}

	private getFrontmatter(file: TFile): Record<string, unknown> {
		return { ...(this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) };
	}

	private toFileEntry(file: TFile): FileEntry {
		return { path: file.path, frontmatter: this.getFrontmatter(file) };
	}

	getFilesUnder(folderPath: string): FileEntry[] {
		if (!folderPath) return [];
		return this.app.vault
			.getMarkdownFiles()
			.filter(file => pathIsInside(file.path, folderPath))
			.map(file => this.toFileEntry(file));
	}

	/** Foldery książki (bez roota) wraz z plikami — wejście do wnioskowania ról. */
	getFolderInfos(bookRoot: string): FolderInfo[] {
		const root = this.resolveFolder(bookRoot);
		if (!root) return [];

		const folders: TFolder[] = [];
		const collect = (folder: TFolder): void => {
			for (const child of folder.children) {
				if (child instanceof TFolder) {
					folders.push(child);
					collect(child);
				}
			}
		};
		collect(root);

		const markdown = this.app.vault.getMarkdownFiles().filter(file => pathIsInside(file.path, root.path));
		return folders.map(folder => ({
			path: normPath(folder.path),
			name: folder.name,
			files: markdown
				.filter(file => pathIsInside(file.path, folder.path))
				.map(file => this.toFileEntry(file)),
		}));
	}

	inferAssignments(bookRoot: string): RoleSuggestion[] {
		return inferRoleAssignments(this.getFolderInfos(bookRoot));
	}

	scan(assignments: RoleAssignment[]): ScanResult {
		const filesByRole = Object.fromEntries(
			BOOK_ROLES.map(role => {
				const folder = assignments.find(item => item.role === role)?.folderPath;
				return [role, folder ? this.getFilesUnder(folder) : []];
			}),
		) as Record<BookRole, FileEntry[]>;
		return scanBook(filesByRole);
	}

	getRoleCounts(assignments: RoleAssignment[]): Record<BookRole, number> {
		return Object.fromEntries(
			BOOK_ROLES.map(role => {
				const folder = assignments.find(item => item.role === role)?.folderPath;
				return [role, folder ? this.getFilesUnder(folder).length : 0];
			}),
		) as Record<BookRole, number>;
	}

	/** Lista folderów do pickerów ról — ograniczona do poddrzewa książki. */
	getFolderChoices(bookRoot: string): string[] {
		const root = this.resolveFolder(bookRoot);
		if (!root) return [];
		const choices: string[] = [];
		const collect = (folder: TFolder): void => {
			choices.push(normPath(folder.path));
			for (const child of folder.children) {
				if (child instanceof TFolder) collect(child);
			}
		};
		collect(root);
		return choices;
	}

	// ── Podgląd beatów z realnych plików ────────────────────────────────────

	loadBeatPreview(beatsFolder: string, systemFieldMap: Record<string, string>): PreviewBeat[] {
		const entries = this.getFilesUnder(beatsFolder).filter(entry => {
			const cls = entry.frontmatter['Class'] ?? entry.frontmatter['class'];
			return typeof cls === 'string' && cls.toLowerCase().trim() === 'beat';
		});

		const beats: (PreviewBeat & { orderNumber: number })[] = [];
		for (const entry of entries) {
			const fm = entry.frontmatter;
			const nameValue =
				readMappedValue(fm, 'name', systemFieldMap) ??
				fm['Nazwa'] ?? fm['nazwa'] ?? fm['Name'] ?? fm['name'] ?? fm['Title'] ?? fm['title'] ??
				pathBasename(entry.path).replace(/^\d+[.\s_-]*/, '');

			const actValue = Number(readMappedValue(fm, 'Act', systemFieldMap) ?? fm['Act'] ?? fm['act'] ?? fm['Akt'] ?? 1);
			const orderValue = Number(readMappedValue(fm, 'Order', systemFieldMap) ?? fm['Order'] ?? fm['order'] ?? 1);
			const purpose = String(
				readMappedValue(fm, 'Opis', systemFieldMap) ?? fm['Opis'] ?? fm['opis'] ?? fm['Purpose'] ?? fm['purpose'] ?? '',
			);
			const tensionValue = readMappedValue(fm, 'StoryTension', systemFieldMap);

			beats.push({
				path: entry.path,
				name: String(nameValue).trim() || pathBasename(entry.path),
				act: Number.isFinite(actValue) ? actValue : 1,
				order: Number.isFinite(orderValue) ? orderValue : 0,
				orderNumber: Number.isFinite(orderValue) ? orderValue : 0,
				purpose: purpose.trim(),
				tension: tensionValue === undefined ? undefined : String(tensionValue),
			});
		}

		beats.sort((a, b) => a.orderNumber - b.orderNumber || a.act - b.act || a.name.localeCompare(b.name));
		return beats.map(({ orderNumber: _orderNumber, ...beat }) => beat);
	}

	// ── Poprawki frontmattera ────────────────────────────────────────────────

	/** Stosuje zatwierdzone poprawki do wybranych plików. Zwraca liczbę zmienionych. */
	async applyFixes(plan: RepairPlan, selectedPaths: string[]): Promise<number> {
		const selected = new Set(selectedPaths.map(normPath));
		const targets = plan.files.filter(file => selected.has(normPath(file.path)));
		let modified = 0;

		for (const target of targets) {
			const file = this.app.vault.getAbstractFileByPath(normPath(target.path));
			if (!(file instanceof TFile)) continue;

			await this.app.fileManager.processFrontMatter(file, fm => {
				for (const fix of target.fixes) {
					if (fix.kind === 'add-class' || fix.kind === 'add-field') {
						fm[fix.key] = fix.value;
					} else if (fix.kind === 'rename-field' && fix.from && fix.to) {
						const original = Object.keys(fm).find(key => key.toLowerCase() === fix.from!.toLowerCase());
						if (original) {
							fm[fix.to] = fm[original];
							delete fm[original];
						}
					}
				}
			});
			modified++;
		}

		return modified;
	}

	/** Etykieta roli do opisów w UI. */
	getRoleLabel(role: BookRole): string {
		return ROLE_DEFS[role].label;
	}

	/** Służy do walidacji zapisanego pliku przed aktywacją książki. */
	async isValidBookFile(path: string): Promise<boolean> {
		const file = this.getBookFile(path);
		return !!file && (await this.readConfig(file)) !== null;
	}

	/**
	 * Ustawia książkę aktywną po ponownym odczycie i walidacji pliku.
	 * Jedynym źródłem prawdy jest plik książki — nie ma już wpisów projektów.
	 */
	async activateBookFile(path: string, fallbackName?: string): Promise<BookFileConfig> {
		const file = this.getBookFile(path);
		if (!file) throw new Error('Plik książki nie istnieje w vaulcie.');
		const config = await this.readConfig(file);
		if (!config) throw new Error('Plik książki jest niepoprawny.');

		if (fallbackName && !config.title) {
			await this.patchConfig(file, { title: fallbackName });
		}

		// Źródłem prawdy jest plik książki — nie wpis w danych wtyczki.
		await this.setActiveBook(file.path);
		if (this.plugin.settings.books?.activeBookPath) {
			this.plugin.settings.books.activeBookPath = null;
			await this.plugin.saveSettings();
		}
		this.plugin.app.workspace.trigger('feather-flame:project-changed' as any, file.path);
		return config;
	}

	/** Serializacja konfiguracji do podglądu w UI (bez zapisu). */
	toFrontmatter(config: BookFileConfig): Record<string, unknown> {
		return bookConfigToFrontmatter(config);
	}
}
