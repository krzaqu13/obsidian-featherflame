import { App, ButtonComponent, Notice, Setting, TFile, setIcon } from 'obsidian';
import type FeatherFlamePlugin from '../../main';
import {
	BOOK_ROLES,
	ROLE_DEFS,
	createEmptyDraft,
	type BookFileConfig,
	type BookRole,
	type BookSetupDraft,
	type ConfirmSubTab,
	type FileEntry,
	type PreviewBeat,
	type RoleAssignment,
	type ScanResult,
} from '../../models/BookConfig';
import {
	analyzeSystemFields,
	buildFieldCreationPlan,
	buildRepairPlan,
	detectBeatModelNameFromFiles,
	fieldDecisionKey,
	hasExistingBeatFiles,
	isCustomBeatPresetId,
	mergeAssignments,
	normPath,
	normalizeBeatPresetId,
	pathBasename,
	safeFileName,
} from '../../services/bookSetupLogic';
import { renderBeatsPreview } from './BeatsPreviewHelper';
import { CustomBeatsEditor } from './CustomBeatsEditor';
import { FixPreviewModal } from './FixPreviewModal';
import { FolderSuggest } from './FolderSuggest';
import { preserveScroll } from './scrollUtils';

/** Wartość opcji „utwórz atrybut" w dropdownie mapowania pól systemowych. */
const CREATE_FIELD_VALUE = '__create__';

const DEFAULT_ROLE_FOLDER: Record<BookRole, string> = {
	beats: 'Beats',
	scenes: 'Scenes',
	arcs: 'Arcs',
	subplots: 'Subplots',
	mechanics: 'Mechanics',
	secrets: 'Secrets',
	decisions: 'Decisions',
	characters: 'Characters',
};

/** Preview of the starter file created by `BookService.createBook` for each role. */
const SAMPLE_FILES: Record<BookRole, string> = {
	beats: 'beat files of the selected system',
	scenes: 'Scenes/Scene 01 - Beginning.md',
	arcs: 'Arcs/Arc - Protagonist.md',
	subplots: 'Subplots/Subplot - Main.md',
	mechanics: 'Mechanics/Mechanic - Pacing.md',
	secrets: 'Secrets/S1 - Secret.md',
	decisions: 'decision files created in PlotGrid',
	characters: 'Characters/Protagonist.md',
};

function emptyFilesByRole(): Record<BookRole, FileEntry[]> {
	return Object.fromEntries(BOOK_ROLES.map(role => [role, []])) as unknown as Record<BookRole, FileEntry[]>;
}

/**
 * Kreator/edycja książki w ustawieniach. Odpowiednik `BooksSettings.tsx` ze
 * specyfikacji, zrealizowany natywnym API Obsidian i rozbudowujący istniejący
 * `BooksSettingSection` (zamiast go zastępować).
 */
export class BookSetupView {
	private readonly app: App;
	private readonly plugin: FeatherFlamePlugin;
	private readonly containerEl: HTMLElement;
	private readonly onDone: () => void;

	private nameError: string | null = null;
	private createError: string | null = null;
	private beatsExpanded = false;
	private analysisExpanded = true;
	private beatTemplateManuallyChosen = false;
	private filesByRole: Record<BookRole, FileEntry[]> = emptyFilesByRole();
	private scanResult: ScanResult | null = null;
	private fileBeats: PreviewBeat[] = [];

	constructor(app: App, plugin: FeatherFlamePlugin, containerEl: HTMLElement, onDone: () => void) {
		this.app = app;
		this.plugin = plugin;
		this.containerEl = containerEl;
		this.onDone = onDone;
		this.refreshDerived();
	}

	private get draft(): BookSetupDraft {
		const state = this.plugin.settings.books!;
		if (!state.setupDraft) {
			state.setupDraft = createEmptyDraft();
		}
		// Drafty zapisane przed dodaniem decyzji pól systemowych / kreatora Custom.
		if (!state.setupDraft.systemFieldDecisions) {
			state.setupDraft.systemFieldDecisions = {};
		}
		if (state.setupDraft.selectedTemplateId === 'blank') {
			state.setupDraft.selectedTemplateId = 'custom';
		}
		if (!Array.isArray(state.setupDraft.customBeats)) {
			state.setupDraft.customBeats = [];
		}
		if (state.setupDraft.customBeatModelName === undefined) {
			state.setupDraft.customBeatModelName = 'Custom';
		}
		return state.setupDraft;
	}

	private updateDraft(patch: Partial<BookSetupDraft>, rerender = false): void {
		Object.assign(this.draft, patch);
		void this.plugin.saveSettings();
		if (rerender) this.render();
	}

	/**
	 * Id systemu beatów z draftu bywa nieznany (np. gdy książka używa id profilu
	 * struktury zamiast biblioteki beatów). W takim razie zachowujemy wartość
	 * z pliku książki zamiast zapisywać wskaźnik, którego nikt nie rozpozna.
	 */
	private effectiveTemplateId(base?: BookFileConfig | null): string {
		const selected = normalizeBeatPresetId(this.draft.selectedTemplateId);
		const known = this.plugin.bookService.getAvailableBeatPresets().some(item => item.id === selected);
		return known ? selected : (base?.beats_system ?? selected);
	}

	private resolveBeatModelLabel(draft: BookSetupDraft, base?: BookFileConfig | null): string | undefined {
		const templateId = normalizeBeatPresetId(draft.selectedTemplateId);
		const preset = this.plugin.bookService.getAvailableBeatPresets().find(item => item.id === templateId);
		if (!isCustomBeatPresetId(templateId)) return preset?.name;
		if (draft.mode === 'create') {
			return draft.customBeatModelName?.trim() || 'Custom';
		}
		return detectBeatModelNameFromFiles(this.filesByRole.beats ?? [])
			?? base?.beatModelName
			?? 'Custom';
	}

