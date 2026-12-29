/** Zapis dziennika decyzji w plikach `Class: Decision` aktywnej książki. */
import { App, TFile } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import { type Decision, type DecisionForm } from '../models/Decision';
import { normalizeDecisionKey, type AsymmetryWarning } from './decisionImpact';
import { findDecisionById } from './openQuestionsLogic';

export class DecisionWriter {
	constructor(
		private readonly app: App,
		private readonly plugin: FeatherFlamePlugin,
	) {}

	private folder(): string {
		const project = this.plugin.projectManager.getActiveProject();
		if (!project) throw new Error('No active book.');
		const file = this.plugin.bookConfigService.getBookFile(project.filePath);
		const config = file ? this.plugin.bookConfigService.getConfigFromCache(file) : null;
		return config?.folders?.decisions || `${(project.rootFolder ?? '').replace(/\/$/, '')}/Decisions`;
	}

	private toFrontmatter(form: DecisionForm): Record<string, unknown> {
		const fm: Record<string, unknown> = {
			Class: 'Decision',
			id: form.id,
			question: form.question,
			status: form.status,
		};
		if (form.options) fm['options'] = form.options;
		if (form.dependsOn.length > 0) fm['depends_on'] = form.dependsOn;
		if (form.unlocks.length > 0) fm['unlocks'] = form.unlocks;
		if (form.unlocksNote?.trim()) fm['unlocks_note'] = form.unlocksNote.trim();
		if (form.relatedBeats?.length) fm['related_beats'] = form.relatedBeats;
		if (form.resolution) fm['resolution'] = form.resolution;
		if (form.date) fm['date'] = form.date;
		if (form.supersedes.length === 1) fm['supersedes'] = form.supersedes[0];
		else if (form.supersedes.length > 1) fm['supersedes'] = form.supersedes;
		return fm;
	}

	private quote(value: string): string {
		if (/^[\w\-. ]+$/.test(value)) return value;
		return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
	}

	async create(form: DecisionForm): Promise<string> {
		const folder = this.folder();
		await this.plugin.bookService.ensureFolder(folder);
		const baseName = (form.id || 'decision').replace(/[\\/:*?"<>|]/g, '-').trim() || 'decision';
		let filePath = `${folder}/${baseName}.md`;
		let suffix = 2;
		while (this.app.vault.getAbstractFileByPath(filePath)) {
			filePath = `${folder}/${baseName} ${suffix++}.md`;
		}

		const fm = this.toFrontmatter(form);
		const lines = ['---'];
		for (const [key, value] of Object.entries(fm)) {
			if (Array.isArray(value)) {
				lines.push(`${key}:`);
				for (const item of value) lines.push(`  - ${this.quote(String(item))}`);
			} else {
				lines.push(`${key}: ${this.quote(String(value))}`);
			}
		}
		lines.push('---', '', `# ${form.id} — ${form.question}`, '');
		await this.app.vault.create(filePath, lines.join('\n'));
		return filePath;
	}

	async update(filePath: string, form: DecisionForm): Promise<void> {
		const file = this.app.vault.getAbstractFileByPath(filePath);
		if (!(file instanceof TFile)) throw new Error('Decision file does not exist.');
		const next = this.toFrontmatter(form);
		await this.app.fileManager.processFrontMatter(file, fm => {
			for (const key of [
				'Class', 'Id', 'id',
				'question', 'options', 'depends_on', 'unlocks', 'unlocks_note',
				'related_beats', 'status', 'resolution', 'date', 'supersedes',
			]) {
				delete fm[key];
			}
			Object.assign(fm, next);
		});
	}

	private async mutateListField(
		filePath: string,
		field: 'related_beats' | 'depends_on' | 'unlocks',
		transform: (items: string[]) => string[],
	): Promise<void> {
		const file = this.app.vault.getAbstractFileByPath(filePath);
		if (!(file instanceof TFile)) throw new Error('Decision file does not exist.');
		await this.app.fileManager.processFrontMatter(file, fm => {
			const raw = fm[field];
			const cur = Array.isArray(raw)
				? raw.map(v => String(v).trim()).filter(Boolean)
				: (typeof raw === 'string' && raw.trim() ? [raw.trim()] : []);
			const next = transform(cur);
			if (next.length > 0) fm[field] = next;
			else delete fm[field];
		});
	}

	/** Pins a beat reference (id preferred, name fallback) to a decision's related_beats. */
	async pinBeat(filePath: string, beatRef: string): Promise<void> {
		const trimmed = beatRef.trim();
		if (!trimmed) return;
		const key = trimmed.toLowerCase();
		await this.mutateListField(filePath, 'related_beats', items =>
			items.some(i => i.toLowerCase() === key) ? items : [...items, trimmed],
		);
	}

	/** Unpins a beat (matching by id, name, or rawRef) from a decision's related_beats. */
	async unpinBeat(filePath: string, keysToRemove: string[]): Promise<void> {
		const lower = new Set(keysToRemove.map(k => k.trim().toLowerCase()).filter(Boolean));
		if (lower.size === 0) return;
		await this.mutateListField(filePath, 'related_beats', items =>
			items.filter(i => !lower.has(i.toLowerCase())),
		);
	}

	/** Fixes a single unlocks <-> depends_on asymmetry warning on the other decision file. */
	async syncLink(sourceId: string, asymmetry: AsymmetryWarning): Promise<void> {
		const srcKey = normalizeDecisionKey(sourceId);
		const field = asymmetry.direction === 'unlocks-missing-depends' ? 'depends_on' : 'unlocks';
		await this.mutateListField(asymmetry.otherDecision.filePath, field, items =>
			items.some(i => normalizeDecisionKey(i) === srcKey) ? items : [...items, sourceId],
		);
	}

	/** Automatically synchronizes inverse unlocks <-> depends_on links for existing decisions on save. */
	async syncBidirectionalLinks(
		prev: Decision | undefined,
		next: DecisionForm,
		allDecisions: Decision[],
	): Promise<void> {
		const selfKey = normalizeDecisionKey(next.id);
		const toKeySet = (ids: string[]) => new Set(
			ids.map(normalizeDecisionKey).filter(k => k && k !== selfKey),
		);

		const prevDeps = toKeySet(prev?.dependsOn ?? []);
		const nextDeps = toKeySet(next.dependsOn);
		const prevUnlocks = toKeySet(prev?.unlocks ?? []);
		const nextUnlocks = toKeySet(next.unlocks);

		const updateTarget = async (targetKey: string, field: 'unlocks' | 'depends_on', add: boolean) => {
			const target = findDecisionById(allDecisions, targetKey);
			if (!target) return; // Only sync links pointing to existing decisions.
			await this.mutateListField(target.filePath, field, items => {
				const exists = items.some(i => normalizeDecisionKey(i) === selfKey);
				if (add) return exists ? items : [...items, next.id];
				return items.filter(i => normalizeDecisionKey(i) !== selfKey);
			});
		};

		// Changes in dependsOn -> mirror into target.unlocks
		for (const key of nextDeps) {
			if (!prevDeps.has(key)) await updateTarget(key, 'unlocks', true);
		}
		for (const key of prevDeps) {
			if (!nextDeps.has(key)) await updateTarget(key, 'unlocks', false);
		}

		// Changes in unlocks -> mirror into target.depends_on (only if target is an existing decision)
		for (const key of nextUnlocks) {
			if (!prevUnlocks.has(key)) await updateTarget(key, 'depends_on', true);
		}
		for (const key of prevUnlocks) {
			if (!nextUnlocks.has(key)) await updateTarget(key, 'depends_on', false);
		}
	}
}
