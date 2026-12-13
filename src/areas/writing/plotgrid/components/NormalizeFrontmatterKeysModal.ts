import { App, Modal, Notice } from 'obsidian';
import type { FrontmatterKeyFilePlan } from '../../../../services/frontmatterKeys';

export class NormalizeFrontmatterKeysModal extends Modal {
	constructor(
		app: App,
		private readonly plan: FrontmatterKeyFilePlan,
		private readonly onConfirm: () => Promise<void>,
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: 'Ujednolić klucze frontmattera' });
		contentEl.createEl('p', {
			text: `Podgląd zmian w pliku ${this.plan.filePath}. Przed zapisem zostanie utworzona kopia zapasowa.`,
		});
		const list = contentEl.createEl('ul');
		for (const change of this.plan.changes) {
			list.createEl('li', { text: `${change.from} → ${change.to}` });
		}

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		actions.createEl('button', { text: 'Anuluj' })
			.addEventListener('click', () => this.close());
		const runButton = actions.createEl('button', {
			text: 'Utwórz kopię i ujednolić',
			cls: 'mod-cta',
		});
		runButton.addEventListener('click', async () => {
			runButton.disabled = true;
			runButton.textContent = 'Przetwarzanie…';
			try {
				await this.onConfirm();
				this.close();
			} catch (error) {
				new Notice(`Nie udało się ujednolicić kluczy: ${error instanceof Error ? error.message : String(error)}`);
				runButton.disabled = false;
				runButton.textContent = 'Utwórz kopię i ujednolić';
			}
		});
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
