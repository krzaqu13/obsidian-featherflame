import { App, Modal, Notice } from 'obsidian';

export interface BeatSectionFillTarget {
	filePath: string;
	beatName: string;
	missingSections: number;
}

export class FillBeatSectionsModal extends Modal {
	constructor(
		app: App,
		private readonly targets: BeatSectionFillTarget[],
		private readonly onConfirm: () => Promise<number>,
	) {
		super(app);
	}

	onOpen(): void {
		this.renderPreview();
	}

	private renderPreview(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: 'Uzupełnij sekcje beatów' });
		const sectionCount = this.targets.reduce((sum, target) => sum + target.missingSections, 0);
		contentEl.createEl('p', {
			text: `Zostanie dodanych ${sectionCount} pustych sekcji w ${this.targets.length} beatach. Przed zapisem powstanie kopia zapasowa.`,
		});
		const list = contentEl.createEl('ul');
		for (const target of this.targets) {
			list.createEl('li', {
				text: `${target.beatName}: ${target.missingSections} sekcji`,
			});
		}

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		actions.createEl('button', { text: 'Anuluj' })
			.addEventListener('click', () => this.close());
		const runButton = actions.createEl('button', { text: 'Utwórz kopię i uzupełnij', cls: 'mod-cta' });
		runButton.addEventListener('click', async () => {
			runButton.disabled = true;
			runButton.textContent = 'Przetwarzanie…';
			try {
				const updated = await this.onConfirm();
				contentEl.empty();
				contentEl.createEl('h2', { text: 'Uzupełnianie zakończone' });
				contentEl.createEl('p', { text: `Zaktualizowano ${updated} beatów.` });
				contentEl.createEl('button', { text: 'Zamknij', cls: 'mod-cta' })
					.addEventListener('click', () => this.close());
			} catch (error) {
				new Notice(`Nie udało się uzupełnić sekcji: ${error instanceof Error ? error.message : String(error)}`);
				runButton.disabled = false;
				runButton.textContent = 'Utwórz kopię i uzupełnij';
			}
		});
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
