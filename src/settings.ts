import { App, PluginSettingTab } from 'obsidian';
import type FeatherFlamePlugin from './main';
import type { AreaConfig } from './models/Area';
import type { StoryBeatsSettings, BeatDefinition } from './models/StoryBeats';
import type { ProjectStructureSettings } from './models/StructureProfile';
import type { BooksSettingsState } from './models/BookConfig';
import { createDefaultStructureSettings } from './models/StructurePresets';
import { createDefaultStoryBeatsSettings } from './models/StoryBeatsPresets';
import { BooksSettingSection } from './views/books/BooksSettingSection';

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
	plotGrid?: Record<string, PlotGridState>;
	customBeatModels?: SavedBeatModel[];
	/** Stan kreatora książki: aktywny plik i niedokończony formularz. */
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
	customBeatModels: [],
	books: { activeBookPath: null, setupDraft: null },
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
	}
}
