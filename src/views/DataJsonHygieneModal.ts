import { App, Modal, Notice, TFolder } from 'obsidian';
import { plural } from '../i18n';
import type { FeatherFlameSettings } from '../settings';
import {
	applySafeDataJsonRepairs,
	buildDataJsonHygienePlan,
} from '../services/dataJsonHygieneLogic';
import { createButton } from '../ui/button';

export class DataJsonHygieneModal extends Modal {
	constructor(
		app: App,
		private readonly settings: FeatherFlameSettings,
		private readonly onApply: (settings: FeatherFlameSettings) => Promise<void>,
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: 'Inspect plugin data' });
		const plan = buildDataJsonHygienePlan(this.settings);
		if (plan.issues.length === 0) {
			contentEl.createEl('p', { text: 'No issues found in PlotGrid data.' });
		} else {
			contentEl.createEl('p', {
				text: `Found ${plan.issues.length} ${plural(plan.issues.length, 'issue')}. Safe automatic repairs available: ${plan.repairCount}.`,
			});
			const list = contentEl.createEl('ul');
			for (const issue of plan.issues) {
				list.createEl('li', {
					text: `${issue.severity === 'warn' ? 'Warning' : 'Info'} · ${issue.path}: ${issue.detail}`,
				});
			}
		}

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		createButton(actions, 'base', { text: 'Close', onClick: () => this.close() });
		if (plan.repairCount === 0) return;

		const repairButton = createButton(actions, 'base', {
			text: 'Backup & apply safe repairs',
			variant: 'cta',
			onClick: async () => {
				repairButton.disabled = true;
				repairButton.textContent = 'Creating backup…';
				try {
					await this.createBackup();
					await this.onApply(applySafeDataJsonRepairs(this.settings));
					this.close();
					new Notice('Plugin data checked and safe repairs applied.');
				} catch (error) {
					new Notice(`Failed to repair data: ${error instanceof Error ? error.message : String(error)}`);
					repairButton.disabled = false;
					repairButton.textContent = 'Backup & apply safe repairs';
				}
			},
		});
	}

	private async createBackup(): Promise<void> {
		const folders = ['.feather-flame', '.feather-flame/backups', '.feather-flame/backups/data-json'];
		for (const folderPath of folders) {
			const existing = this.app.vault.getAbstractFileByPath(folderPath);
			if (existing instanceof TFolder) continue;
			if (existing) throw new Error(`Backup path is not a folder: ${folderPath}`);
			await this.app.vault.createFolder(folderPath);
		}

		const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
		let filePath = `.feather-flame/backups/data-json/data-${timestamp}.json`;
		let suffix = 2;
		while (this.app.vault.getAbstractFileByPath(filePath)) {
			filePath = `.feather-flame/backups/data-json/data-${timestamp}-${suffix++}.json`;
		}
		await this.app.vault.create(filePath, JSON.stringify(this.settings, null, 2));
		if (!this.app.vault.getAbstractFileByPath(filePath)) {
			throw new Error('Could not verify creation of data.json backup.');
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
