import { App, Notice, setIcon, Setting, TFile } from 'obsidian';
import type FeatherFlamePlugin from '../../main';
import type { FeatherFlameProject } from '../../models/Project';
import type { BeatDefinition } from '../../models/StoryBeats';
import { ALL_LIBRARY_ITEMS } from '../../models/StoryBeatsPresets';
import { isCustomBeatPresetId, normalizeBeatPresetId } from '../../services/bookSetupLogic';
import { createButton } from '../../ui/button';
import { renderBeatsPreview } from './BeatsPreviewHelper';
import { CustomBeatsEditor } from './CustomBeatsEditor';
import { BeatSystemConfirmModal } from './BeatSystemConfirmModal';

export class BookCustomizeInlineView {
	private app: App;
	private plugin: FeatherFlamePlugin;
	private project: FeatherFlameProject;
	private onUpdated: () => void;

	private activeClass: string = 'Arc';
	private selectedBeatPresetId: string = 'save_the_cat';
	private beatModelName: string = 'Custom';
	private containerEl: HTMLElement | null = null;
	private expandedFiles: Set<string> = new Set();
	private customBeats: BeatDefinition[] = [];

	constructor(app: App, plugin: FeatherFlamePlugin, project: FeatherFlameProject, onUpdated: () => void) {
		this.app = app;
		this.plugin = plugin;
		this.project = project;
		this.onUpdated = onUpdated;
		if (project.structureProfileId) {
			this.selectedBeatPresetId = normalizeBeatPresetId(project.structureProfileId);
		}
		if (project.beatModelName) {
			this.beatModelName = project.beatModelName;
		}
		this.customBeats = project.customBeats && project.customBeats.length > 0
			? JSON.parse(JSON.stringify(project.customBeats))
			: [];

		this.loadExistingBeatsFromDisk();
	}

	setProject(project: FeatherFlameProject): void {
		this.project = project;
		if (project.structureProfileId) {
			this.selectedBeatPresetId = normalizeBeatPresetId(project.structureProfileId);
		}
		if (project.beatModelName) {
			this.beatModelName = project.beatModelName;
		}
		if (project.customBeats && project.customBeats.length > 0) {
			this.customBeats = JSON.parse(JSON.stringify(project.customBeats));
		}
		this.loadExistingBeatsFromDisk();
	}

	/**
	 * Jeśli w folderze Beats/ są już pliki beatów, automatycznie wczytuje ich zawartość
	 * oraz wykrywa nazwę 'Beat Model', przypisując je do edytora.
	 */
	private loadExistingBeatsFromDisk(): void {
		if (!this.project.rootFolder) return;
		const diskData = this.plugin.bookService.readBeatsFromFolder(this.project.rootFolder);

		if (diskData.beats.length > 0) {
			this.customBeats = diskData.beats;
			if (diskData.beatModelName) {
				this.beatModelName = diskData.beatModelName;
				this.project.beatModelName = diskData.beatModelName;
			}
			const isBuiltIn = diskData.beatModelName
				? ALL_LIBRARY_ITEMS.some(
					i => i.id !== 'custom' && (i.name.toLowerCase() === diskData.beatModelName?.toLowerCase() || i.id === diskData.beatModelName?.toLowerCase()),
				)
				: false;
			if (!isBuiltIn) {
				this.selectedBeatPresetId = 'custom';
				this.project.structureProfileId = 'custom';
			}
			this.plugin.projectManager.updateProject(this.project.id, {
				customBeats: this.customBeats,
				beatModelName: this.beatModelName,
				structureProfileId: this.selectedBeatPresetId,
			});
		}
	}

