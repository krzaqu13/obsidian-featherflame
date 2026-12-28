import { App, Notice, Setting, setIcon } from 'obsidian';
import type FeatherFlamePlugin from '../../main';
import { BOOK_ROLES, createEmptyDraft, type BookFileConfig } from '../../models/BookConfig';
import { mergeAssignments, normalizeBeatPresetId, pathBasename, pathDirname } from '../../services/bookSetupLogic';
import { BookSetupView } from './BookSetupView';
import { preserveScroll } from './scrollUtils';
import { createButton } from '../../ui/button';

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
			text: 'Manage your books, create dedicated folder structures, and customize story elements.',
		});

		const btnAddContainer = header.createDiv();
		createButton(btnAddContainer, 'base', {
			icon: 'plus',
			text: 'New book',
			variant: 'cta',
			title: 'Create a new book or import an existing folder',
			onClick: () => { void this.openNewSetup(); },
		});

		// Wizard using the book file as the source of truth (instead of the list when open).
		if (this.plugin.settings.books!.setupDraft?.showSetup) {
			new BookSetupView(this.app, this.plugin, section, () => this.render()).render();
			return;
		}

		this.renderBookConfig(section);
	}

	// ── Book configuration ──────────────────────────────────────────────────

	private renderBookConfig(section: HTMLElement): void {
		const service = this.plugin.bookConfigService;
		const wrap = section.createDiv('feather-flame-book-config');
		wrap.createEl('h3', { text: 'Book configuration' });
		wrap.createEl('p', {
			cls: 'feather-flame-book-setup-muted',
			text: 'The book file (`Class: Book`) stores role folders, field mapping, structure profile, beat system, and active flag. Only an unfinished wizard draft stays in plugin data.',
		});

		const bookFiles = service.getBookFiles();
		const activePath = service.getActiveBookFile()?.path ?? null;

		new Setting(wrap)
			.setName('Active book')
			.setDesc(`Saved books: ${bookFiles.length}. Select from the list to switch active book.`)
			.addDropdown(drop => {
				drop.addOption('', '— none —');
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
		allBooks.createEl('h4', { text: 'All books' });
		if (bookFiles.length === 0) {
			allBooks.createEl('p', {
				cls: 'feather-flame-book-setup-empty',
				text: 'No saved books. Create a book using the "New book" button.',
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
					row.createSpan({ cls: 'feather-flame-book-setup-auto-badge', text: 'ACTIVE' });
				} else {
					createButton(row, 'base', {
						text: 'Set active',
						title: `Set "${pathBasename(bookFile.path).replace(/\.md$/i, '')}" as active`,
						onClick: () => { void this.activate(bookFile.path); },
					});
				}
			}
		}

		if (!activePath) {
			wrap.createEl('p', {
				cls: 'feather-flame-book-setup-empty',
				text: 'No active book selected. Use the "New book" button above or select an existing book file.',
			});
			return;
		}

		const file = service.getBookFile(activePath);
		const config = file ? service.getConfigFromCache(file) : null;
		if (!file || !config) {
			wrap.createEl('p', {
				cls: 'feather-flame-book-setup-error',
				text: 'The active book file disappeared or is invalid. Select another book.',
			});
			createButton(wrap, 'base', {
				text: 'Clear selection',
				variant: 'warning',
				onClick: () => { void this.clearActiveBook(); },
			});
			return;
		}

		const card = wrap.createDiv('feather-flame-book-config-active');
		const top = card.createDiv('feather-flame-book-config-active-top');
		top.createEl('strong', { text: pathBasename(file.path).replace(/\.md$/i, '') });
		top.createSpan({ cls: 'feather-flame-book-setup-auto-badge', text: 'ACTIVE' });

		const cardActions = top.createDiv('feather-flame-book-config-actions');
		createButton(cardActions, 'base', {
			text: 'Edit',
			onClick: () => { void this.openSetup(file.path); },
		});
		createButton(cardActions, 'base', {
			text: 'Scan',
			onClick: () => { void this.rescanActive(config, file.path); },
		});
		createButton(cardActions, 'base', {
			text: 'Deactivate',
			variant: 'warning',
			title: 'Remove active marker from the book file (file stays in vault)',
			onClick: () => { void this.clearActiveBook(); },
		});

		const root = service.getBookRoot(config, file.path);
		const lines = card.createDiv('feather-flame-book-config-active-lines');
		const detail = (label: string, value: string): void => {
			const row = lines.createDiv('feather-flame-book-setup-summary-row');
			row.createEl('strong', { text: `${label}:` });
			row.createSpan({ text: value });
		};
		detail('File', file.path);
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
			new Notice(`Activated book: ${pathBasename(path)}`);
			this.render();
		} catch (error) {
			new Notice(`Failed to activate book: ${error instanceof Error ? error.message : String(error)}`);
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
	 * Deactivates the active book — clears selection in settings without
	 * automatically switching to another book or deleting files from the vault.
	 */
	private async clearActiveBook(): Promise<void> {
		try {
			await this.plugin.bookConfigService.deactivateActiveBook();
			new Notice('Removed active book marker from file.');
			this.render();
		} catch (error) {
			new Notice(`Failed to deactivate book: ${error instanceof Error ? error.message : String(error)}`);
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
			new Notice('Scan complete. Filled empty role assignments.');
			this.render();
		} catch (error) {
			new Notice(`Scan error: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

}
