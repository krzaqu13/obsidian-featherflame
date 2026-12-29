import { App, TFolder, normalizePath } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import type { BeatDefinition } from '../models/StoryBeats';
import { ALL_LIBRARY_ITEMS } from '../models/StoryBeatsPresets';
import type { CreateBookOptions, CreatedBook } from './BookService';
import { createBeatId } from './beatId';

export interface BookSetupMutationRecorder {
	beforeFolder(path: string): Promise<void>;
	afterFolder(path: string): Promise<void>;
	beforeFile(path: string, content: string): Promise<void>;
	afterFile(path: string, content: string): Promise<void>;
}

export interface BookCreationSamples {
	arcs: string;
	subplots: string;
	mechanics: string;
	secrets: string;
	scenes: string;
}

export async function ensureBookFolder(
	app: App,
	folderPath: string,
	recorder?: BookSetupMutationRecorder,
): Promise<TFolder> {
	const cleanPath = folderPath.replace(/\\/g, '/').trim();
	const normalized = normalizePath(cleanPath);
	if (!normalized || normalized === '.') {
		return app.vault.getRoot();
	}

	const existing = app.vault.getAbstractFileByPath(normalized);
	if (existing instanceof TFolder) {
		return existing;
	}

	const parts = normalized.split('/');
	let currentPath = '';

	for (const part of parts) {
		currentPath = currentPath ? `${currentPath}/${part}` : part;
		const currentFolder = app.vault.getAbstractFileByPath(currentPath);
		if (!currentFolder) {
			await recorder?.beforeFolder(currentPath);
			try {
				await app.vault.createFolder(currentPath);
			} catch (error) {
				if (!(app.vault.getAbstractFileByPath(currentPath) instanceof TFolder)) throw error;
				continue;
			}
			await recorder?.afterFolder(currentPath);
		}
	}

	return app.vault.getAbstractFileByPath(normalized) as TFolder;
}

export async function createBookStructure(
	app: App,
	plugin: FeatherFlamePlugin,
	options: CreateBookOptions,
	samples: BookCreationSamples,
	recorder?: BookSetupMutationRecorder,
): Promise<CreatedBook> {
	const rawTitle = options.title.trim();
	const safeTitle = rawTitle.replace(/[\\/:*?"<>|]/g, '-').trim();
	if (!safeTitle) {
		throw new Error('The book name is not valid.');
	}

	const baseDir = options.parentFolder ? normalizePath(options.parentFolder.replace(/\\/g, '/').trim()) : '';
	const bookRootPath = baseDir ? `${baseDir}/${safeTitle}` : safeTitle;
	const ensureFolder = (path: string) => ensureBookFolder(app, path, recorder);
	const createFileIfMissing = async (path: string, content: string): Promise<void> => {
		const normalized = normalizePath(path);
		if (!app.vault.getAbstractFileByPath(normalized)) {
			await recorder?.beforeFile(normalized, content);
			await app.vault.create(normalized, content);
			await recorder?.afterFile(normalized, content);
		}
	};

	await ensureFolder(bookRootPath);
	const subFolders = ['Arcs', 'Beats', 'Scenes', 'Subplots', 'Mechanics', 'Secrets', 'Characters', 'Decisions'];
	for (const sub of subFolders) {
		await ensureFolder(`${bookRootPath}/${sub}`);
	}

	if (options.includeArcs) {
		await createFileIfMissing(
			`${bookRootPath}/Arcs/Arc - Protagonist.md`,
			samples.arcs,
		);
	}

	if (options.includeSubplots) {
		await createFileIfMissing(
			`${bookRootPath}/Subplots/Subplot - Main.md`,
			samples.subplots,
		);
	}

	if (options.includeMechanics) {
		await createFileIfMissing(
			`${bookRootPath}/Mechanics/Mechanic - Pacing.md`,
			samples.mechanics,
		);
	}

	if (options.includeSecrets) {
		await createFileIfMissing(
			`${bookRootPath}/Secrets/S1 - Secret.md`,
			samples.secrets,
		);
	}

	if (options.includeScenes) {
		await createFileIfMissing(
			`${bookRootPath}/Scenes/Scene 01 - Opening.md`,
			samples.scenes,
		);
	}

	if (options.includeBeats && options.beatPresetId) {
		await createBeatFiles(
			app,
			plugin,
			bookRootPath,
			options.beatPresetId,
			options.customBeats,
			options.beatModelName,
			recorder,
		);
	}

	return { rootFolder: bookRootPath, title: rawTitle };
}

export async function createBeatFiles(
	app: App,
	plugin: FeatherFlamePlugin,
	bookRootPath: string,
	presetId: string,
	customBeats?: BeatDefinition[],
	beatModelName?: string,
	recorder?: BookSetupMutationRecorder,
): Promise<{ created: number; skipped: number }> {
	const cleanPath = bookRootPath.replace(/\\/g, '/').trim();
	const beatsFolder = `${normalizePath(cleanPath)}/Beats`;
	await ensureBookFolder(app, beatsFolder, recorder);

	let beatsToCreate: BeatDefinition[] = [];
	let modelName = beatModelName;

	if (presetId === 'custom' || presetId === 'blank') {
		beatsToCreate = customBeats && customBeats.length > 0 ? customBeats : [];
		modelName = modelName || 'Custom';
	} else if (presetId.startsWith('custom_model_')) {
		const saved = (plugin.settings.customBeatModels || []).find(item => item.id === presetId);
		if (saved) {
			beatsToCreate = saved.beats;
			modelName = modelName || saved.name;
		}
	} else {
		const preset = ALL_LIBRARY_ITEMS.find(item => item.id === presetId);
		if (preset?.beats) {
			beatsToCreate = preset.beats;
			modelName = modelName || preset.name;
		}
	}

	let created = 0;
	let skipped = 0;
	for (let i = 0; i < beatsToCreate.length; i++) {
		const beat = beatsToCreate[i]!;
		const beatName = beat.name.trim() || `Beat ${i + 1}`;
		const orderNum = String(i + 1).padStart(2, '0');
		const safeBeatName = beatName.replace(/[\\/:*?"<>|]/g, '-').trim();
		const filePath = `${beatsFolder}/${orderNum} - ${safeBeatName}.md`;
		if (app.vault.getAbstractFileByPath(filePath)) {
			skipped++;
			continue;
		}

		const beatId = beat.id?.trim() || createBeatId();
		const content = [
			'---',
			'Class: Beat',
			`id: ${JSON.stringify(beatId)}`,
			`Beat Model: "${(modelName || 'Story Beat').replace(/"/g, '\\"')}"`,
			`Act: ${beat.act}`,
			`Order: ${i + 1}`,
			`title: ${beatName}`,
			`Purpose: "${(beat.purpose || '').replace(/"/g, '\\"')}"`,
			'---',
			'',
		].join('\n');
		await recorder?.beforeFile(filePath, content);
		await app.vault.create(filePath, content);
		await recorder?.afterFile(filePath, content);
		created++;
	}

	return { created, skipped };
}
