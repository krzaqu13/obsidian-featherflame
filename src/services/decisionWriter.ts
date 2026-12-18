/** Zapis dziennika decyzji w plikach `Class: Decision` aktywnej książki. */
import { App, TFile } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import { type DecisionForm } from '../models/Decision';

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
}
