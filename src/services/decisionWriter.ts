/** Zapis dziennika decyzji w plikach `Class: Decision` aktywnej książki. */
import { App, TFile } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import { DECISION_STATUS_LABELS, type DecisionForm } from '../models/Decision';

export class DecisionWriter {
	constructor(
		private readonly app: App,
		private readonly plugin: FeatherFlamePlugin,
	) {}

	private folder(): string {
		const project = this.plugin.projectManager.getActiveProject();
		if (!project) throw new Error('Brak aktywnej książki.');
		const file = this.plugin.bookConfigService.getBookFile(project.filePath);
		const config = file ? this.plugin.bookConfigService.getConfigFromCache(file) : null;
		return config?.folders?.decisions || `${(project.rootFolder ?? '').replace(/\/$/, '')}/Decyzje`;
	}

	private toFrontmatter(form: DecisionForm): Record<string, unknown> {
		const fm: Record<string, unknown> = {
			Class: 'Decision',
			id: form.id,
			pytanie: form.pytanie,
			status: DECISION_STATUS_LABELS[form.status],
		};
		if (form.opcje) fm['opcje'] = form.opcje;
		if (form.zalezyOd.length > 0) fm['zalezy_od'] = form.zalezyOd;
		if (form.odblokowuje.length > 0) fm['odblokowuje'] = form.odblokowuje;
		if (form.odblokowujeOpis?.trim()) fm['odblokowuje_opis'] = form.odblokowujeOpis.trim();
		if (form.dotyczyBeatow?.length) fm['dotyczy_beatow'] = form.dotyczyBeatow;
		if (form.rozstrzygniecie) fm['rozstrzygniecie'] = form.rozstrzygniecie;
		if (form.data) fm['data'] = form.data;
		if (form.zastepuje.length === 1) fm['zastepuje'] = form.zastepuje[0];
		else if (form.zastepuje.length > 1) fm['zastepuje'] = form.zastepuje;
		return fm;
	}

	private quote(value: string): string {
		if (/^[\w\-. ]+$/.test(value)) return value;
		return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
	}

	async create(form: DecisionForm): Promise<string> {
		const folder = this.folder();
		await this.plugin.bookService.ensureFolder(folder);
		const baseName = (form.id || 'decyzja').replace(/[\\/:*?"<>|]/g, '-').trim() || 'decyzja';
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
		lines.push('---', '', `# ${form.id} — ${form.pytanie}`, '');
		await this.app.vault.create(filePath, lines.join('\n'));
		return filePath;
	}

	async update(filePath: string, form: DecisionForm): Promise<void> {
		const file = this.app.vault.getAbstractFileByPath(filePath);
		if (!(file instanceof TFile)) throw new Error('Plik decyzji nie istnieje.');
		const next = this.toFrontmatter(form);
		await this.app.fileManager.processFrontMatter(file, fm => {
			for (const key of [
				'Class', 'Id', 'id', 'Pytanie', 'pytanie', 'Opcje', 'opcje',
				'ZalezyOd', 'zalezy_od', 'Odblokowuje', 'odblokowuje', 'odblokowuje_opis', 'OdblokowujeOpis',
				'dotyczy_beatow', 'DotyczyBeatow', 'Status', 'status',
				'Rozstrzygniecie', 'rozstrzygniecie', 'Data', 'data', 'Zastępuje', 'zastepuje',
			]) {
				delete fm[key];
			}
			Object.assign(fm, next);
		});
	}
}
