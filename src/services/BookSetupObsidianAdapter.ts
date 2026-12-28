import { App, TFile } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import { createEmptyBookConfig } from '../models/BookConfig';
import type {
	BookFileConfig,
	BookSetupEffect,
	BookSetupFieldState,
	BookSetupRecovery,
	RepairPlan,
	RoleAssignment,
} from '../models/BookConfig';
import type { BeatDefinition } from '../models/StoryBeats';
import {
	BOOK_CONFIG_KEYS,
	generateBookFileContent,
	normPath,
	parseFrontmatterBlock,
	safeFileName,
} from './bookSetupLogic';
import type { CreateBookOptions, CreatedBook } from './BookService';
import { ensureBookFolder, type BookSetupMutationRecorder } from './bookCreation';
import { mergeBookFileConfig } from './bookConfigMerge';
import {
	createFrontmatterEffect,
	hashMarkdownContent,
} from './bookSetupRecoveryLogic';
import type { BookSetupWorkflowPort, EffectRecorder } from './BookSetupWorkflow';
import type { BeforeRepairFileChange } from './bookSetupFrontmatter';
import { BookSetupEffectRollback } from './BookSetupEffectRollback';

export class BookSetupObsidianAdapter implements BookSetupWorkflowPort {
	private readonly rollback: BookSetupEffectRollback;

	constructor(
		private readonly app: App,
		private readonly plugin: FeatherFlamePlugin,
	) {
		this.rollback = new BookSetupEffectRollback(app, plugin);
	}

	getRecovery(): BookSetupRecovery | null {
		const recovery: unknown = this.plugin.settings.books?.setupRecovery ?? null;
		if (recovery === null) return null;
		if (!isBookSetupRecovery(recovery)) {
			throw new Error('Saved Book Setup recovery data is invalid.');
		}
		return recovery;
	}

	async saveRecovery(recovery: BookSetupRecovery | null): Promise<void> {
		const books = this.plugin.settings.books;
		if (!books) throw new Error('Book settings are not available.');
		books.setupRecovery = recovery;
		await this.plugin.saveSettings();
	}

	async clearSetup(): Promise<void> {
		const books = this.plugin.settings.books;
		if (!books) throw new Error('Book settings are not available.');
		books.setupDraft = null;
		books.setupRecovery = null;
		await this.plugin.saveSettings();
	}

	getBeatPresets(): Array<{ id: string; name: string }> {
		return this.plugin.bookService.getAvailableBeatPresets();
	}

	async createBook(options: CreateBookOptions, record: EffectRecorder): Promise<CreatedBook> {
		const recorder: BookSetupMutationRecorder = {
			beforeFolder: path => record({ kind: 'created-folder', path, status: 'pending' }),
			afterFolder: path => record({ kind: 'created-folder', path, status: 'created' }),
			beforeFile: (path, content) => record({
				kind: 'created-file',
				path,
				contentHash: hashMarkdownContent(content),
				status: 'pending',
			}),
			afterFile: (path, content) => record({
				kind: 'created-file',
				path,
				contentHash: hashMarkdownContent(content),
				status: 'created',
			}),
		};
		return this.plugin.bookService.createBook(options, recorder);
	}

	hasBookFile(path: string): boolean {
		return this.plugin.bookConfigService.getBookFile(path) !== null;
	}

	async readConfig(path: string): Promise<BookFileConfig | null> {
		const file = this.plugin.bookConfigService.getBookFile(path);
		return file ? this.plugin.bookConfigService.readConfig(file) : null;
	}

	configFromDraft(
		assignments: RoleAssignment[],
		templateId: string,
		systemFieldMap: Record<string, string>,
		base: BookFileConfig | null,
		extra?: { beatModelName?: string; customBeats?: BeatDefinition[] },
	): BookFileConfig {
		return this.plugin.bookConfigService.configFromDraft(assignments, templateId, systemFieldMap, base, extra);
	}