	render(container: HTMLElement): void {
		this.containerEl = container;
		container.empty();
		container.addClass('feather-flame-book-customize-inline');

		// Header sekcji dostosowywania
		const inlineHeader = container.createDiv('feather-flame-inline-customize-header');
		const headerLeft = inlineHeader.createDiv('feather-flame-inline-header-left');
		setIcon(headerLeft.createSpan('feather-flame-inline-header-icon'), 'sliders');
		headerLeft.createEl('h3', { text: `Customizing: ${this.project.title}` });

		if (this.beatModelName) {
			inlineHeader.createSpan({
				cls: 'feather-flame-active-badge',
				text: `Beat Model: ${this.beatModelName}`,
			});
		}

		// SECTION A: Beat System
		const beatSection = container.createDiv('feather-flame-customize-section');
		beatSection.createEl('h4', { text: 'A. Beat System' });
		beatSection.createEl('p', {
			cls: 'feather-flame-section-desc',
			text: 'Manage the story beat structure model. Selecting "Custom" lets you name the model, create your own beats, and save it globally to the plugin.',
		});

		const beatPresetWrap = beatSection.createDiv('feather-flame-beat-preset-wrap');
		const beatsDisplayContainer = beatSection.createDiv('feather-flame-beats-display-container');

		const renderBeatsArea = () => {
			beatsDisplayContainer.empty();
			if (isCustomBeatPresetId(this.selectedBeatPresetId)) {
				const customEditor = new CustomBeatsEditor(
					this.customBeats,
					this.beatModelName,
					(updatedBeats, updatedName) => {
						this.customBeats = updatedBeats;
						this.beatModelName = updatedName;
						this.plugin.projectManager.updateProject(this.project.id, {
							customBeats: updatedBeats,
							beatModelName: updatedName,
						});
					},
					async (modelName, beats) => {
						await this.plugin.bookService.saveGlobalBeatModel(modelName, beats);
						new Notice(`Saved beat model "${modelName}" to plugin settings! It is now available across all books.`);
						if (this.containerEl) this.render(this.containerEl);
					},
				);
				customEditor.render(beatsDisplayContainer);
			} else {
				renderBeatsPreview(
					beatsDisplayContainer,
					this.selectedBeatPresetId,
					this.plugin.settings.customBeatModels || [],
				);
			}
		};

		const availablePresets = this.plugin.bookService.getAvailableBeatPresets();

		new Setting(beatPresetWrap)
			.setName('Beat structure preset')
			.setDesc('Select a built-in profile, a saved custom model, or Custom mode.')
			.addDropdown(drop => {
				for (const item of availablePresets) {
					drop.addOption(item.id, item.name);
				}
				drop.setValue(this.selectedBeatPresetId);
				drop.onChange(val => {
					this.selectedBeatPresetId = val;
					if (isCustomBeatPresetId(val)) {
						if (!this.beatModelName || this.beatModelName === 'Blank Custom' || this.beatModelName === 'Custom') {
							this.beatModelName = `${this.project.title} - Custom Model`;
						}
					} else {
						const selectedItem = availablePresets.find(i => i.id === val);
						if (selectedItem) {
							this.beatModelName = selectedItem.name.replace(' (Custom)', '');
						}
					}
					renderBeatsArea();
				});
			})
			.addButton(btn => {
				btn.setButtonText('Apply beat system to book')
					.setWarning()
					.setTooltip('Creates beat files in this book\'s Beats/ folder and updates references')
					.onClick(() => {
						if (!this.project.rootFolder) {
							new Notice('This book has no assigned folder.');
							return;
						}
						const isCustom = isCustomBeatPresetId(this.selectedBeatPresetId);
						const selectedPreset = availablePresets.find(i => i.id === this.selectedBeatPresetId);
						const presetName = isCustom
							? this.beatModelName
							: (selectedPreset?.name || this.selectedBeatPresetId);

						new BeatSystemConfirmModal(this.app, presetName, async () => {
							try {
								const res = await this.plugin.bookService.replaceBeatSystem(
									this.project.rootFolder || '',
									this.selectedBeatPresetId,
									isCustom ? this.customBeats : undefined,
									presetName,
								);
								this.plugin.projectManager.updateProject(this.project.id, {
									structureProfileId: this.selectedBeatPresetId,
									beatModelName: presetName,
									customBeats: isCustom ? this.customBeats : undefined,
								});
								new Notice(
									`Updated beat system: removed ${res.deleted} old files, cleared ${res.referencesCleared} references, created ${res.created} new beats.`,
								);
								if (this.containerEl) this.render(this.containerEl);
							} catch (e: any) {
								new Notice(`Error updating beat system: ${e.message || e}`);
							}
						}).open();
					});
			});

		// Render beats area (editor or preview)
		renderBeatsArea();

		// SECTION B: Edit individual Class files
		const classSection = container.createDiv('feather-flame-customize-section');
		classSection.createEl('h4', { text: 'B. Edit Class files' });
		classSection.createEl('p', {
			cls: 'feather-flame-section-desc',
			text: 'Browse story elements (collapsed cards), edit their frontmatter, and rename attributes without losing values.',
		});

		const classTabs = classSection.createDiv('feather-flame-class-tabs');
		const classes = ['Arc', 'Subplot', 'Beat', 'Mechanic', 'Secret', 'Scene'];

		for (const clsName of classes) {
			const tabBtn = createButton(classTabs, 'base', {
				cls: `feather-flame-class-tab-btn ${this.activeClass === clsName ? 'is-active' : ''}`,
				text: clsName,
			});
			tabBtn.onclick = () => {
				this.activeClass = clsName;
				if (this.containerEl) this.render(this.containerEl);
			};
		}

		this.renderClassEditor(classSection);
	}

