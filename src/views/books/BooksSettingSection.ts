import { App, ButtonComponent, Notice, Setting, setIcon } from 'obsidian';
import type FeatherFlamePlugin from '../../main';
import { BOOK_ROLES, createEmptyDraft, type BookFileConfig } from '../../models/BookConfig';
import { mergeAssignments, normalizeBeatPresetId, pathBasename, pathDirname } from '../../services/bookSetupLogic';
import { BookSetupView } from './BookSetupView';
import { preserveScroll } from './scrollUtils';

export class BooksSettingSection {
	private containerEl: HTMLElement;
	private plugin: FeatherFlamePlugin;
	private app: App;

	constructor(containerEl: HTMLElement, plugin: FeatherFlamePlugin) {
		this.containerEl = containerEl;
		this.plugin = plugin;
		this.app = plugin.app;
	}

	render(): void {
		preserveScroll(this.containerEl, () => this.build());
	}

	private build(): void {
		this.containerEl.empty();
		const section = this.containerEl.createDiv('feather-flame-settings-books-section');

		// Header
		const header = section.createDiv('feather-flame-settings-books-header');
		const headerLeft = header.createDiv('feather-flame-books-header-left');

		const titleWrap = headerLeft.createDiv('feather-flame-books-title-wrap');
		setIcon(titleWrap.createSpan('feather-flame-books-title-icon'), 'library');
		titleWrap.createSpan({ cls: 'feather-flame-books-title', text: 'Books' });

		headerLeft.createDiv({
			cls: 'feather-flame-books-subtitle',
			text: 'Zarządzaj swoimi książkami, twórz dedykowaną strukturę folderów i dostosowuj elementy fabularne.',
		});

		const btnAddContainer = header.createDiv();
		new ButtonComponent(btnAddContainer)
			.setIcon('plus')
			.setButtonText('Nowa książka')
			.setCta()
			.setTooltip('Utwórz nową książkę lub przejmij istniejący folder')
			.onClick(() => void this.openNewSetup());

		// Kreator z plikiem książki jako źródłem prawdy (zamiast listy, gdy jest otwarty).
		if (this.plugin.settings.books!.setupDraft?.showSetup) {
			new BookSetupView(this.app, this.plugin, section, () => this.render()).render();
			return;
		}

		this.renderBookConfig(section);
	}

	// ── Konfiguracja książki (nowa warstwa ze specyfikacji) ─────────────────

	private renderBookConfig(section: HTMLElement): void {
		const service = this.plugin.bookConfigService;
		const wrap = section.createDiv('feather-flame-book-config');
		wrap.createEl('h3', { text: 'Konfiguracja książki' });
		wrap.createEl('p', {
			cls: 'feather-flame-book-setup-muted',
			text: 'Plik książki (`Class: Book`) przechowuje foldery ról, mapowanie pól, profil struktury, systemy beatów i znacznik aktywności. W danych wtyczki zostaje tylko niedokończony formularz.',
		});

		const bookFiles = service.getBookFiles();
		const activePath = service.getActiveBookFile()?.path ?? null;

		new Setting(wrap)
			.setName('Aktywna książka')
			.setDesc(`Zapisane książki: ${bookFiles.length}. Wybierz z listy, aby przełączyć aktywną.`)
			.addDropdown(drop => {
				drop.addOption('', '— brak —');
				for (const file of bookFiles) {
					const name = pathBasename(file.path).replace(/\.md$/i, '');
					const parent = pathDirname(file.path);
					drop.addOption(file.path, parent ? `${name} (${parent})` : name);
				}
				drop.setValue(activePath ?? '');
				drop.onChange(async value => {
					if (!value) {
						await this.clearActiveBook();
						return;
					}
					await this.activate(value);
				});
			});

		const allBooks = wrap.createDiv('feather-flame-book-config-all');
		allBooks.createEl('h4', { text: 'Wszystkie książki' });
		if (bookFiles.length === 0) {
			allBooks.createEl('p', {
				cls: 'feather-flame-book-setup-empty',
				text: 'Brak zapisanych książek. Utwórz książkę przyciskiem „Nowa książka".',
			});
		} else {
			for (const bookFile of bookFiles) {
				const isActive = bookFile.path === activePath;
				const row = allBooks.createDiv(`feather-flame-book-config-book-row ${isActive ? 'is-active' : ''}`);
				row.createEl('span', {
					cls: 'feather-flame-book-config-book-name',
					text: pathBasename(bookFile.path).replace(/\.md$/i, ''),
				});
				row.createSpan({ cls: 'feather-flame-book-config-book-path', text: bookFile.path });
				if (isActive) {
					row.createSpan({ cls: 'feather-flame-book-setup-auto-badge', text: 'AKTYWNA' });
				} else {
					new ButtonComponent(row)
						.setButtonText('Ustaw')
						.setTooltip(`Ustaw "${pathBasename(bookFile.path).replace(/\.md$/i, '')}" jako aktywną`)
						.onClick(() => void this.activate(bookFile.path));
				}
			}
		}

		if (!activePath) {
			wrap.createEl('p', {
				cls: 'feather-flame-book-setup-empty',
				text: 'Nie wybrano aktywnej książki. Użyj przycisku „Nowa książka" powyżej lub wybierz istniejący plik książki.',
			});
			return;
		}

		const file = service.getBookFile(activePath);
		const config = file ? service.getConfigFromCache(file) : null;
		if (!file || !config) {
			wrap.createEl('p', {
				cls: 'feather-flame-book-setup-error',
				text: 'Aktywny plik książki zniknął lub jest niepoprawny. Wybierz inną książkę.',
			});
			new ButtonComponent(wrap)
				.setButtonText('Wyczyść wybór')
				.setWarning()
				.onClick(() => void this.clearActiveBook());
			return;
		}

		const card = wrap.createDiv('feather-flame-book-config-active');
		const top = card.createDiv('feather-flame-book-config-active-top');
		top.createEl('strong', { text: pathBasename(file.path).replace(/\.md$/i, '') });
		top.createSpan({ cls: 'feather-flame-book-setup-auto-badge', text: 'AKTYWNA' });

		const cardActions = top.createDiv('feather-flame-book-config-actions');
		new ButtonComponent(cardActions)
			.setButtonText('Edytuj')
			.onClick(() => void this.openSetup(file.path));
		new ButtonComponent(cardActions)
			.setButtonText('Skanuj')
			.onClick(() => void this.rescanActive(config, file.path));
		new ButtonComponent(cardActions)
			.setButtonText('Zdejmij')
			.setWarning()
			.setTooltip('Zdejmij znacznik aktywności z pliku książki (plik zostaje w vaulcie)')
			.onClick(() => void this.clearActiveBook());

		const root = service.getBookRoot(config, file.path);
		const lines = card.createDiv('feather-flame-book-config-active-lines');
		const detail = (label: string, value: string): void => {
			const row = lines.createDiv('feather-flame-book-setup-summary-row');
			row.createEl('strong', { text: `${label}:` });
			row.createSpan({ text: value });
		};
		detail('Plik', file.path);
		detail('Folder', root);
		detail('System', config.beats_system);

		const counts = service.getRoleCounts(BOOK_ROLES.map(role => ({ role, folderPath: config.folders[role] ?? null })));
		const countsRow = card.createDiv('feather-flame-book-config-counts');
		for (const role of BOOK_ROLES) {
			countsRow.createSpan({ cls: 'feather-flame-book-config-count', text: `${role}: ${counts[role]}` });
		}
	}

