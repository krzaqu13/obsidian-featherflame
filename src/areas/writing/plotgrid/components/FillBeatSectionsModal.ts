import { App, Modal, Notice } from 'obsidian';
import { buildModalShell, createModalSection } from './ModalShell';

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
		let runFn = async (): Promise<void> => {};
		const sectionCount = this.targets.reduce((sum, target) => sum + target.missingSections, 0);
		const shell = buildModalShell(this, {
			width: 'min(620px, 94vw)',
			icon: 'list-plus',
			contextLabel: 'Uzupełnij sekcje beatów',
			subLabel: `${sectionCount} brakujących sekcji`,
			footerStatus: 'Przed zapisem powstanie kopia zapasowa',
			onPrimaryShortcut: () => { void runFn(); },
		});

		const { bodyEl, footerActionsEl } = shell;
		bodyEl.createDiv({
			cls: 'ff-modal-hint-box',
			text: `Zostanie dodanych ${sectionCount} pustych sekcji w ${this.targets.length} beatach. Przed zapisem powstanie kopia zapasowa.`,
		});

		const sec = createModalSection(bodyEl, 'BEATY DO UZUPEŁNIENIA', { counter: this.targets.length });
		const list = sec.sectionEl.createDiv('ff-mgr-card-list');
		for (const target of this.targets) {
			const row = list.createDiv('ff-mgr-compact-row');
			row.createSpan({ cls: 'ff-mgr-compact-k', text: target.beatName });
			row.createSpan({ cls: 'ff-mgr-compact-v', text: `${target.missingSections} sekcji` });
		}

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Anuluj', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());
		const runButton = footerActionsEl.createEl('button', {
			text: 'Utwórz kopię i uzupełnij (Shift+Enter)',
			cls: 'ff-modal-btn mod-cta',
			attr: { type: 'button' },
		});
		runFn = async () => {
			runButton.disabled = true;
			runButton.textContent = 'Przetwarzanie…';
			try {
				const updated = await this.onConfirm();
				const doneShell = buildModalShell(this, {
					width: 'min(480px, 90vw)',
					icon: 'check-circle-2',
					contextLabel: 'Uzupełnianie zakończone',
				});
				doneShell.bodyEl.createDiv({
					cls: 'ff-modal-hint-box',
					text: `Zaktualizowano ${updated} beatów.`,
				});
				doneShell.footerActionsEl.createEl('button', {
					text: 'Zamknij',
					cls: 'ff-modal-btn mod-cta',
					attr: { type: 'button' },
				}).addEventListener('click', () => this.close());
			} catch (error) {
				new Notice(`Nie udało się uzupełnić sekcji: ${error instanceof Error ? error.message : String(error)}`);
				runButton.disabled = false;
				runButton.textContent = 'Utwórz kopię i uzupełnij (Shift+Enter)';
			}
		};
		runButton.addEventListener('click', () => { void runFn(); });
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
