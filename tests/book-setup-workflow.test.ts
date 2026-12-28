import test from 'node:test';
import assert from 'node:assert/strict';

import {
	BOOK_ROLES,
	createEmptyBookConfig,
	createEmptyDraft,
	type BookFileConfig,
	type BookRole,
	type BookSetupEffect,
	type BookSetupRecovery,
	type FileEntry,
	type RoleAssignment,
	type ScanResult,
} from '../src/models/BookConfig.ts';
import type { BeatDefinition } from '../src/models/StoryBeats.ts';
import type { CreateBookOptions, CreatedBook } from '../src/services/BookService.ts';
import {
	BookSetupWorkflow,
	type BookSetupWorkflowPort,
	type EffectRecorder,
} from '../src/services/BookSetupWorkflow.ts';
import {
	hashMarkdownContent,
	removeEmptyFrontmatterBlock,
} from '../src/services/bookSetupRecoveryLogic.ts';

class FakeBookSetupPort implements BookSetupWorkflowPort {
	recovery: BookSetupRecovery | null = null;
	failFirstCreate = true;
	createdFolderRecorded = false;
	createdBookFiles = 0;
	writtenConfigPath: string | null = null;
	undoResults: boolean[] = [];
	undoCalls: BookSetupEffect[] = [];

	getRecovery(): BookSetupRecovery | null {
		return this.recovery;
	}

	async saveRecovery(recovery: BookSetupRecovery | null): Promise<void> {
		this.recovery = recovery;
	}

	async clearSetup(): Promise<void> {
		this.recovery = null;
	}

	getBeatPresets(): Array<{ id: string; name: string }> {
		return [{ id: 'save_the_cat', name: 'Save the Cat' }];
	}

	async createBook(_options: CreateBookOptions, record: EffectRecorder): Promise<CreatedBook> {
		if (!this.createdFolderRecorded) {
			await record({ kind: 'created-folder', path: 'Story', status: 'pending' });
			this.createdFolderRecorded = true;
			await record({ kind: 'created-folder', path: 'Story', status: 'created' });
		}
		if (this.failFirstCreate) {
			this.failFirstCreate = false;
			throw new Error('injected save failure');
		}
		return { rootFolder: 'Story', title: 'Story' };
	}

	hasBookFile(): boolean {
		return true;
	}

	async readConfig(): Promise<BookFileConfig | null> {
		return null;
	}

	configFromDraft(
		_assignments: RoleAssignment[],
		_templateId: string,
		_systemFieldMap: Record<string, string>,
		_base: BookFileConfig | null,
		_extra?: { beatModelName?: string; customBeats?: BeatDefinition[] },
	): BookFileConfig {
		return createEmptyBookConfig();
	}

	async createBookFile(
		_root: string,
		_name: string,
		_config: BookFileConfig,
		record: EffectRecorder,
	): Promise<string> {
		this.createdBookFiles++;
		await record({
			kind: 'created-file',
			path: 'Story/Story.md',
			contentHash: 'expected',
			status: 'pending',
		});
		await record({
			kind: 'created-file',
			path: 'Story/Story.md',
			contentHash: 'expected',
			status: 'created',
		});
		return 'Story/Story.md';
	}

	async writeConfig(path: string): Promise<void> {
		this.writtenConfigPath = path;
	}

	scan(): ScanResult {
		return {
			byRole: Object.fromEntries(BOOK_ROLES.map(role => [role, []])) as Record<BookRole, []>,
			entries: [],
		};
	}

	async applyFixes(): Promise<number> {
		return 0;
	}

	async activateBookFile(): Promise<void> {}

	async undoEffect(effect: BookSetupEffect): Promise<{ restored: boolean; blockedPath?: string }> {
		this.undoCalls.push(effect);
		const restored = this.undoResults.length > 0 ? this.undoResults.shift()! : true;
		return restored ? { restored } : { restored, blockedPath: effect.kind === 'setting' ? effect.key : 'Story/Story.md' };
	}
}

function command() {
	const draft = createEmptyDraft({ name: 'Story', mode: 'create' });
	const filesByRole = Object.fromEntries(BOOK_ROLES.map(role => [role, []])) as Record<BookRole, FileEntry[]>;
	return { draft, filesByRole };
}

test('save retries a failed attempt and clears recovery only after success', async () => {
	const port = new FakeBookSetupPort();
	const workflow = new BookSetupWorkflow(port);

	await assert.rejects(() => workflow.save(command()), /injected save failure/);
	assert.equal(port.recovery?.phase, 'failed');
	assert.equal(port.recovery?.effects.length, 1);
	const attemptId = port.recovery?.attemptId;

	const result = await workflow.save(command());
	assert.equal(result, 'Book "Story" saved.');
	assert.equal(port.recovery, null);
	assert.ok(attemptId);
});