	async createBookFile(
		root: string,
		name: string,
		config: BookFileConfig,
		record: EffectRecorder,
	): Promise<string> {
		await ensureBookFolder(this.app, root, {
			beforeFolder: path => record({ kind: 'created-folder', path, status: 'pending' }),
			afterFolder: path => record({ kind: 'created-folder', path, status: 'created' }),
			beforeFile: async () => undefined,
			afterFile: async () => undefined,
		});

		const path = `${normPath(root)}/${safeFileName(name)}.md`;
		const existing = this.app.vault.getAbstractFileByPath(path);
		let expectedContent: string | null;
		if (existing instanceof TFile) {
			expectedContent = await this.app.vault.read(existing);
			const previous = await this.plugin.bookConfigService.readConfig(existing);
			const merged = mergeBookFileConfig(previous ?? createEmptyBookConfig(), config);
			await this.recordConfigEffect(existing, merged, expectedContent, record);
		} else if (!existing) {
			expectedContent = null;
			const content = generateBookFileContent(config, name);
			await record({
				kind: 'created-file',
				path,
				contentHash: hashMarkdownContent(content),
				status: 'pending',
			});
		} else {
			throw new Error('A folder already exists at the book file path.');
		}

		const file = await this.plugin.bookConfigService.createBookFile(root, name, config, expectedContent);
		if (expectedContent === null) {
			const content = generateBookFileContent(config, name);
			await record({
				kind: 'created-file',
				path: file.path,
				contentHash: hashMarkdownContent(content),
				status: 'created',
			});
		}
		return file.path;
	}

	async writeConfig(path: string, config: BookFileConfig, record: EffectRecorder): Promise<void> {
		const file = this.plugin.bookConfigService.getBookFile(path);
		if (!file) throw new Error('Book file does not exist in the vault.');
		const expectedContent = await this.app.vault.read(file);
		await this.recordConfigEffect(file, config, expectedContent, record);
		await this.plugin.bookConfigService.writeConfig(file, config, expectedContent);
	}

	scan(assignments: RoleAssignment[]) {
		return this.plugin.bookConfigService.scan(assignments);
	}

	async applyFixes(plan: RepairPlan, record: EffectRecorder): Promise<number> {
		const beforeChange: BeforeRepairFileChange = async (path, before, after, keys, frontmatterCreated) => {
			const effect = createFrontmatterEffect(path, before, after, keys, frontmatterCreated);
			if (effect) await record(effect);
		};
		return this.plugin.bookConfigService.applyFixes(
			plan,
			plan.files.map(file => file.path),
			beforeChange,
		);
	}

	async activateBookFile(path: string, fallbackName: string, record: EffectRecorder): Promise<void> {
		const target = this.plugin.bookConfigService.getBookFile(path);
		if (!target) throw new Error('Book file does not exist in the vault.');
		const previousOverride = this.plugin.bookConfigService.getActiveBookPathOverride();
		if (previousOverride !== target.path) {
			await record({
				kind: 'active-book-override',
				before: previousOverride,
				after: target.path,
			});
		}
		const priorActivePath = this.plugin.settings.books?.activeBookPath ?? null;
		if (priorActivePath !== null) {
			await record({
				kind: 'setting',
				key: 'books.activeBookPath',
				before: priorActivePath,
				after: null,
			});
		}

		const books = this.plugin.bookConfigService.getBookFiles();
		if (!books.some(file => file.path === target.path)) books.push(target);
		for (const file of books) {
			const config = file.path === target.path
				? await this.plugin.bookConfigService.readConfig(file)
				: this.plugin.bookConfigService.getConfigFromCache(file);
			const before = await this.readFrontmatter(file);
			const after = { ...before };
			const keys: string[] = [];
			if (file.path === target.path) {
				if (!config?.title) {
					after.title = fallbackName;
					keys.push('title');
				}
				if (config?.active !== true) {
					after.active = true;
					keys.push('active');
				}
			} else if (config?.active === true) {
				after.active = false;
				keys.push('active');
			}
			const effect = createFrontmatterEffect(file.path, before, after, keys);
			if (effect) await record(effect);
		}

		await this.plugin.bookConfigService.activateBookFile(path, fallbackName);
	}

