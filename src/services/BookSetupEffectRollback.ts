import { App, TFile, TFolder } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import type {
	BookSetupEffect,
	BookSetupFieldState,
} from '../models/BookConfig';
import {
	equalFieldState,
	fieldState,
	hashMarkdownContent,
	removeEmptyFrontmatterBlock,
} from './bookSetupRecoveryLogic';

export class BookSetupEffectRollback {
	constructor(
		private readonly app: App,
		private readonly plugin: FeatherFlamePlugin,
	) {}

	async undo(effect: BookSetupEffect): Promise<{ restored: boolean; blockedPath?: string }> {
		switch (effect.kind) {
			case 'created-folder': {
				const folder = this.app.vault.getAbstractFileByPath(effect.path);
				if (!folder) return { restored: true };
				if (effect.status !== 'created' || !(folder instanceof TFolder) || folder.children.length > 0) {
					return { restored: false, blockedPath: effect.path };
				}
				await this.app.vault.delete(folder, false);
				return { restored: true };
			}
			case 'created-file': {
				const file = this.app.vault.getAbstractFileByPath(effect.path);
				if (!file) return { restored: true };
				if (effect.status !== 'created' || !(file instanceof TFile)) {
					return { restored: false, blockedPath: effect.path };
				}
				if (hashMarkdownContent(await this.app.vault.read(file)) !== effect.contentHash) {
					return { restored: false, blockedPath: effect.path };
				}
				await this.app.vault.delete(file, false);
				return { restored: true };
			}
			case 'frontmatter':
				return this.undoFrontmatter(effect);
			case 'setting':
				return this.undoSetting(effect);
			case 'active-book-override': {
				const current = this.plugin.bookConfigService.getActiveBookPathOverride();
				if (current !== effect.before && current !== null) {
					if (current !== effect.after) return { restored: false, blockedPath: 'active book' };
					this.plugin.bookConfigService.setActiveBookPathOverride(effect.before);
				}
				const activePath = this.plugin.bookConfigService.getActiveBookFile()?.path ?? null;
				this.app.workspace.trigger('feather-flame:project-changed' as any, activePath);
				return { restored: true };
			}
		}
	}

	private async undoFrontmatter(
		effect: Extract<BookSetupEffect, { kind: 'frontmatter' }>,
	): Promise<{ restored: boolean; blockedPath?: string }> {
		const file = this.app.vault.getAbstractFileByPath(effect.path);
		if (!file) return { restored: true };
		if (!(file instanceof TFile)) return { restored: false, blockedPath: effect.path };

		let blocked = false;
		await this.app.fileManager.processFrontMatter(file, fm => {
			for (const [key, before] of Object.entries(effect.before)) {
				const current = fieldState(fm, key);
				if (equalFieldState(current, before)) continue;
				const after = effect.after[key]!;
				if (!equalFieldState(current, after)) {
					blocked = true;
					continue;
				}
				applyFieldState(fm, key, before);
			}
		});
		if (!blocked && effect.frontmatterCreated) {
			await this.app.vault.process(file, removeEmptyFrontmatterBlock);
		}
		return blocked ? { restored: false, blockedPath: effect.path } : { restored: true };
	}

	private async undoSetting(
		effect: Extract<BookSetupEffect, { kind: 'setting' }>,
	): Promise<{ restored: boolean; blockedPath?: string }> {
		const books = this.plugin.settings.books;
		if (!books) return { restored: false, blockedPath: effect.key };
		const current = books.activeBookPath ?? null;
		if (current === effect.before) return { restored: true };
		if (current !== effect.after) return { restored: false, blockedPath: effect.key };
		books.activeBookPath = effect.before;
		await this.plugin.saveSettings();
		return { restored: true };
	}
}

function applyFieldState(
	frontmatter: Record<string, unknown>,
	key: string,
	state: BookSetupFieldState,
): void {
	if (state.exists) frontmatter[key] = state.value;
	else delete frontmatter[key];
}