test('save imports an existing folder by creating its book configuration', async () => {
	const port = new FakeBookSetupPort();
	port.failFirstCreate = false;
	const workflow = new BookSetupWorkflow(port);
	const draft = createEmptyDraft({ mode: 'existing', bookRootFolder: 'Story', name: 'Story' });
	const filesByRole = Object.fromEntries(BOOK_ROLES.map(role => [role, []])) as Record<BookRole, FileEntry[]>;

	await workflow.save({ draft, filesByRole });

	assert.equal(port.createdBookFiles, 1);
	assert.equal(port.writtenConfigPath, null);
	assert.equal(port.recovery, null);
});

test('save edits an existing book file without creating another one', async () => {
	const port = new FakeBookSetupPort();
	port.failFirstCreate = false;
	const workflow = new BookSetupWorkflow(port);
	const draft = createEmptyDraft({
		mode: 'existing',
		bookRootFolder: 'Story',
		editingBookPath: 'Story/Story.md',
		name: 'Story',
	});
	const filesByRole = Object.fromEntries(BOOK_ROLES.map(role => [role, []])) as Record<BookRole, FileEntry[]>;

	await workflow.save({ draft, filesByRole });

	assert.equal(port.createdBookFiles, 0);
	assert.equal(port.writtenConfigPath, 'Story/Story.md');
	assert.equal(port.recovery, null);
});

test('discard stops at a conflict and leaves the remaining effects recoverable', async () => {
	const port = new FakeBookSetupPort();
	port.recovery = {
		schemaVersion: 1,
		attemptId: 'attempt-1',
		phase: 'failed',
		effects: [
			{ kind: 'created-folder', path: 'Story', status: 'created' },
			{ kind: 'created-file', path: 'Story/Story.md', contentHash: 'expected', status: 'created' },
		],
		blockedPaths: [],
		error: null,
	};
	port.undoResults = [false];
	const workflow = new BookSetupWorkflow(port);

	const result = await workflow.discard();
	assert.deepEqual(result, {
		complete: false,
		blockedPaths: ['Story/Story.md'],
		error: null,
	});
	assert.equal(port.recovery?.phase, 'partial-discard');
	assert.equal(port.recovery?.effects.length, 2);
	assert.deepEqual(port.undoCalls.map(effect => effect.kind), ['created-file']);

	await workflow.keepRemainingChangesAndClose();
	assert.equal(port.recovery, null);
});

test('discard removes effects in reverse order before clearing recovery', async () => {
	const port = new FakeBookSetupPort();
	port.recovery = {
		schemaVersion: 1,
		attemptId: 'attempt-2',
		phase: 'failed',
		effects: [
			{ kind: 'created-folder', path: 'Story', status: 'created' },
			{ kind: 'created-file', path: 'Story/Story.md', contentHash: 'expected', status: 'created' },
		],
		blockedPaths: [],
		error: null,
	};
	const workflow = new BookSetupWorkflow(port);

	const result = await workflow.discard();
	assert.equal(result.complete, true);
	assert.deepEqual(port.undoCalls.map(effect => effect.kind), ['created-file', 'created-folder']);
	assert.equal(port.recovery, null);
});

test('created-file guard tolerates frontmatter formatting but detects content changes', () => {
	const original = '---\nClass: Book\ntitle: Story\n---\n\nStory notes.\n';
	const reformatted = '---\ntitle: "Story"\nClass: Book\n---\n\nStory notes.\n';
	const edited = '---\nClass: Book\ntitle: Story\n---\n\nUpdated story notes.\n';

	assert.equal(hashMarkdownContent(original), hashMarkdownContent(reformatted));
	assert.notEqual(hashMarkdownContent(original), hashMarkdownContent(edited));
});

test('discard removes only an empty frontmatter block created by the attempt', () => {
	assert.equal(removeEmptyFrontmatterBlock('---\n\n---\n\nStory notes.\n'), 'Story notes.\n');
	assert.equal(removeEmptyFrontmatterBlock('---\n# User note\n---\n\nStory notes.\n'), '---\n# User note\n---\n\nStory notes.\n');
	assert.equal(removeEmptyFrontmatterBlock('---\nname: User data\n---\n\nStory notes.\n'), '---\nname: User data\n---\n\nStory notes.\n');
});