	private renderClassEditor(container: HTMLElement): void {
		const rootFolder = this.project.rootFolder || '';
		const files = this.plugin.bookService.getClassFiles(rootFolder, this.activeClass);
		const existingAttributes = this.plugin.bookService.getAllAttributesForClass(rootFolder, this.activeClass);

		const editorWrap = container.createDiv('feather-flame-class-editor-wrap');

		const attrRenameBox = editorWrap.createDiv('feather-flame-attr-rename-box');
		const renameHeader = attrRenameBox.createDiv('feather-flame-attr-rename-header');
		setIcon(renameHeader.createSpan('feather-flame-icon-span'), 'edit-3');
		renameHeader.createEl('strong', { text: `Rename attribute across all Class: ${this.activeClass} files` });

		const renameControls = attrRenameBox.createDiv('feather-flame-attr-rename-controls');

		let selectedAttr = existingAttributes[0] || '';
		let newAttrName = '';

		if (existingAttributes.length > 0) {
			const selectAttr = renameControls.createEl('select', { cls: 'dropdown' });
			for (const attr of existingAttributes) {
				const opt = selectAttr.createEl('option', { value: attr, text: attr });
				if (attr === selectedAttr) opt.selected = true;
			}
			selectAttr.onchange = () => {
				selectedAttr = selectAttr.value;
			};

			renameControls.createSpan({ text: ' → ' });

			const newAttrInput = renameControls.createEl('input', {
				type: 'text',
				placeholder: 'New attribute name (e.g. character)',
				cls: 'feather-flame-attr-new-input',
			});
			newAttrInput.oninput = () => {
				newAttrName = newAttrInput.value;
			};

			const renameBtn = createButton(renameControls, 'base', {
				text: 'Rename attribute', variant: 'cta',
			});

			renameBtn.onclick = async () => {
				const from = selectedAttr.trim();
				const to = newAttrName.trim();
				if (!from || !to) {
					new Notice('Select an attribute and enter a new name.');
					return;
				}
				if (from.toLowerCase() === to.toLowerCase()) {
					new Notice('New name must differ from the current name.');
					return;
				}

				renameBtn.disabled = true;
				renameBtn.textContent = 'Renaming...';

				try {
					const result = await this.plugin.bookService.renameAttribute(
						rootFolder,
						this.activeClass,
						from,
						to,
					);
					if (result.success) {
						new Notice(`Renamed attribute "${from}" to "${to}" in ${result.filesModified} files.`);
						if (this.containerEl) this.render(this.containerEl);
					} else {
						new Notice('Failed to rename attribute.');
					}
				} catch (e: any) {
					new Notice(`Error renaming attribute: ${e.message || e}`);
				} finally {
					renameBtn.disabled = false;
					renameBtn.textContent = 'Rename attribute';
				}
			};
		} else {
			attrRenameBox.createEl('p', {
				cls: 'feather-flame-muted-text',
				text: `No files or attributes for Class: ${this.activeClass}. Create the first file below.`,
			});
		}

		const addBar = editorWrap.createDiv('feather-flame-class-add-bar');
		const addInput = addBar.createEl('input', {
			type: 'text',
			placeholder: `Name of new ${this.activeClass}...`,
			cls: 'feather-flame-new-item-input',
		});
		const addBtn = createButton(addBar, 'base', {
			text: `+ Add ${this.activeClass}`, variant: 'cta',
		});

		addBtn.onclick = async () => {
			const name = addInput.value.trim();
			if (!name) {
				new Notice(`Enter a name for the new ${this.activeClass}.`);
				return;
			}
			addBtn.disabled = true;
			try {
				const initialFm: Record<string, any> = {
					name,
				};
				if (this.activeClass === 'Arc') {
					initialFm['owner'] = '';
					initialFm['color'] = '#6366f1';
					initialFm['status'] = 'approved';
				} else if (this.activeClass === 'Subplot') {
					initialFm['color'] = '#ec4899';
					initialFm['status'] = 'proposed';
				} else if (this.activeClass === 'Mechanic') {
					initialFm['color'] = '#f59e0b';
				} else if (this.activeClass === 'Secret') {
					initialFm['title'] = name;
					initialFm['truth'] = '';
					initialFm['known_by'] = [];
				} else if (this.activeClass === 'Beat') {
					initialFm['Act'] = 1;
					initialFm['Order'] = files.length + 1;
					initialFm['status'] = 'open';
				}

				await this.plugin.bookService.createClassFile(rootFolder, this.activeClass, name, initialFm);
				new Notice(`Created file for ${name}.`);
				if (this.containerEl) this.render(this.containerEl);
			} catch (e: any) {
				new Notice(`Error creating file: ${e.message || e}`);
			} finally {
				addBtn.disabled = false;
			}
		};

		const listContainer = editorWrap.createDiv('feather-flame-class-files-list');
		listContainer.createEl('h5', {
			text: `Class: ${this.activeClass} files (${files.length}) — click a file to edit attributes`,
		});

		if (files.length === 0) {
			listContainer.createEl('div', {
				cls: 'feather-flame-empty-state',
				text: `No files tagged Class: ${this.activeClass} in this book.`,
			});
			return;
		}

		for (const file of files) {
			this.renderFileCard(listContainer, file);
		}
	}

