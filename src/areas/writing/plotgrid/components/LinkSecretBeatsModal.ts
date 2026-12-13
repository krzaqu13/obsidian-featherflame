import { App, Modal, Notice } from 'obsidian';
import type { Beat } from '../../../../models/Beat';
import { buildModalShell, createModalSection } from './ModalShell';

export class LinkSecretBeatsModal extends Modal {
	constructor(
		app: App,
		private readonly secretId: string,
		private readonly beats: Beat[],
		private readonly unmatchedTokens: string[],
		private readonly onConfirm: () => Promise<void>,
	) {
		super(app);
	}

	onOpen(): void {
		let confirmFn = async (): Promise<void> => {};
		const shell = buildModalShell(this, {
			width: 'min(620px, 94vw)',
			icon: 'link',
			contextLabel: `Powiąż sekret ${this.secretId}`,
			subLabel: `${this.beats.length} beatów`,
			footerStatus: 'Propozycja przed zapisem kopii zapasowej',
			onPrimaryShortcut: () => { void confirmFn(); },
		});

		const { bodyEl, footerActionsEl } = shell;
		bodyEl.createDiv({
			cls: 'ff-modal-hint-box',
			text: 'To jest tylko propozycja. Dopiero zatwierdzenie zapisze reveal_target i zdarzenia sekretu; odrzucenie nie zmieni plików.',
		});

		if (this.beats.length === 0) {
			bodyEl.createDiv({
				cls: 'ff-pg-val-item is-warn',
				text: 'Nie znaleziono beatów pasujących do pola Beat.',
			});
		} else {
			const sec = createModalSection(bodyEl, 'PROPONOWANA OŚ ODSŁON', { counter: this.beats.length });
			const list = sec.sectionEl.createDiv('ff-mgr-card-list');
			for (const [index, beat] of this.beats.entries()) {
				const stage = this.beats.length === 1
					? 'zasiew i odsłona pełna'
					: index === 0
						? 'zasiew'
						: index === this.beats.length - 1
							? 'odsłona pełna'
							: 'częściowo';
				const row = list.createDiv('ff-mgr-compact-row');
				row.createSpan({ cls: 'ff-mgr-compact-k', text: `${beat.order}. ${beat.name}` });
				row.createSpan({ cls: 'ff-mgr-compact-v', text: stage });
			}
		}

		if (this.unmatchedTokens.length > 0) {
			bodyEl.createDiv({
				cls: 'ff-pg-val-item is-warn',
				text: `Nierozpoznane fragmenty pozostaną bez zmian: ${this.unmatchedTokens.join(', ')}`,
			});
		}

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Odrzuć', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());
		const confirm = footerActionsEl.createEl('button', {
			text: 'Utwórz kopię i zatwierdź (Shift+Enter)',
			cls: 'ff-modal-btn mod-cta',
			attr: { type: 'button' },
		});
		confirm.disabled = this.beats.length === 0;
		confirmFn = async () => {
			if (confirm.disabled) return;
			confirm.disabled = true;
			confirm.textContent = 'Przetwarzanie…';
			try {
				await this.onConfirm();
				this.close();
				new Notice(`Sekret ${this.secretId} powiązano z ${this.beats.length} beatami.`);
			} catch (error) {
				new Notice(`Nie udało się powiązać sekretu: ${error instanceof Error ? error.message : String(error)}`);
				confirm.disabled = false;
				confirm.textContent = 'Utwórz kopię i zatwierdź (Shift+Enter)';
			}
		};
		confirm.addEventListener('click', () => { void confirmFn(); });
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
