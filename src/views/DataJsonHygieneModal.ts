import { App, Modal, Notice, TFolder } from 'obsidian';
import type { FeatherFlameSettings } from '../settings';
import {
	applySafeDataJsonRepairs,
	buildDataJsonHygienePlan,
} from '../services/dataJsonHygieneLogic';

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
		contentEl.createEl('h2', { text: 'Sprawdź dane wtyczki' });
		const plan = buildDataJsonHygienePlan(this.settings);
		if (plan.issues.length === 0) {
			contentEl.createEl('p', { text: 'Nie znaleziono problemów w danych PlotGrid.' });
		} else {
			contentEl.createEl('p', {
				text: `Wykryto ${plan.issues.length} uwag. Naprawy bezpieczne do automatycznego zastosowania: ${plan.repairCount}.`,
			});
			const list = contentEl.createEl('ul');
			for (const issue of plan.issues) {
				list.createEl('li', {
					text: `${issue.severity === 'warn' ? 'Ostrzeżenie' : 'Informacja'} · ${issue.path}: ${issue.detail}`,
				});
			}
		}

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		actions.createEl('button', { text: 'Zamknij' })
			.addEventListener('click', () => this.close());
		if (plan.repairCount === 0) return;

		const repairButton = actions.createEl('button', {
			text: 'Utwórz kopię i zastosuj bezpieczne naprawy',
			cls: 'mod-cta',
		});
		repairButton.addEventListener('click', async () => {
			repairButton.disabled = true;
			repairButton.textContent = 'Tworzenie kopii…';
			try {
				await this.createBackup();
				await this.onApply(applySafeDataJsonRepairs(this.settings));
				this.close();
				new Notice('Dane wtyczki zostały sprawdzone i bezpieczne naprawy zastosowano.');
			} catch (error) {
				new Notice(`Nie udało się naprawić danych: ${error instanceof Error ? error.message : String(error)}`);
				repairButton.disabled = false;
				repairButton.textContent = 'Utwórz kopię i zastosuj bezpieczne naprawy';
			}
		});
	}

	private async createBackup(): Promise<void> {
		const folders = ['.feather-flame', '.feather-flame/backups', '.feather-flame/backups/data-json'];
		for (const folderPath of folders) {
			const existing = this.app.vault.getAbstractFileByPath(folderPath);
			if (existing instanceof TFolder) continue;
			if (existing) throw new Error(`Ścieżka kopii nie jest folderem: ${folderPath}`);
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
			throw new Error('Nie udało się potwierdzić utworzenia kopii data.json.');
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
