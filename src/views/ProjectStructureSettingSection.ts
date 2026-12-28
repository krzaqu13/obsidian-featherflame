import { Notice, setIcon } from 'obsidian';
import { plural } from '../i18n';
import type FeatherFlamePlugin from '../main';
import { ALL_STRUCTURE_PRESETS, createDefaultStructureSettings } from '../models/StructurePresets';
import type { StructureProfile } from '../models/StructureProfile';
import { createButton } from '../ui/button';

export class ProjectStructureSettingSection {
	private plugin: FeatherFlamePlugin;
	private containerEl: HTMLElement;
	private activeTab: 'preset' | 'beats' | 'preview' = 'preset';

	constructor(containerEl: HTMLElement, plugin: FeatherFlamePlugin) {
		this.containerEl = containerEl;
		this.plugin = plugin;
		if (!this.plugin.settings.projectStructure) {
			this.plugin.settings.projectStructure = createDefaultStructureSettings();
		}
	}

	/** Profile edits are written to the book file; settings keep only a copy. */
	private async persistProfile(profile: StructureProfile): Promise<void> {
		this.plugin.structureManager.saveActiveProfile(profile);
		await this.plugin.saveSettings();
	}

	public render(): void {
		this.containerEl.empty();
		const sectionEl = this.containerEl.createDiv({ cls: 'feather-flame-project-structure-section' });
		const header = sectionEl.createDiv({ cls: 'feather-flame-project-structure-header' });
		const icon = header.createSpan({ cls: 'feather-flame-project-structure-icon' });
		setIcon(icon, 'folder-tree');
		header.createSpan({ cls: 'feather-flame-project-structure-title', text: 'Project structure' });

		const content = sectionEl.createDiv({ cls: 'feather-flame-project-structure-content' });
		const activeProject = this.plugin.projectManager.getActiveProject();
		const activeProfile = this.plugin.structureManager.getActiveProfile();
		if (!activeProfile) {
			content.setText('No active structure profile.');
			return;
		}

		const summary = content.createDiv({
			cls: 'feather-flame-project-structure-summary',
			text: `${activeProfile.name} · ${activeProfile.beats.length} ${plural(activeProfile.beats.length, 'beat')} · ${activeProfile.arcElements.length} arc elements`,
		});
		summary.style.marginBottom = '12px';

		const tabBar = content.createDiv({ cls: 'feather-flame-project-structure-tabs' });
		const tabs = [
			{ id: 'preset', label: 'Preset' },
			{ id: 'beats', label: 'Beats' },
			{ id: 'preview', label: 'Preview' },
		] as const;

		const tabPanels: Record<string, HTMLElement> = {};
		tabs.forEach(tab => {
			const button = createButton(tabBar, 'base', {
				cls: `feather-flame-project-structure-tab${tab.id === this.activeTab ? ' is-active' : ''}`,
				text: tab.label,
			});
			button.addEventListener('click', () => {
				this.activeTab = tab.id;
				this.render();
			});
		});

		const presetPanel = content.createDiv({ cls: 'feather-flame-project-structure-panel is-visible' });
		tabPanels.preset = presetPanel;
		const presetRow = presetPanel.createDiv({ cls: 'feather-flame-project-structure-presets' });
		ALL_STRUCTURE_PRESETS.forEach(preset => {
			const card = presetRow.createDiv({
				cls: `feather-flame-project-structure-card${preset.id === activeProfile.basedOn || preset.id === activeProfile.id ? ' is-active' : ''}`,
			});
			card.createDiv({ cls: 'feather-flame-project-structure-card-name', text: preset.name });
			card.createDiv({ cls: 'feather-flame-project-structure-card-desc', text: preset.description ?? 'No description.' });
			card.addEventListener('click', async () => {
				const profile = this.plugin.structureManager.createProfileFromPreset(preset.id);
				this.plugin.structureManager.setActiveProfile(profile.id);
				await this.persistProfile(activeProfile);
				this.render();
			});
		});

		const formPanel = content.createDiv({ cls: 'feather-flame-project-structure-panel' });
		tabPanels.beats = formPanel;
		const form = formPanel.createDiv({ cls: 'feather-flame-project-structure-form' });
		const nameRow = form.createDiv({ cls: 'feather-flame-project-structure-row' });
		nameRow.createSpan({ text: 'Profile name' });
		const nameInput = nameRow.createEl('input', { type: 'text', value: activeProfile.name });
		nameInput.addEventListener('change', async () => {
			activeProfile.name = nameInput.value.trim() || activeProfile.name;
			await this.persistProfile(activeProfile);
			this.render();
		});

		const projectTitleRow = form.createDiv({ cls: 'feather-flame-project-structure-row' });
		projectTitleRow.createSpan({ text: 'Book title' });
		const defaultProjectTitle = activeProject?.title || 'New book';
		const defaultProjectRoot = activeProject?.rootFolder || activeProject?.filePath || defaultProjectTitle;
		const projectTitleInput = projectTitleRow.createEl('input', { type: 'text', value: defaultProjectTitle });
		projectTitleInput.addEventListener('change', async () => {
			if (!activeProject) return;
			this.plugin.projectManager.updateProject(activeProject.id, { title: projectTitleInput.value.trim() || defaultProjectTitle });
			this.render();
		});

		const beatsBox = form.createDiv({ cls: 'feather-flame-project-structure-beats' });
		const beatsHeader = beatsBox.createDiv({ cls: 'feather-flame-project-structure-beats-header' });
		beatsHeader.createDiv({ cls: 'feather-flame-project-structure-section-label', text: 'Beats' });
		const mapBeatsButton = createButton(beatsHeader, 'base', {
			cls: 'feather-flame-project-structure-map-beats',
			variant: 'cta',
			text: 'Map existing beats',
		});
		mapBeatsButton.addEventListener('click', async () => {
			if (!activeProject?.rootFolder) {
				new Notice('Set the active project folder first.');
				return;
			}
			const mapped = this.plugin.structureManager.mapExistingBeatFiles(activeProfile);
			if (mapped === 0) {
				new Notice(`No beat files found in folder “${activeProject.rootFolder}/${activeProfile.folders.beats}”.`);
				return;
			}
			await this.persistProfile(activeProfile);
			new Notice(`Mapped ${mapped} ${plural(mapped, 'file')} to profile “${activeProfile.name}”. Name and field changes will sync automatically.`);
			this.render();
		});
		if (activeProfile.beats.length === 0) {
			beatsBox.createDiv({ cls: 'feather-flame-project-structure-empty', text: 'No beats. Choose a preset or add your first beat.' });
		} else {
			activeProfile.beats.forEach((beat, index) => {
				const row = beatsBox.createDiv({ cls: 'feather-flame-project-structure-beat-row' });
				const enabledWrap = row.createDiv({ cls: 'feather-flame-project-structure-toggle-wrap' });
				const enabled = enabledWrap.createEl('input', { type: 'checkbox' });
				enabled.checked = beat.enabled !== false;
				enabled.className = 'feather-flame-project-structure-checkbox';
				enabled.addEventListener('change', async () => {
					beat.enabled = enabled.checked;
					await this.persistProfile(activeProfile);
				});

				const name = row.createEl('input', { type: 'text', value: beat.name });
				name.placeholder = 'Beat name';
				name.addEventListener('change', async () => {
					beat.name = name.value.trim() || beat.name;
					await this.persistProfile(activeProfile);
					this.render();
				});

				const act = row.createEl('input', { type: 'number', value: String(beat.act || 1) });
				act.min = '1';
				act.addEventListener('change', async () => {
					beat.act = Number(act.value) || 1;
					await this.persistProfile(activeProfile);
				});

				const range = row.createEl('input', { type: 'text', value: beat.range || '' });
				range.placeholder = '0-10';
				range.addEventListener('change', async () => {
					beat.range = range.value;
					await this.persistProfile(activeProfile);
				});

				const removeBtn = createButton(row, 'base', { text: 'Remove' });
				removeBtn.addEventListener('click', async () => {
					activeProfile.beats.splice(index, 1);
					await this.persistProfile(activeProfile);
					this.render();
				});
			});
		}

		const addBeatButton = createButton(form, 'base', { variant: 'cta', text: 'Add beat' });
		addBeatButton.addEventListener('click', async () => {
			activeProfile.beats.push({
				name: `New beat ${activeProfile.beats.length + 1}`,
				act: 1,
				range: '',
				enabled: true,
				order: activeProfile.beats.length + 1,
			});
			await this.persistProfile(activeProfile);
			this.render();
		});

		const previewPanel = content.createDiv({ cls: 'feather-flame-project-structure-panel' });
		tabPanels.preview = previewPanel;
		const plan = this.plugin.structureManager.buildPlan(
			activeProfile,
			projectTitleInput.value || defaultProjectTitle,
			['Protagonist', 'Antagonist'],
			defaultProjectRoot,
		);
		const preview = previewPanel.createDiv({ cls: 'feather-flame-project-structure-preview' });
		preview.createDiv({ cls: 'feather-flame-project-structure-section-label', text: 'Generation preview' });
		plan.slice(0, 8).forEach(entry => {
			preview.createDiv({ cls: 'feather-flame-project-structure-entry', text: entry.path });
		});

		Object.entries(tabPanels).forEach(([key, panel]) => {
			panel.toggleClass('is-visible', key === this.activeTab);
		});

		const actions = content.createDiv({ cls: 'feather-flame-project-structure-actions' });
		const saveButton = createButton(actions, 'base', { variant: 'cta', text: 'Save profile' });
		saveButton.addEventListener('click', async () => {
			const validation = this.plugin.structureManager.validateProfile(activeProfile);
			if (!validation.valid) {
				new Notice(validation.errors.join('\n'));
				return;
			}
			await this.persistProfile(activeProfile);
			new Notice(`Profile “${activeProfile.name}” saved.`);
		});

		const createStructureButton = createButton(actions, 'base', { variant: 'cta', text: 'Create structure' });
		createStructureButton.addEventListener('click', async () => {
			const validation = this.plugin.structureManager.validateProfile(activeProfile);
			if (!validation.valid) {
				new Notice(validation.errors.join('\n'));
				return;
			}
			const result = await this.plugin.structureManager.generateProjectFiles(
				activeProfile,
				projectTitleInput.value || defaultProjectTitle,
				['Protagonist', 'Antagonist'],
				defaultProjectRoot,
			);
			const total = result.created.length + result.skipped.length + result.errors.length;
			new Notice(
				result.created.length > 0
					? `Created ${result.created.length} items. Skipped: ${result.skipped.length}. Errors: ${result.errors.length}.`
					: `No items created. Skipped: ${result.skipped.length}. Errors: ${result.errors.length}.`,
			);
			if (total > 0) {
				this.render();
			}
		});
	}
}
