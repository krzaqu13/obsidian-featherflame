import { App, Modal, Notice } from 'obsidian';
import type { FrontmatterKeyFilePlan } from '../../../../services/frontmatterKeys';
import { buildModalShell, createModalSection } from './ModalShell';

export class NormalizeFrontmatterKeysModal extends Modal {
	constructor(
		app: App,
		private readonly plan: FrontmatterKeyFilePlan,
		private readonly onConfirm: () => Promise<void>,
	) {
		super(app);
	}

	onOpen(): void {
		let runFn = async (): Promise<void> => {};
		const shell = buildModalShell(this, {
			width: 'min(580px, 94vw)',
			icon: 'key-round',
			contextLabel: 'Ujednolić klucze frontmattera',
			subLabel: `${this.plan.changes.length} zmian`,
			footerPath: this.plan.filePath,
			footerStatus: 'Przed zapisem powstanie kopia zapasowa',
			onPrimaryShortcut: () => { void runFn(); },
		});

		const { bodyEl, footerActionsEl } = shell;
		bodyEl.createDiv({
			cls: 'ff-modal-hint-box',
			text: `Podgląd zmian w pliku ${this.plan.filePath}. Przed zapisem zostanie utworzona kopia zapasowa.`,
		});

		const sec = createModalSection(bodyEl, 'ZMIANY KLUCZY', { counter: this.plan.changes.length });
		const list = sec.sectionEl.createDiv('ff-mgr-card-list');
		for (const change of this.plan.changes) {
			const row = list.createDiv('ff-mgr-compact-row');
			row.createSpan({ cls: 'ff-mgr-compact-k is-mono', text: change.from });
			row.createSpan({ cls: 'ff-mgr-compact-v is-mono', text: `→ ${change.to}` });
		}

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Anuluj', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());
		const runButton = footerActionsEl.createEl('button', {
			text: 'Utwórz kopię i ujednolić (Shift+Enter)',
			cls: 'ff-modal-btn mod-cta',
			attr: { type: 'button' },
		});
		runFn = async () => {
			runButton.disabled = true;
			runButton.textContent = 'Przetwarzanie…';
			try {
				await this.onConfirm();
				this.close();
			} catch (error) {
				new Notice(`Nie udało się ujednolicić kluczy: ${error instanceof Error ? error.message : String(error)}`);
				runButton.disabled = false;
				runButton.textContent = 'Utwórz kopię i ujednolić (Shift+Enter)';
			}
		};
		runButton.addEventListener('click', () => { void runFn(); });
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