	private async activate(path: string): Promise<void> {
		try {
			await this.plugin.bookConfigService.activateBookFile(path);
			new Notice(`Aktywowano książkę: ${pathBasename(path)}`);
			this.render();
		} catch (error) {
			new Notice(`Nie udało się aktywować książki: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	private async openNewSetup(): Promise<void> {
		this.plugin.settings.books!.setupDraft = createEmptyDraft({ mode: 'create' });
		await this.plugin.saveSettings();
		this.render();
	}

	private async openSetup(path: string): Promise<void> {
		const service = this.plugin.bookConfigService;
		const file = service.getBookFile(path);
		const config = file ? await service.readConfig(file) : null;
		const root = file && config ? service.getBookRoot(config, file.path) : null;

		this.plugin.settings.books!.setupDraft = createEmptyDraft({
			mode: 'existing',
			editingBookPath: path,
			name: file ? pathBasename(file.path).replace(/\.md$/i, '') : '',
			bookRootFolder: root,
			selectedTemplateId: normalizeBeatPresetId(config?.beats_system ?? 'custom'),
			systemFieldMap: config ? { ...config.systemFieldMap } : {},
			roleAssignments: BOOK_ROLES.map(role => ({
				role,
				folderPath: config?.folders[role] ?? null,
				auto: false,
			})),
		});
		await this.plugin.saveSettings();
		this.render();
	}

	/**
	 * Zdejmuje aktywną książkę — czyści wybór w ustawieniach. Nie przełączamy
	 * automatycznie na kolejną i nie usuwamy pliku z vaultu.
	 */
	private async clearActiveBook(): Promise<void> {
		try {
			await this.plugin.bookConfigService.deactivateActiveBook();
			new Notice('Zdjęto znacznik aktywnej książki z pliku.');
			this.render();
		} catch (error) {
			new Notice(`Nie udało się zdjąć książki: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	private async rescanActive(config: BookFileConfig, bookPath: string): Promise<void> {
		const service = this.plugin.bookConfigService;
		const file = service.getBookFile(bookPath);
		if (!file) return;

		const root = service.getBookRoot(config, bookPath);
		const current = BOOK_ROLES.map(role => ({ role, folderPath: config.folders[role] ?? null, auto: false }));
		const merged = mergeAssignments(current, service.inferAssignments(root), []);
		const folders = Object.fromEntries(merged.map(item => [item.role, item.folderPath]));

		try {
			await service.patchConfig(file, { folders });
			new Notice('Skan zakończony. Uzupełniono puste przypisania ról.');
			this.render();
		} catch (error) {
			new Notice(`Błąd skanu: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

}