	/** Przelicza dane podglądu (synchroniczne — czyta z cache Obsidian). */
	private refreshDerived(): void {
		const draft = this.draft;
		if (draft.mode !== 'existing' || !draft.bookRootFolder) {
			this.filesByRole = emptyFilesByRole();
			this.scanResult = null;
			this.fileBeats = [];
			this.render();
			return;
		}

		const service = this.plugin.bookConfigService;
		this.filesByRole = Object.fromEntries(
			BOOK_ROLES.map(role => {
				const folder = draft.roleAssignments.find(item => item.role === role)?.folderPath;
				return [role, folder ? service.getFilesUnder(folder) : []];
			}),
		) as Record<BookRole, FileEntry[]>;

		this.scanResult = service.scan(draft.roleAssignments);
		const beatsFolder = draft.roleAssignments.find(item => item.role === 'beats')?.folderPath;
		this.fileBeats = beatsFolder ? service.loadBeatPreview(beatsFolder, draft.systemFieldMap) : [];
		this.syncFieldDecisions();

		// Gdy w przejmowanych plikach są już pliki beatów, automatycznie wybieramy opcję Custom.
		if (!draft.editingBookPath && !this.beatTemplateManuallyChosen) {
			if (hasExistingBeatFiles(this.scanResult, this.fileBeats.length) && draft.selectedTemplateId !== 'custom') {
				draft.selectedTemplateId = 'custom';
				void this.plugin.saveSettings();
			}
		}

		this.render();
	}

	/**
	 * Pola bez wykrytego klucza dostają domyślnie decyzję „utwórz": atrybut
	 * zostanie dodany do plików roli przy zapisie książki. Wybór „— brak —"
	 * jest zapamiętywany i nie jest nadpisywany przy kolejnych skanach.
	 */
	private syncFieldDecisions(): void {
		const draft = this.draft;
		for (const role of BOOK_ROLES) {
			const files = this.filesByRole[role] ?? [];
			const analysis = analyzeSystemFields(files.map(file => file.frontmatter), draft.systemFieldMap, role);
			for (const item of analysis) {
				const key = fieldDecisionKey(role, item.field);
				if (item.detectedKey) {
					delete draft.systemFieldDecisions[key];
				} else if (!draft.systemFieldDecisions[key]) {
					draft.systemFieldDecisions[key] = 'create';
				}
			}
		}
		void this.plugin.saveSettings();
	}

	private includeSample(role: BookRole): boolean {
		return this.draft.includeSamples?.[role] !== false;
	}

	private setIncludeSample(role: BookRole, value: boolean): void {
		const map = { ...(this.draft.includeSamples ?? {}) } as Record<BookRole, boolean>;
		map[role] = value;
		this.updateDraft({ includeSamples: map });
	}