	private renderFileCard(container: HTMLElement, file: TFile): void {
		const isExpanded = this.expandedFiles.has(file.path);
		const card = container.createDiv(`feather-flame-class-file-card ${isExpanded ? 'is-expanded' : 'is-collapsed'}`);

		const cache = this.app.metadataCache.getFileCache(file);
		const fm = { ...(cache?.frontmatter || {}) };
		delete fm['position'];

		const attrKeys = Object.keys(fm).filter(k => k.toLowerCase() !== 'class');

		const cardHeader = card.createDiv('feather-flame-file-card-header');

		const leftWrap = cardHeader.createDiv('feather-flame-file-header-left');
		const chevronBtn = leftWrap.createSpan('feather-flame-chevron-icon');
		setIcon(chevronBtn, isExpanded ? 'chevron-down' : 'chevron-right');

		const fileInfo = leftWrap.createDiv('feather-flame-file-info');
		fileInfo.createEl('span', {
			cls: 'feather-flame-file-title-link',
			text: file.basename,
		});

		fileInfo.createSpan({
			cls: 'feather-flame-file-attr-count',
			text: `${attrKeys.length} attributes`,
		});

		leftWrap.onclick = () => {
			if (this.expandedFiles.has(file.path)) {
				this.expandedFiles.delete(file.path);
				card.removeClass('is-expanded');
				card.addClass('is-collapsed');
				setIcon(chevronBtn, 'chevron-right');
				fmBody.style.display = 'none';
			} else {
				this.expandedFiles.add(file.path);
				card.removeClass('is-collapsed');
				card.addClass('is-expanded');
				setIcon(chevronBtn, 'chevron-down');
				fmBody.style.display = 'block';
			}
		};

		const headerActions = cardHeader.createDiv('feather-flame-file-header-actions');

		const openBtn = createButton(headerActions, 'base', {
			text: 'Open',
			cls: 'mod-muted',
		});
		openBtn.onclick = (e) => {
			e.stopPropagation();
			this.app.workspace.openLinkText(file.path, '', false);
		};

		const deleteBtn = createButton(headerActions, 'base', {
			cls: 'feather-flame-icon-btn',
			variant: 'warning',
			title: 'Delete file',
		});
		setIcon(deleteBtn, 'trash-2');
		deleteBtn.onclick = async (e) => {
			e.stopPropagation();
			if (confirm(`Are you sure you want to delete file "${file.basename}"?`)) {
				await this.app.vault.trash(file, true);
				this.expandedFiles.delete(file.path);
				new Notice(`File "${file.basename}" deleted.`);
				if (this.containerEl) this.render(this.containerEl);
			}
		};

		const fmBody = card.createDiv('feather-flame-file-card-body');
		if (!isExpanded) {
			fmBody.style.display = 'none';
		}

		const fmGrid = fmBody.createDiv('feather-flame-fm-grid');

		if (attrKeys.length === 0) {
			fmGrid.createEl('span', {
				cls: 'feather-flame-muted-text',
				text: 'No additional attributes in this file.',
			});
		} else {
			for (const key of attrKeys) {
				const val = fm[key];
				const row = fmGrid.createDiv('feather-flame-fm-row');
				row.createSpan({ cls: 'feather-flame-fm-key', text: `${key}:` });

				const input = row.createEl('input', {
					type: 'text',
					cls: 'feather-flame-fm-input',
					value: Array.isArray(val) ? val.join(', ') : (val !== null && val !== undefined ? String(val) : ''),
				});

				input.onblur = async () => {
					const newVal = input.value.trim();
					let parsedVal: any = newVal;
					if (Array.isArray(val)) {
						parsedVal = newVal ? newVal.split(',').map(s => s.trim()) : [];
					} else if (typeof val === 'number') {
						const num = parseFloat(newVal);
						parsedVal = isNaN(num) ? newVal : num;
					}

					if (parsedVal !== val) {
						await this.plugin.bookService.updateFrontmatter(file, { [key]: parsedVal });
						new Notice(`Updated ${key} in ${file.basename}`);
					}
				};
			}
		}
	}
}
