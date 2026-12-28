import type {
	BookFileConfig,
	BookRole,
	BookSetupDraft,
	BookSetupEffect,
	BookSetupRecovery,
	FileEntry,
	RepairPlan,
	RoleAssignment,
	ScanResult,
} from '../models/BookConfig';
import type { BeatDefinition } from '../models/StoryBeats';
import type { CreateBookOptions, CreatedBook } from './BookService';
import {
	buildFieldCreationPlan,
	detectBeatModelNameFromFiles,
	isCustomBeatPresetId,
	normalizeBeatPresetId,
	normPath,
	pathBasename,
	safeFileName,
} from './bookSetupLogic';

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

export interface BookSetupWorkflowPort {
	getRecovery(): BookSetupRecovery | null;
	saveRecovery(recovery: BookSetupRecovery | null): Promise<void>;
	clearSetup(): Promise<void>;
	getBeatPresets(): Array<{ id: string; name: string }>;
	createBook(options: CreateBookOptions, record: EffectRecorder): Promise<CreatedBook>;
	hasBookFile(path: string): boolean;
	readConfig(path: string): Promise<BookFileConfig | null>;
	configFromDraft(
		assignments: RoleAssignment[],
		templateId: string,
		systemFieldMap: Record<string, string>,
		base: BookFileConfig | null,
		extra?: { beatModelName?: string; customBeats?: BeatDefinition[] },
	): BookFileConfig;
	createBookFile(root: string, name: string, config: BookFileConfig, record: EffectRecorder): Promise<string>;
	writeConfig(path: string, config: BookFileConfig, record: EffectRecorder): Promise<void>;
	scan(assignments: RoleAssignment[]): ScanResult;
	applyFixes(plan: RepairPlan, record: EffectRecorder): Promise<number>;
	activateBookFile(path: string, fallbackName: string, record: EffectRecorder): Promise<void>;
	undoEffect(effect: BookSetupEffect): Promise<{ restored: boolean; blockedPath?: string }>;
}

export type EffectRecorder = (effect: BookSetupEffect) => Promise<void>;

export interface BookSetupCommand {
	draft: BookSetupDraft;
	filesByRole: Record<BookRole, FileEntry[]>;
}

export interface DiscardResult {
	complete: boolean;
	blockedPaths: string[];
	error: string | null;
}

export class BookSetupWorkflow {
	private running = false;

	constructor(private readonly port: BookSetupWorkflowPort) {}

	get isRunning(): boolean {
		return this.running;
	}

	async save(command: BookSetupCommand): Promise<string> {
		if (this.running) throw new Error('Book Setup is already running.');
		this.running = true;
		try {
			return await this.saveAttempt(structuredClone(command));
		} finally {
			this.running = false;
		}
	}

	async discard(): Promise<DiscardResult> {
		if (this.running) throw new Error('Book Setup is already running.');
		this.running = true;
		try {
			return await this.discardAttempt();
		} finally {
			this.running = false;
		}
	}

	async keepRemainingChangesAndClose(): Promise<void> {
		if (this.running) throw new Error('Book Setup is already running.');
		this.running = true;
		try {
			const recovery = this.port.getRecovery();
			if (recovery?.phase !== 'partial-discard' && recovery?.phase !== 'discarding') {
				throw new Error('There are no remaining discarded changes to keep.');
			}
			await this.port.clearSetup();
		} finally {
			this.running = false;
		}
	}

