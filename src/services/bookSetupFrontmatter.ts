import { App, TFile } from 'obsidian';
import type { RepairPlan } from '../models/BookConfig';
import { normPath, parseFrontmatterBlock } from './bookSetupLogic';
import { equalFieldState, fieldState } from './bookSetupRecoveryLogic';

export type BeforeRepairFileChange = (
	path: string,
	before: Record<string, unknown>,
	after: Record<string, unknown>,
	keys: string[],
	frontmatterCreated: boolean,
) => Promise<void>;

export async function applyRepairFixes(
	app: App,
	plan: RepairPlan,
	selectedPaths: string[],
	beforeChange?: BeforeRepairFileChange,
): Promise<number> {
	const selected = new Set(selectedPaths.map(normPath));
	const targets = plan.files.filter(file => selected.has(normPath(file.path)));
	let modified = 0;

	for (const target of targets) {
		const file = app.vault.getAbstractFileByPath(normPath(target.path));
		if (!(file instanceof TFile)) continue;

		const content = await app.vault.read(file);
		const parsed = parseFrontmatterBlock(content);
		if (!parsed && content.replace(/^\uFEFF/, '').split(/\r?\n/)[0]?.trim() === '---') {
			throw new Error(`The file has invalid frontmatter and cannot be safely updated: ${file.path}.`);
		}
		const before = parsed?.frontmatter ??
			{ ...(app.metadataCache.getFileCache(file)?.frontmatter ?? {}) };
		const after = { ...before };
		const keys = new Set<string>();
		for (const fix of target.fixes) {
			if (fix.kind === 'add-class' || fix.kind === 'add-field') {
				keys.add(fix.key);
				after[fix.key] = fix.value;
			} else if (fix.kind === 'rename-field' && fix.from && fix.to) {
				const original = Object.keys(after).find(key => key.toLowerCase() === fix.from!.toLowerCase());
				if (original) {
					keys.add(original);
					keys.add(fix.to);
					after[fix.to] = after[original];
					delete after[original];
				}
			}
		}
		await beforeChange?.(file.path, before, after, [...keys], !parsed);
		let changedDuringSave = false;
		await app.fileManager.processFrontMatter(file, fm => {
			if (beforeChange && [...keys].some(key =>
				!equalFieldState(fieldState(fm, key), fieldState(before, key)),
			)) {
				changedDuringSave = true;
				return;
			}
			for (const fix of target.fixes) {
				if (fix.kind === 'add-class' || fix.kind === 'add-field') {
					fm[fix.key] = fix.value;
				} else if (fix.kind === 'rename-field' && fix.from && fix.to) {
					const original = Object.keys(fm).find(key => key.toLowerCase() === fix.from!.toLowerCase());
					if (original) {
						fm[fix.to] = fm[original];
						delete fm[original];
					}
				}
			}
		});
		if (changedDuringSave) {
			throw new Error(`The file changed during Book Setup: ${file.path}. No fix was applied.`);
		}
		modified++;
	}

	return modified;
}
