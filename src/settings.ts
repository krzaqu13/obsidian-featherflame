import { App, PluginSettingTab, Setting } from 'obsidian';
import type FeatherFlamePlugin from './main';
import type { AreaConfig } from './models/Area';
import type { StoryBeatsSettings, BeatDefinition } from './models/StoryBeats';
import type { ProjectStructureSettings } from './models/StructureProfile';
import type { BooksSettingsState } from './models/BookConfig';
import { createDefaultStructureSettings } from './models/StructurePresets';
import { createDefaultStoryBeatsSettings } from './models/StoryBeatsPresets';
import { BooksSettingSection } from './views/books/BooksSettingSection';
import { DataJsonHygieneModal } from './views/DataJsonHygieneModal';

export interface SavedBeatModel {
	id: string;
	name: string;
	beats: BeatDefinition[];
	createdAt?: number;
}

export interface FeatherFlameSettings {
	defaultArea?: string;
	areaConfigs?: AreaConfig[];
	storyBeats?: StoryBeatsSettings;
	projectStructure?: ProjectStructureSettings;
	fillBeatSectionsOnOpen?: boolean;
	plotGrid?: Record<string, PlotGridState>;
	customBeatModels?: SavedBeatModel[];
	/** Book wizard state: active file and unfinished form draft. */
	books?: BooksSettingsState;
}

export interface PlotGridState {
	columns: { id: string; name: string; kind?: 'subplot' | 'arc' | 'custom'; sourceKey?: string }[];
	cells: Record<string, Record<string, string>>;
	hiddenMappings?: string[];
}

export const DEFAULT_SETTINGS: FeatherFlameSettings = {
	defaultArea: 'writing',
	areaConfigs: undefined,
	projectStructure: createDefaultStructureSettings(),
	storyBeats: createDefaultStoryBeatsSettings(),
	fillBeatSectionsOnOpen: false,
	customBeatModels: [],
	books: { activeBookPath: null, setupDraft: null, setupRecovery: null },
};

export class FeatherFlameSettingTab extends PluginSettingTab {
	plugin: FeatherFlamePlugin;

	constructor(app: App, plugin: FeatherFlamePlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		new BooksSettingSection(containerEl, this.plugin).render();
		containerEl.createEl('h3', { text: 'PlotGrid' });
		new Setting(containerEl)
			.setName('Fill beat sections on open')
			.setDesc('Disabled by default. When enabled, automatically adds missing empty sections to opened beat notes.')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.fillBeatSectionsOnOpen === true)
				.onChange(async value => {
					this.plugin.settings.fillBeatSectionsOnOpen = value;
					await this.plugin.saveSettings();
				}));
		new Setting(containerEl)
			.setName('Data.json hygiene')
			.setDesc('Check consistency of profiles, tabs, and PlotGrid metadata. Repairs require confirmation and backup.')
			.addButton(button => button
				.setButtonText('Inspect data')
				.onClick(() => new DataJsonHygieneModal(
					this.app,
					this.plugin.settings,
					async repaired => {
						this.plugin.settings = repaired;
						await this.plugin.saveSettings();
					},
				).open()));
	}
}