	private async saveAttempt({ draft, filesByRole }: BookSetupCommand): Promise<string> {
		let recovery = this.port.getRecovery();
		if (recovery?.phase === 'discarding' || recovery?.phase === 'partial-discard') {
			throw new Error('Finish or dismiss the incomplete discard before saving again.');
		}
		if (!recovery) {
			recovery = {
				schemaVersion: 1,
				attemptId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
				phase: 'saving',
				effects: [],
				blockedPaths: [],
				error: null,
			};
		} else {
			recovery.phase = 'saving';
			recovery.blockedPaths = [];
			recovery.error = null;
		}
		await this.port.saveRecovery(recovery);

		try {
			const name = draft.name.trim();
			let filePath: string;
			let assignments: RoleAssignment[];
			let finalModelName = resolveBeatModelLabel(draft, filesByRole, undefined, this.port.getBeatPresets());

			if (draft.mode === 'create') {
				const root = normPath(draft.targetFolder ? `${draft.targetFolder}/${safeFileName(name)}` : safeFileName(name));
				const templateId = effectiveTemplateId(draft, null, this.port.getBeatPresets());
				const isCustom = isCustomBeatPresetId(templateId);
				const customBeats = isCustom ? sanitizeCustomBeats(draft) : undefined;
				const project = await this.port.createBook({
					title: name,
					parentFolder: draft.targetFolder,
					includeBeats: includeSample(draft, 'beats'),
					beatPresetId: templateId,
					beatModelName: finalModelName,
					customBeats,
					includeArcs: includeSample(draft, 'arcs'),
					includeSubplots: includeSample(draft, 'subplots'),
					includeMechanics: includeSample(draft, 'mechanics'),
					includeSecrets: includeSample(draft, 'secrets'),
					includeScenes: includeSample(draft, 'scenes'),
				}, effect => this.record(recovery!, effect));
				assignments = assignmentsWithDefaults(project.rootFolder ?? root, draft.roleAssignments, true);
				const config = this.port.configFromDraft(
					assignments,
					templateId,
					draft.systemFieldMap,
					null,
					{
						beatModelName: finalModelName,
						customBeats: isCustom ? customBeats : [],
					},
				);
				filePath = await this.port.createBookFile(
					project.rootFolder ?? root,
					name,
					config,
					effect => this.record(recovery!, effect),
				);
			} else {
				const root = draft.bookRootFolder;
				if (!root) throw new Error('Select a book folder.');
				assignments = assignmentsWithDefaults(root, draft.roleAssignments, false);

				if (draft.editingBookPath) {
					if (!this.port.hasBookFile(draft.editingBookPath)) {
						throw new Error('Book file does not exist in the vault.');
					}
					const existingConfig = await this.port.readConfig(draft.editingBookPath);
					finalModelName = resolveBeatModelLabel(draft, filesByRole, existingConfig, this.port.getBeatPresets());
					const config = this.port.configFromDraft(
						assignments,
						effectiveTemplateId(draft, existingConfig, this.port.getBeatPresets()),
						draft.systemFieldMap,
						existingConfig,
						{ beatModelName: finalModelName },
					);
					await this.port.writeConfig(
						draft.editingBookPath,
						config,
						effect => this.record(recovery!, effect),
					);
					filePath = draft.editingBookPath;
				} else {
					const config = this.port.configFromDraft(
						assignments,
						effectiveTemplateId(draft, null, this.port.getBeatPresets()),
						draft.systemFieldMap,
						null,
						{ beatModelName: finalModelName },
					);
					filePath = await this.port.createBookFile(
						root,
						name,
						config,
						effect => this.record(recovery!, effect),
					);
				}
			}

			const creationPlans = buildFieldCreationPlan(
				this.port.scan(assignments),
				draft.systemFieldDecisions,
				draft.systemFieldMap,
				{ modelName: finalModelName },
			);
			let addedFiles = 0;
			for (const plan of creationPlans) {
				addedFiles += await this.port.applyFixes(plan, effect => this.record(recovery!, effect));
			}

			await this.port.activateBookFile(
				filePath,
				draft.name.trim() || pathBasename(filePath),
				effect => this.record(recovery!, effect),
			);
			await this.port.clearSetup();
			return addedFiles > 0
				? `Book "${name}" saved. Added attributes in ${addedFiles} files.`
				: `Book "${name}" saved.`;
		} catch (error) {
			recovery.phase = 'failed';
			recovery.error = error instanceof Error ? error.message : String(error);
			await this.port.saveRecovery(recovery);
			throw error;
		}
	}

