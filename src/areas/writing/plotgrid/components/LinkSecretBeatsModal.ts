import { App, Modal, Notice } from 'obsidian';
import type { Beat } from '../../../../models/Beat';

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
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: `Powiąż sekret ${this.secretId} z beatami` });
		contentEl.createEl('p', {
			text: 'To jest tylko propozycja. Dopiero zatwierdzenie zapisze reveal_target i zdarzenia sekretu; odrzucenie nie zmieni plików.',
		});
		if (this.beats.length === 0) {
			contentEl.createEl('p', { cls: 'ff-pg-val-item is-warn', text: 'Nie znaleziono beatów pasujących do pola Beat.' });
		} else {
			const list = contentEl.createEl('ol');
			for (const [index, beat] of this.beats.entries()) {
				const stage = this.beats.length === 1
					? 'zasiew i odsłona pełna'
					: index === 0
						? 'zasiew'
						: index === this.beats.length - 1
							? 'odsłona pełna'
							: 'częściowo';
				list.createEl('li', { text: `${beat.order}. ${beat.name} — ${stage}` });
			}
		}
		if (this.unmatchedTokens.length > 0) {
			contentEl.createEl('p', {
				cls: 'ff-pg-val-item is-warn',
				text: `Nierozpoznane fragmenty pozostaną bez zmian: ${this.unmatchedTokens.join(', ')}`,
			});
		}

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		actions.createEl('button', { text: 'Odrzuć propozycję' })
			.addEventListener('click', () => this.close());
		const confirm = actions.createEl('button', {
			text: 'Utwórz kopię i zatwierdź powiązanie',
			cls: 'mod-cta',
		});
		confirm.disabled = this.beats.length === 0;
		confirm.addEventListener('click', async () => {
			confirm.disabled = true;
			confirm.textContent = 'Przetwarzanie…';
			try {
				await this.onConfirm();
				this.close();
				new Notice(`Sekret ${this.secretId} powiązano z ${this.beats.length} beatami.`);
			} catch (error) {
				new Notice(`Nie udało się powiązać sekretu: ${error instanceof Error ? error.message : String(error)}`);
				confirm.disabled = false;
				confirm.textContent = 'Utwórz kopię i zatwierdź powiązanie';
			}
		});
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