	private validateName(value: string): string | null {
		const name = value.trim();
		if (!name) return 'Enter a book name.';
		if (/[\\/:*?"<>|]/.test(name)) return 'Name contains invalid characters (\\ / : * ? " < > |).';
		if (name === '.' || name === '..') return 'Name is invalid.';
		return null;
	}

	render(): void {
		preserveScroll(this.containerEl, () => this.renderContent());
	}

	private renderContent(): void {
		const draft = this.draft;
		const container = this.containerEl;
		container.empty();
		container.addClass('feather-flame-book-setup');

		const header = container.createDiv('feather-flame-book-setup-header');
		header.createEl('span', {
			cls: 'feather-flame-book-setup-title',
			text: draft.editingBookPath ? 'Edit book' : 'New book',
		});
		new ButtonComponent(header)
			.setButtonText('Cancel')
			.setTooltip('Close wizard without changing active book')
			.onClick(() => this.cancel());

		if (!draft.editingBookPath) {
			const modeRow = container.createDiv('feather-flame-book-setup-mode');
			const createBtn = modeRow.createEl('button', {
				text: 'New from scratch',
				cls: `feather-flame-book-setup-mode-btn ${draft.mode === 'create' ? 'is-active' : ''}`,
			});
			createBtn.onclick = () => this.updateDraft({ mode: 'create', activeTab: 'beats' }, true);
			const existingBtn = modeRow.createEl('button', {
				text: 'Import existing folder',
				cls: `feather-flame-book-setup-mode-btn ${draft.mode === 'existing' ? 'is-active' : ''}`,
			});
			existingBtn.onclick = () => {
				this.beatTemplateManuallyChosen = false;
				this.updateDraft({ mode: 'existing', activeTab: 'beats' });
				this.refreshDerived();
			};
		}

		if (draft.mode === 'create') {
			this.renderCreateMode(container, draft);
		} else {
			this.renderExistingMode(container, draft);
		}
	}

	private renderTabs(parent: HTMLElement, draft: BookSetupDraft, withConfirm: boolean): void {
		const tabs = parent.createDiv('feather-flame-book-setup-tabs');
		for (const role of BOOK_ROLES) {
			const tab = tabs.createEl('button', {
				text: ROLE_DEFS[role].label,
				cls: `feather-flame-book-setup-tab ${draft.activeTab === role ? 'is-active' : ''}`,
			});
			tab.onclick = () => this.updateDraft({ activeTab: role }, true);
		}
		if (withConfirm) {
			const confirmTab = tabs.createEl('button', {
				text: 'Confirm and save',
				cls: `feather-flame-book-setup-tab is-confirm ${draft.activeTab === 'confirm' ? 'is-active' : ''}`,
			});
			confirmTab.onclick = () => this.updateDraft({ activeTab: 'confirm' }, true);
		}
	}

	// ── Mode: new book ──────────────────────────────────────────────────────

	private renderCreateMode(parent: HTMLElement, draft: BookSetupDraft): void {
		parent.createEl('p', {
			cls: 'feather-flame-book-setup-muted',
			text: 'The plugin will create a six-folder structure, selected starter files, and the book configuration file.',
		});

		const errorEl = parent.createDiv('feather-flame-book-setup-error');
		const presets = this.plugin.bookService.getAvailableBeatPresets();
		let createButton: ButtonComponent | null = null;

		const syncValidation = (): void => {
			const error = this.validateName(draft.name) ?? this.createError;
			errorEl.setText(error ?? '');
			createButton?.setDisabled(!!this.validateName(draft.name) || !!this.createError);
		};

		new Setting(parent)
			.setName('Book name')
			.setDesc('Also used as the folder and configuration file name.')
			.addText(text => {
				text.setValue(draft.name).onChange(value => {
					this.nameError = this.validateName(value);
					this.updateDraft({ name: value });
					syncValidation();
				});
			});

		new Setting(parent)
			.setName('Target folder')
			.setDesc('Leave blank to create the book at the vault root.')
			.addText(text => {
				text.setValue(draft.targetFolder).onChange(value => this.updateDraft({ targetFolder: value }));
				new FolderSuggest(this.app, text.inputEl, folder => this.updateDraft({ targetFolder: folder.path }));
			});

		this.renderTabs(parent, draft, true);

		if (draft.activeTab === 'confirm') {
			this.renderConfirmPanel(parent.createDiv('feather-flame-book-setup-panel'), draft);
			return;
		}

		const activeTab = draft.activeTab;
		const panel = parent.createDiv('feather-flame-book-setup-panel');
		const def = ROLE_DEFS[activeTab];
		panel.createEl('p', { cls: 'feather-flame-book-setup-muted', text: def.description });

		const isCustomBeats = activeTab === 'beats' && isCustomBeatPresetId(draft.selectedTemplateId);

		new Setting(panel)
			.setName(isCustomBeats ? 'Create beat files' : `Sample file: ${def.className}`)
			.setDesc(activeTab === 'beats'
				? (isCustomBeats
					? 'Create files defined in the builder below inside Beats/ (Custom has no default files).'
					: 'Create beat files from the selected system.')
				: `Create ${SAMPLE_FILES[activeTab]} with sample fields.`)
			.addToggle(toggle => {
				toggle.setValue(this.includeSample(activeTab));
				toggle.onChange(value => {
					this.setIncludeSample(activeTab, value);
					if (activeTab === 'beats') this.render();
				});
			});

		if (activeTab === 'beats') {
			new Setting(panel)
				.setName('Beat system')
				.setDesc(isCustomBeats
					? 'Custom option has no default files — create your own beats in the builder below.'
					: 'Sample beat files are generated from this profile.')
				.addDropdown(drop => {
					for (const preset of presets) drop.addOption(preset.id, preset.name);
					drop.setValue(normalizeBeatPresetId(draft.selectedTemplateId));
					drop.onChange(value => {
						this.updateDraft({ selectedTemplateId: value }, true);
					});
				});
			this.renderBeatsBlock(panel, draft);
		}

		const actions = parent.createDiv('feather-flame-book-setup-actions');
		createButton = new ButtonComponent(actions)
			.setButtonText('Create book')
			.setCta()
			.onClick(() => void this.confirm());
		syncValidation();
	}

	// ── Mode: import / edit existing folder ─────────────────────────────────

	private renderExistingMode(parent: HTMLElement, draft: BookSetupDraft): void {
		parent.createEl('p', {
			cls: 'feather-flame-book-setup-muted',
			text: 'Select the book folder. Scanning matches roles by folder names and Class field; name matches overwrite previous assignments.',
		});

		new Setting(parent)
			.setName('Book folder')
			.setDesc('Root of the existing book. Files are not modified without your confirmation.')
			.addText(text => {
				// Avoid re-rendering on every keystroke so input stays focused.
				text.setValue(draft.bookRootFolder ?? '').onChange(value => {
					this.updateDraft({ bookRootFolder: value.trim() || null });
				});
				new FolderSuggest(this.app, text.inputEl, folder => {
					this.updateDraft({
						bookRootFolder: folder.path,
						name: draft.name || pathBasename(folder.path),
					});
					this.applyAutoScan();
					this.refreshDerived();
				});
			})
			.addButton(button => {
				button
					.setButtonText('Scan folder')
					.setTooltip('Match roles by folder names and overwrite current assignments')
					.onClick(() => {
						this.applyAutoScan();
						this.refreshDerived();
					});
			});

		new Setting(parent)
			.setName('Book name')
			.setDesc('Configuration file name inside the book folder.')
			.addText(text => {
				text.setValue(draft.name).onChange(value => {
					this.nameError = this.validateName(value);
					this.updateDraft({ name: value });
				});
			});

		this.renderTabs(parent, draft, true);

		const panel = parent.createDiv('feather-flame-book-setup-panel');
		if (draft.activeTab === 'confirm') {
			this.renderConfirmPanel(panel, draft);
		} else {
			this.renderRolePanel(panel, draft, draft.activeTab);
		}
	}

	private applyAutoScan(): void {
		const root = this.draft.bookRootFolder;
		if (!root) return;
		this.beatTemplateManuallyChosen = false;
		const suggestions = this.plugin.bookConfigService.inferAssignments(root);
		const merged = mergeAssignments(this.draft.roleAssignments, suggestions, this.draft.manuallyCleared, true);
		this.draft.roleAssignments = merged;
		void this.plugin.saveSettings();
	}

	private renderRolePanel(parent: HTMLElement, draft: BookSetupDraft, role: BookRole): void {
		const def = ROLE_DEFS[role];
		const assignment = draft.roleAssignments.find(item => item.role === role) ?? { role, folderPath: null };

		parent.createEl('p', { cls: 'feather-flame-book-setup-muted', text: def.description });

		const folderRow = parent.createDiv('feather-flame-book-setup-folder-row');
		const choices = draft.bookRootFolder ? this.plugin.bookConfigService.getFolderChoices(draft.bookRootFolder) : [];
		const folderSetting = new Setting(folderRow)
			.setName('Class folder')
			.setDesc('Class Folder — choose the folder containing files of this class.')
			.addDropdown(drop => {
				drop.addOption('', '— unassigned —');
				for (const choice of choices) drop.addOption(choice, choice);
				drop.setValue(assignment.folderPath ?? '');
				drop.onChange(value => {
					assignment.folderPath = value || null;
					assignment.auto = false;
					if (role === 'beats') this.beatTemplateManuallyChosen = false;
					this.draft.manuallyCleared = this.draft.manuallyCleared.filter(item => item !== role);
					if (!value) this.draft.manuallyCleared.push(role);
					this.updateDraft({ roleAssignments: [...this.draft.roleAssignments] });
					this.refreshDerived();
				});
			});
		if (assignment.auto) {
			folderSetting.nameEl.createSpan({ cls: 'feather-flame-book-setup-auto-badge', text: 'auto' });
		}

		if (role === 'beats') {
			const presets = this.plugin.bookService.getAvailableBeatPresets();
			const hasBeats = hasExistingBeatFiles(this.scanResult, this.fileBeats.length);
			const isAutoCustom = draft.mode === 'existing'
				&& !draft.editingBookPath
				&& hasBeats
				&& isCustomBeatPresetId(draft.selectedTemplateId);
			new Setting(parent)
				.setName('Beat system')
				.setDesc(isAutoCustom
					? 'Existing beat files detected — Custom selected automatically (saved in the book file as `beats_system`).'
					: 'Saved in the book file as `beats_system`.')
				.addDropdown(drop => {
					for (const preset of presets) drop.addOption(preset.id, preset.name);
					drop.setValue(normalizeBeatPresetId(draft.selectedTemplateId));
					drop.onChange(value => {
						this.beatTemplateManuallyChosen = true;
						this.updateDraft({ selectedTemplateId: value }, true);
					});
				});
			// Beat preview is part of frontmatter analysis — no duplicate file list.
		}

		this.renderFrontmatterSection(parent, draft, role);
	}

	/** Beat builder for Custom or profile preview in the new-book wizard. */
	private renderBeatsBlock(parent: HTMLElement, draft: BookSetupDraft): void {
		if (isCustomBeatPresetId(draft.selectedTemplateId)) {
			const editorBox = parent.createDiv('feather-flame-book-setup-custom-beats');
			if (!this.includeSample('beats')) {
				editorBox.createEl('p', {
					cls: 'feather-flame-book-setup-muted',
					text: 'Creating files in Beats/ is turned off above — defined beats will only be saved in the book file.',
				});
			}
			const editorWrap = editorBox.createDiv();
			const editor = new CustomBeatsEditor(
				draft.customBeats ?? [],
				draft.customBeatModelName || 'Custom',
				(updatedBeats, updatedName) => {
					this.updateDraft({
						customBeats: updatedBeats,
						customBeatModelName: updatedName,
					}, false);
				},
				async (modelName, beats) => {
					await this.plugin.bookService.saveGlobalBeatModel(modelName, beats);
					new Notice(`Saved beat model "${modelName}" to plugin settings.`);
					this.render();
				},
			);
			editor.render(editorWrap);
			return;
		}

		const box = parent.createDiv('feather-flame-book-setup-beats');
		const header = box.createDiv('feather-flame-book-setup-beats-header');
		header.createEl('span', { text: 'Beats preview' });
		const toggle = header.createEl('button', {
			cls: 'feather-flame-book-setup-beats-toggle',
			attr: { title: this.beatsExpanded ? 'Collapse preview' : 'Expand preview' },
		});
		setIcon(toggle, this.beatsExpanded ? 'chevrons-down-up' : 'chevrons-up-down');
		toggle.onclick = () => {
			this.beatsExpanded = !this.beatsExpanded;
			this.render();
		};

		if (!this.beatsExpanded) return;

		const body = box.createDiv('feather-flame-book-setup-beats-body');
		renderBeatsPreview(body, draft.selectedTemplateId, this.plugin.settings.customBeatModels ?? []);
	}

	private renderFrontmatterSection(parent: HTMLElement, draft: BookSetupDraft, role: BookRole): void {
		const section = parent.createDiv('feather-flame-book-setup-fm');
		const isBeats = role === 'beats';
		const heading = section.createDiv('feather-flame-book-setup-fm-heading');
		heading.createEl('h4', {
			text: isBeats ? 'Frontmatter analysis & beat preview' : 'Frontmatter analysis',
		});
		const toggle = heading.createEl('button', {
			cls: 'feather-flame-book-setup-fm-toggle',
			attr: { title: this.analysisExpanded ? 'Collapse file list' : 'Expand file list' },
		});
		setIcon(toggle, this.analysisExpanded ? 'chevron-up' : 'chevron-down');
		toggle.addEventListener('click', () => {
			this.analysisExpanded = !this.analysisExpanded;
			this.render();
		});

		const entries = this.scanResult?.byRole[role] ?? [];
		const ready = entries.filter(entry => entry.status === 'ready').length;
		const needsUpdate = entries.filter(entry => entry.status === 'needs-update').length;
		const decisions = entries.filter(entry => entry.status === 'decision').length;

		const summary = section.createDiv('feather-flame-book-setup-fm-summary');
		summary.createSpan({ text: `Files: ${entries.length}` });
		summary.createSpan({ cls: 'feather-flame-book-setup-status is-ready', text: `OK: ${ready}` });
		summary.createSpan({ cls: 'feather-flame-book-setup-status is-needs-update', text: `Needs fix: ${needsUpdate}` });
		summary.createSpan({ cls: 'feather-flame-book-setup-status is-decision', text: `Decision: ${decisions}` });

		if (entries.length === 0) {
			section.createEl('p', {
				cls: 'feather-flame-book-setup-empty',
				text: 'No files in the assigned folder. Assign a role folder above.',
			});
		} else if (this.analysisExpanded) {
			// One row per file: beat info (if beat) + analysis status on the right.
			const beatsByPath = new Map<string, PreviewBeat>();
			if (isBeats) {
				for (const beat of this.fileBeats) {
					if (beat.path) beatsByPath.set(beat.path, beat);
				}
			}
			const list = section.createDiv('feather-flame-book-setup-fm-files');
			for (const entry of entries) {
				const beat = beatsByPath.get(entry.path);
				const row = list.createDiv('feather-flame-book-setup-fm-file');
				const main = row.createDiv('feather-flame-book-setup-fm-file-main');
				main.createEl('strong', {
					cls: 'feather-flame-book-setup-fm-name',
					text: beat ? beat.name : pathBasename(entry.path),
				});
				if (beat) {
					main.createSpan({ cls: 'feather-flame-book-setup-beat-order', text: `#${beat.order}` });
					main.createSpan({ cls: 'feather-flame-book-setup-beat-act', text: `Act ${beat.act}` });
					if (beat.tension) {
						main.createSpan({ cls: 'feather-flame-book-setup-beat-tension', text: `Tension: ${beat.tension}` });
					}
				}
				main.createEl('span', {
					cls: `feather-flame-book-setup-status feather-flame-book-setup-fm-status is-${entry.status}`,
					text: entry.status === 'ready' ? 'OK' : entry.status === 'decision' ? 'decision' : 'fix',
				});
				row.createSpan({ cls: 'feather-flame-book-setup-fm-path', text: entry.path });
				if (beat?.purpose) {
					row.createSpan({ cls: 'feather-flame-book-setup-muted', text: beat.purpose });
				}
				if (entry.issues.length > 0) {
					row.createSpan({ cls: 'feather-flame-book-setup-fm-issue', text: entry.issues.join('; ') });
				}
			}
		}

		const files = this.filesByRole[role] ?? [];
		const analysis = analyzeSystemFields(files.map(file => file.frontmatter), draft.systemFieldMap, role);
		const usedKeys = new Set<string>();
		for (const item of analysis) {
			if (item.detectedKey) usedKeys.add(item.detectedKey);
			const mapped = draft.systemFieldMap[item.field];
			if (mapped) usedKeys.add(mapped);
		}
		if (analysis.length > 0) {
			const fields = section.createDiv('feather-flame-book-setup-fm-fields');
			const header = fields.createDiv('feather-flame-field-map-header');
			header.createEl('h5', { text: 'System field mapping' });
			const counts = header.createDiv('feather-flame-field-map-counts');
			const matchedCount = analysis.filter(item => !!item.detectedKey).length;
			const createCount = analysis.filter(item =>
				!item.detectedKey && draft.systemFieldDecisions[fieldDecisionKey(role, item.field)] !== 'ignore',
			).length;
			const ignoredCount = analysis.length - matchedCount - createCount;
			counts.createSpan({ cls: 'is-matched', text: `${matchedCount} matched` });
			if (createCount > 0) counts.createSpan({ cls: 'is-create', text: `${createCount} to create` });
			if (ignoredCount > 0) counts.createSpan({ cls: 'is-ignored', text: `${ignoredCount} ignored` });

			const list = fields.createDiv('feather-flame-field-map-list');
			for (const item of analysis) {
				const decisionKey = fieldDecisionKey(role, item.field);
				const state = item.detectedKey
					? 'matched'
					: draft.systemFieldDecisions[decisionKey] === 'ignore' ? 'ignored' : 'create';
				const row = list.createDiv(`feather-flame-field-map-row is-${state}`);
				setIcon(row.createSpan('feather-flame-field-map-state'),
					state === 'matched' ? 'check' : state === 'create' ? 'plus' : 'minus');
				row.createSpan({ cls: 'feather-flame-field-map-name', text: item.field });
				row.createSpan({
					cls: 'feather-flame-field-map-badge',
					text: state === 'matched' ? 'matched' : state === 'create' ? 'to add' : 'ignored',
				});

				const select = row.createEl('select', { cls: 'feather-flame-field-map-select' });
				select.createEl('option', { value: '', text: '— none —' });
				for (const key of item.availableKeys) select.createEl('option', { value: key, text: key });
				select.createEl('option', { value: CREATE_FIELD_VALUE, text: '+ Create (add on save)' });
				select.value = item.detectedKey ?? (state === 'ignored' ? '' : CREATE_FIELD_VALUE);
				select.onchange = () => {
					const value = select.value;
					if (value === CREATE_FIELD_VALUE) {
						draft.systemFieldDecisions[decisionKey] = 'create';
						draft.systemFieldMap[item.field] = draft.systemFieldMap[item.field] || item.field;
					} else if (!value) {
						draft.systemFieldDecisions[decisionKey] = 'ignore';
						delete draft.systemFieldMap[item.field];
					} else {
						delete draft.systemFieldDecisions[decisionKey];
						draft.systemFieldMap[item.field] = value;
					}
					this.updateDraft({
						systemFieldMap: { ...draft.systemFieldMap },
						systemFieldDecisions: { ...draft.systemFieldDecisions },
					}, true);
				};
			}
		}

		const result = this.scanResult ?? {
			byRole: Object.fromEntries(BOOK_ROLES.map(item => [item, []])) as unknown as ScanResult['byRole'],
			entries: [],
		};
		const modelName = this.resolveBeatModelLabel(draft);
		const repairPlan = buildRepairPlan(result, role, { modelName });
		const creationPlan = buildFieldCreationPlan(
			result,
			draft.systemFieldDecisions,
			draft.systemFieldMap,
			{ modelName },
		).find(item => item.role === role);
		// Jeden plan do podglądu i aplikacji: poprawki + pola do dodania przy zapisie.
		const repairByPath = new Map(repairPlan.files.map(file => [file.path, file]));
		const creationByPath = new Map((creationPlan?.files ?? []).map(file => [file.path, file]));
		const previewPlan = {
			role,
			files: [...new Set([...repairByPath.keys(), ...creationByPath.keys()])].map(path => {
				const repair = repairByPath.get(path);
				const creation = creationByPath.get(path);
				return {
					path,
					role,
					fixes: [...(repair?.fixes ?? []), ...(creation?.fixes ?? [])],
					diff: [...(repair?.diff ?? []), ...(creation?.diff ?? [])],
				};
			}),
		};
		new Setting(section)
			.setName('Frontmatter preview')
			.setDesc('Show files before and after changes. Changes are saved upon confirmation.')
			.addButton(button => {
				button
					.setButtonText(`Review changes (${previewPlan.files.length})`)
					.setDisabled(previewPlan.files.length === 0)
					.onClick(() => {
						new FixPreviewModal(
							this.app,
							this.plugin,
							previewPlan,
							usedKeys,
							() => this.refreshDerived(),
							() => void this.confirm(),
						).open();
					});
			});
	}

	private formatChangeValue(value: unknown): string {
		if (Array.isArray(value)) return `[${value.map(item => String(item)).join(', ')}]`;
		if (value === undefined || value === null) return '—';
		return String(value);
	}

	private getSanitizedCustomBeats(draft: BookSetupDraft) {
		return (draft.customBeats ?? []).map((beat, index) => ({
			...beat,
			name: beat.name.trim() || `Beat ${index + 1}`,
		}));
	}

	/** Computes the change plan shown on the final tab of the wizard. */
	private buildChangeSummary(draft: BookSetupDraft): {
		added: string[];
		removed: string[];
		bookDiff: string[];
		fileNotes: string[];
	} {
		const service = this.plugin.bookConfigService;
		const root = draft.mode === 'create'
			? normPath(draft.targetFolder ? `${draft.targetFolder}/${safeFileName(draft.name)}` : safeFileName(draft.name))
			: draft.bookRootFolder ?? '';
		const assignments = this.assignmentsWithDefaults(root, draft.roleAssignments, draft.mode === 'create');
		const oldFile = draft.editingBookPath ? service.getBookFile(draft.editingBookPath) : null;
		const oldConfig = oldFile ? service.getConfigFromCache(oldFile) : null;
		const templateId = this.effectiveTemplateId(oldConfig);
		const isCustom = isCustomBeatPresetId(templateId);
		const customBeatsList = this.getSanitizedCustomBeats(draft);
		const modelLabel = this.resolveBeatModelLabel(draft, oldConfig);
		const nextFm = service.toFrontmatter(
			service.configFromDraft(
				assignments,
				templateId,
				draft.systemFieldMap,
				oldConfig,
				{
					beatModelName: modelLabel,
					customBeats: draft.mode === 'create' ? (isCustom ? customBeatsList : []) : undefined,
				},
			),
		);
		const oldFm = oldConfig ? service.toFrontmatter(oldConfig) : {};
		const bookPath = draft.editingBookPath ?? normPath(`${root}/${safeFileName(draft.name)}.md`);

		const bookDiff: string[] = [];
		for (const key of Array.from(new Set([...Object.keys(oldFm), ...Object.keys(nextFm)])).sort()) {
			const before = oldFm[key];
			const after = nextFm[key];
			if (before === undefined && after !== undefined) {
				bookDiff.push(`+ ${key}: ${this.formatChangeValue(after)}`);
			} else if (before !== undefined && after === undefined) {
				bookDiff.push(`- ${key}: ${this.formatChangeValue(before)}`);
			} else if (JSON.stringify(before) !== JSON.stringify(after)) {
				bookDiff.push(`~ ${key}: ${this.formatChangeValue(before)} → ${this.formatChangeValue(after)}`);
			}
		}

		const added: string[] = [];
		const removed: string[] = [];
		const fileNotes: string[] = [];
		const presets = this.plugin.bookService.getAvailableBeatPresets();
		const preset = presets.find(item => item.id === normalizeBeatPresetId(draft.selectedTemplateId));

		if (draft.mode === 'create') {
			added.push(bookPath);
			fileNotes.push(`New folders: ${DEFAULT_ROLE_FOLDER.beats}, ${DEFAULT_ROLE_FOLDER.scenes}, ${DEFAULT_ROLE_FOLDER.arcs}, ${DEFAULT_ROLE_FOLDER.subplots}, ${DEFAULT_ROLE_FOLDER.mechanics}, ${DEFAULT_ROLE_FOLDER.secrets}`);
			for (const role of BOOK_ROLES) {
				if (!this.includeSample(role)) continue;
				if (role === 'beats') {
					const beatsToCreate = isCustom ? customBeatsList : (preset?.beats ?? []);
					if (beatsToCreate.length > 0) {
						for (let i = 0; i < beatsToCreate.length; i++) {
							const beat = beatsToCreate[i]!;
							added.push(`${root}/${DEFAULT_ROLE_FOLDER.beats}/${String(i + 1).padStart(2, '0')} - ${safeFileName(beat.name)}.md`);
						}
						fileNotes.push(`${DEFAULT_ROLE_FOLDER.beats}/: Class: Beat, Beat Model: ${modelLabel ?? 'Custom'}, Act, Order, name, description, status`);
					} else {
						added.push(`${root}/${DEFAULT_ROLE_FOLDER.beats}/ (no default beat files — Custom)`);
					}
				} else {
					const sample = SAMPLE_FILES[role].split('/').pop() ?? `${ROLE_DEFS[role].className}.md`;
					added.push(`${root}/${DEFAULT_ROLE_FOLDER[role]}/${sample}`);
					fileNotes.push(`${DEFAULT_ROLE_FOLDER[role]}/${sample}: Class: ${ROLE_DEFS[role].className}, ${ROLE_DEFS[role].requiredKeys.join(', ')}`);
				}
			}
		} else if (!draft.editingBookPath) {
			added.push(bookPath);
		}

		if (draft.mode === 'existing' && this.scanResult) {
			for (const role of BOOK_ROLES) {
				for (const file of buildRepairPlan(this.scanResult, role, { modelName: modelLabel }).files) {
					const fixes = file.fixes.map(fix => {
						if (fix.kind === 'add-class') return `+ Class: ${this.formatChangeValue(fix.value)}`;
						if (fix.kind === 'add-field') return `+ ${fix.key}: ${this.formatChangeValue(fix.value)}`;
						return `~ ${fix.from} → ${fix.to}`;
					});
					fileNotes.push(`${file.path}: ${fixes.join(', ')}`);
				}
			}
			const creationPlans = buildFieldCreationPlan(
				this.scanResult,
				draft.systemFieldDecisions,
				draft.systemFieldMap,
				{ modelName: modelLabel },
			);
			for (const plan of creationPlans) {
				fileNotes.push(`${ROLE_DEFS[plan.role].label}: add system fields in ${plan.files.length} files`);
			}
		}

		return { added, removed, bookDiff, fileNotes };
	}

	private renderChangeGroup(parent: HTMLElement, title: string, lines: string[]): void {
		const box = parent.createDiv('feather-flame-book-setup-changes');
		box.createEl('h4', { text: title });
		const list = box.createDiv('feather-flame-book-setup-change-lines');
		for (const line of lines) {
			list.createDiv({ cls: 'feather-flame-book-setup-change-line', text: line });
		}
	}

	private renderConfirmPanel(parent: HTMLElement, draft: BookSetupDraft): void {
		parent.createEl('h3', { text: 'Summary of changes' });
		const summary = parent.createDiv('feather-flame-book-setup-summary');
		const root = draft.mode === 'create'
			? normPath(draft.targetFolder ? `${draft.targetFolder}/${safeFileName(draft.name)}` : safeFileName(draft.name))
			: draft.bookRootFolder ?? '—';

		const templatePreset = this.plugin.bookService.getAvailableBeatPresets()
			.find(item => item.id === normalizeBeatPresetId(draft.selectedTemplateId));
		const lines: [string, string][] = [
			['Book name', draft.name || '—'],
			['Configuration mode', draft.editingBookPath ? 'Editing existing book' : draft.mode === 'create' ? 'New book' : 'Import existing folder'],
			['Book folder', root],
			['Beat system', templatePreset?.name ?? normalizeBeatPresetId(draft.selectedTemplateId)],
			['Mapped system fields', String(Object.keys(draft.systemFieldMap).length)],
			['Fields to create', String(Object.values(draft.systemFieldDecisions).filter(value => value === 'create').length)],
		];
		for (const role of BOOK_ROLES) {
			const folder = draft.roleAssignments.find(item => item.role === role)?.folderPath;
			lines.push([`${ROLE_DEFS[role].label} folder`, folder ?? '—']);
		}
		for (const [label, value] of lines) {
			const row = summary.createDiv('feather-flame-book-setup-summary-row');
			row.createEl('strong', { text: `${label}:` });
			row.createSpan({ text: value });
		}

		const changes = this.buildChangeSummary(draft);
		const subTab: ConfirmSubTab = draft.confirmSubTab ?? 'files';
		const subTabs = parent.createDiv('feather-flame-book-setup-subtabs');
		const subTabDefs: [ConfirmSubTab, string][] = [
			['files', 'Files'],
			['book', 'Book frontmatter'],
			['content', 'Story files'],
		];
		for (const [key, label] of subTabDefs) {
			const button = subTabs.createEl('button', {
				text: label,
				cls: `feather-flame-book-setup-subtab ${subTab === key ? 'is-active' : ''}`,
			});
			button.onclick = () => this.updateDraft({ confirmSubTab: key }, true);
		}

		const subPanel = parent.createDiv('feather-flame-book-setup-subpanel');
		if (subTab === 'files') {
			this.renderChangeGroup(subPanel, 'Files to add', changes.added.length > 0 ? changes.added : ['none']);
			this.renderChangeGroup(subPanel, 'Files to remove', changes.removed.length > 0 ? changes.removed : ['none']);
		} else if (subTab === 'book') {
			this.renderChangeGroup(subPanel, 'Book file frontmatter', changes.bookDiff.length > 0 ? changes.bookDiff : ['no changes']);
		} else {
			this.renderChangeGroup(subPanel, 'File frontmatter & fixes', changes.fileNotes.length > 0 ? changes.fileNotes : ['none']);
		}

		if (this.createError) {
			parent.createEl('p', { cls: 'feather-flame-book-setup-error', text: this.createError });
		}

		const actions = parent.createDiv('feather-flame-book-setup-actions');
		new ButtonComponent(actions)
			.setButtonText(draft.editingBookPath ? 'Save changes' : 'Create book')
			.setCta()
			.setDisabled(!!this.validateName(draft.name) || (draft.mode === 'existing' && !draft.bookRootFolder))
			.onClick(() => void this.confirm());
	}

	// ── Handlers ────────────────────────────────────────────────────────────

	private assignmentsWithDefaults(root: string, assignments: RoleAssignment[], fillMissing: boolean): RoleAssignment[] {
		return assignments.map(assignment => ({
			...assignment,
			folderPath: assignment.folderPath
				? normPath(assignment.folderPath)
				: fillMissing ? normPath(`${root}/${DEFAULT_ROLE_FOLDER[assignment.role]}`) : null,
		}));
	}

	private async activateBook(file: TFile): Promise<void> {
		await this.plugin.bookConfigService.activateBookFile(file.path, this.draft.name.trim() || pathBasename(file.path));
	}

	private async confirm(): Promise<void> {
		const draft = this.draft;
		const error = this.validateName(draft.name);
		if (error) {
			this.createError = error;
			this.render();
			return;
		}
		this.createError = null;

		try {
			const name = draft.name.trim();
			let file: TFile;
			let assignments: RoleAssignment[];
			let finalModelName = this.resolveBeatModelLabel(draft);

			if (draft.mode === 'create') {
				const root = normPath(draft.targetFolder ? `${draft.targetFolder}/${safeFileName(name)}` : safeFileName(name));
				const templateId = this.effectiveTemplateId(null);
				const isCustom = isCustomBeatPresetId(templateId);
				const customBeats = isCustom ? this.getSanitizedCustomBeats(draft) : undefined;
				const project = await this.plugin.bookService.createBook({
					title: name,
					parentFolder: draft.targetFolder,
					includeBeats: this.includeSample('beats'),
					beatPresetId: templateId,
					beatModelName: finalModelName,
					customBeats,
					includeArcs: this.includeSample('arcs'),
					includeSubplots: this.includeSample('subplots'),
					includeMechanics: this.includeSample('mechanics'),
					includeSecrets: this.includeSample('secrets'),
					includeScenes: this.includeSample('scenes'),
				});
				assignments = this.assignmentsWithDefaults(project.rootFolder ?? root, draft.roleAssignments, true);
				const config = this.plugin.bookConfigService.configFromDraft(
					assignments,
					templateId,
					draft.systemFieldMap,
					null,
					{
						beatModelName: finalModelName,
						customBeats: isCustom ? customBeats : [],
					},
				);
				file = await this.plugin.bookConfigService.createBookFile(project.rootFolder ?? root, name, config);
			} else {
				const root = draft.bookRootFolder;
				if (!root) throw new Error('Select a book folder.');
				assignments = this.assignmentsWithDefaults(root, draft.roleAssignments, false);

				if (draft.editingBookPath) {
					const existing = this.plugin.bookConfigService.getBookFile(draft.editingBookPath);
					if (!existing) throw new Error('Book file does not exist in the vault.');
					// Read fresh content: book file is the source of truth.
					const existingConfig = await this.plugin.bookConfigService.readConfig(existing);
					finalModelName = this.resolveBeatModelLabel(draft, existingConfig);
					const config = this.plugin.bookConfigService.configFromDraft(
						assignments,
						this.effectiveTemplateId(existingConfig),
						draft.systemFieldMap,
						existingConfig,
						{ beatModelName: finalModelName },
					);
					await this.plugin.bookConfigService.writeConfig(existing, config);
					file = existing;
				} else {
					const config = this.plugin.bookConfigService.configFromDraft(
						assignments,
						this.effectiveTemplateId(null),
						draft.systemFieldMap,
						null,
						{ beatModelName: finalModelName },
					);
					file = await this.plugin.bookConfigService.createBookFile(root, name, config);
				}
			}

			// System fields without a key marked as "create" are added to role files
			// only when saving the book — just like other approved fixes.
			const creationPlans = buildFieldCreationPlan(
				this.plugin.bookConfigService.scan(assignments),
				draft.systemFieldDecisions,
				draft.systemFieldMap,
				{ modelName: finalModelName },
			);
			let addedFiles = 0;
			for (const plan of creationPlans) {
				addedFiles += await this.plugin.bookConfigService.applyFixes(plan, plan.files.map(item => item.path));
			}

			// Activate the book only after successful save and re-read.
			await this.activateBook(file);
			await this.finish(
				addedFiles > 0
					? `Book "${name}" saved. Added attributes in ${addedFiles} files.`
					: `Book "${name}" saved.`,
			);
		} catch (error) {
			this.createError = error instanceof Error ? error.message : String(error);
			this.render();
		}
	}

	private async finish(message: string): Promise<void> {
		this.plugin.settings.books!.setupDraft = null;
		await this.plugin.saveSettings();
		new Notice(message);
		this.onDone();
	}

	private async cancel(): Promise<void> {
		this.plugin.settings.books!.setupDraft = null;
		await this.plugin.saveSettings();
		this.onDone();
	}
}