	private async discardAttempt(): Promise<DiscardResult> {
		const recovery = this.port.getRecovery();
		if (!recovery || recovery.effects.length === 0) {
			await this.port.clearSetup();
			return { complete: true, blockedPaths: [], error: null };
		}

		recovery.phase = 'discarding';
		recovery.blockedPaths = [];
		recovery.error = null;
		await this.port.saveRecovery(recovery);

		for (let index = recovery.effects.length - 1; index >= 0; index--) {
			const effect = recovery.effects[index]!;
			try {
				const result = await this.port.undoEffect(effect);
				if (!result.restored) {
					recovery.phase = 'partial-discard';
					recovery.blockedPaths = [result.blockedPath ?? effectPath(effect)];
					await this.port.saveRecovery(recovery);
					return {
						complete: false,
						blockedPaths: recovery.blockedPaths,
						error: null,
					};
				}
			} catch (error) {
				recovery.phase = 'partial-discard';
				recovery.blockedPaths = [effectPath(effect)];
				recovery.error = error instanceof Error ? error.message : String(error);
				await this.port.saveRecovery(recovery);
				return {
					complete: false,
					blockedPaths: recovery.blockedPaths,
					error: recovery.error,
				};
			}

			recovery.effects.splice(index, 1);
			await this.port.saveRecovery(recovery);
		}

		await this.port.clearSetup();
		return { complete: true, blockedPaths: [], error: null };
	}

	private async record(recovery: BookSetupRecovery, effect: BookSetupEffect): Promise<void> {
		if (effect.kind === 'created-folder' && effect.status === 'created') {
			const pending = [...recovery.effects].reverse().find(item =>
				item.kind === 'created-folder' && item.status === 'pending' && item.path === effect.path,
			);
			if (!pending || pending.kind !== 'created-folder') {
				throw new Error(`Missing pending folder record for ${effect.path}.`);
			}
			pending.status = 'created';
			await this.port.saveRecovery(recovery);
			return;
		}
		if (effect.kind === 'created-file' && effect.status === 'created') {
			const pending = [...recovery.effects].reverse().find(item =>
				item.kind === 'created-file' &&
				item.status === 'pending' &&
				item.path === effect.path &&
				item.contentHash === effect.contentHash,
			);
			if (!pending || pending.kind !== 'created-file') {
				throw new Error(`Missing pending file record for ${effect.path}.`);
			}
			pending.status = 'created';
			await this.port.saveRecovery(recovery);
			return;
		}
		recovery.effects.push(effect);
		await this.port.saveRecovery(recovery);
	}

}

function effectPath(effect: BookSetupEffect): string {
	if (effect.kind === 'setting') return effect.key;
	if (effect.kind === 'active-book-override') return 'active book';
	return effect.path;
}

export function effectiveTemplateId(
	draft: BookSetupDraft,
	base: BookFileConfig | null | undefined,
	presets: Array<{ id: string; name: string }>,
): string {
	const selected = normalizeBeatPresetId(draft.selectedTemplateId);
	const known = presets.some(item => item.id === selected);
	return known ? selected : (base?.beats_system ?? selected);
}

export function resolveBeatModelLabel(
	draft: BookSetupDraft,
	filesByRole: Record<BookRole, FileEntry[]>,
	base: BookFileConfig | null | undefined,
	presets: Array<{ id: string; name: string }>,
): string | undefined {
	const templateId = normalizeBeatPresetId(draft.selectedTemplateId);
	const preset = presets.find(item => item.id === templateId);
	if (!isCustomBeatPresetId(templateId)) return preset?.name;
	if (draft.mode === 'create') return draft.customBeatModelName?.trim() || 'Custom';
	return detectBeatModelNameFromFiles(filesByRole.beats ?? []) ?? base?.beatModelName ?? 'Custom';
}

export function sanitizeCustomBeats(draft: BookSetupDraft): BeatDefinition[] {
	return (draft.customBeats ?? []).map((beat, index) => ({
		...beat,
		name: beat.name.trim() || `Beat ${index + 1}`,
	}));
}

export function includeSample(draft: BookSetupDraft, role: BookRole): boolean {
	return draft.includeSamples?.[role] !== false;
}

export function assignmentsWithDefaults(
	root: string,
	assignments: RoleAssignment[],
	fillMissing: boolean,
): RoleAssignment[] {
	return assignments.map(assignment => ({
		...assignment,
		folderPath: assignment.folderPath
			? normPath(assignment.folderPath)
			: fillMissing ? normPath(`${root}/${DEFAULT_ROLE_FOLDER[assignment.role]}`) : null,
	}));
}