	async undoEffect(effect: BookSetupEffect): Promise<{ restored: boolean; blockedPath?: string }> {
		return this.rollback.undo(effect);
	}

	private async recordConfigEffect(
		file: TFile,
		config: BookFileConfig,
		content: string,
		record: EffectRecorder,
	): Promise<void> {
		const parsed = parseFrontmatterBlock(content);
		if (!parsed) throw new Error('The existing book file has no valid frontmatter and cannot be safely updated.');
		const before = parsed.frontmatter;
		const after = { ...before };
		for (const key of Object.keys(before)) {
			if (isBookConfigKey(key)) delete after[key];
		}
		Object.assign(after, this.plugin.bookConfigService.toFrontmatter(config));
		const keys = new Set([...Object.keys(before), ...Object.keys(after)].filter(isBookConfigKey));
		const effect = createFrontmatterEffect(file.path, before, after, keys);
		if (effect) await record(effect);
	}

	private frontmatter(file: TFile): Record<string, unknown> {
		return { ...(this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) };
	}

	private async readFrontmatter(file: TFile): Promise<Record<string, unknown>> {
		const content = await this.app.vault.read(file);
		return parseFrontmatterBlock(content)?.frontmatter ?? this.frontmatter(file);
	}
}

function isBookConfigKey(key: string): boolean {
	return BOOK_CONFIG_KEYS.has(key) ||
		key.startsWith('field_map_') ||
		key.startsWith('custom_area_folders_') ||
		key.startsWith('custom_area_names_') ||
		key.startsWith('custom_area_colors_');
}

function isBookSetupRecovery(value: unknown): value is BookSetupRecovery {
	if (!value || typeof value !== 'object') return false;
	const recovery = value as Record<string, unknown>;
	return recovery.schemaVersion === 1 &&
		typeof recovery.attemptId === 'string' &&
		['saving', 'failed', 'discarding', 'partial-discard'].includes(String(recovery.phase)) &&
		Array.isArray(recovery.effects) &&
		recovery.effects.every(isBookSetupEffect) &&
		Array.isArray(recovery.blockedPaths) &&
		recovery.blockedPaths.every(path => typeof path === 'string') &&
		(recovery.error === null || typeof recovery.error === 'string');
}

function isBookSetupEffect(value: unknown): value is BookSetupEffect {
	if (!value || typeof value !== 'object') return false;
	const effect = value as Record<string, unknown>;
	if (effect.kind === 'created-folder') {
		return typeof effect.path === 'string' && isCreationStatus(effect.status);
	}
	if (effect.kind === 'created-file') {
		return typeof effect.path === 'string' &&
			typeof effect.contentHash === 'string' &&
			isCreationStatus(effect.status);
	}
	if (effect.kind === 'frontmatter') {
		return typeof effect.path === 'string' &&
			(effect.frontmatterCreated === undefined || typeof effect.frontmatterCreated === 'boolean') &&
			isFieldStateMap(effect.before) &&
			isFieldStateMap(effect.after);
	}

	if (effect.kind === 'setting') {
		return effect.key === 'books.activeBookPath' &&
			isNullableString(effect.before) &&
			isNullableString(effect.after);
	}
	return effect.kind === 'active-book-override' &&
		isNullableString(effect.before) &&
		isNullableString(effect.after);
}

function isCreationStatus(value: unknown): value is 'pending' | 'created' {
	return value === 'pending' || value === 'created';
}

function isNullableString(value: unknown): value is string | null {
	return value === null || typeof value === 'string';
}

function isFieldStateMap(value: unknown): value is Record<string, BookSetupFieldState> {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
	return Object.values(value).every(state =>
		!!state &&
		typeof state === 'object' &&
		typeof (state as Record<string, unknown>).exists === 'boolean',
	);
}
