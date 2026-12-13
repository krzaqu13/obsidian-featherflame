import { App, Modal, Notice } from 'obsidian';
import type { Decision } from '../../../../models/Decision';

export interface DecisionUnlockMigrationPlan {
	decision: Decision;
	ids: string[];
	description: string;
}

export class DecisionUnlockMigrationModal extends Modal {
	constructor(
		app: App,
		private readonly plans: DecisionUnlockMigrationPlan[],
		private readonly onConfirm: (plans: DecisionUnlockMigrationPlan[]) => Promise<void>,
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('ff-pg-create-modal');
		contentEl.createEl('h2', { text: 'Podgląd migracji „Odblokowuje”' });
		contentEl.createEl('p', {
			text: 'Identyfikatory #12 i D12 trafią do listy odblokowywanych decyzji. Pozostały tekst zostanie zachowany w odblokowuje_opis.',
		});
		const list = contentEl.createDiv('ff-pg-decision-migration-list');
		for (const plan of this.plans) {
			const item = list.createDiv('ff-pg-decision-migration-item');
			item.createEl('strong', { text: `#${plan.decision.id} — ${plan.decision.pytanie}` });
			item.createDiv({ text: `Przed: ${plan.decision.odblokowuje.join('; ')}` });
			item.createDiv({ text: `ID: ${plan.ids.join(', ') || 'brak'}` });
			item.createDiv({ text: `Opis: ${plan.description || 'brak'}` });
		}

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		actions.createEl('button', { text: 'Anuluj' }).addEventListener('click', () => this.close());
		const confirm = actions.createEl('button', {
			text: 'Utwórz kopie i zastosuj',
			cls: 'mod-cta',
		});
		confirm.addEventListener('click', async () => {
			confirm.disabled = true;
			try {
				await this.onConfirm(this.plans);
				this.close();
			} catch (error) {
				new Notice(`Nie udało się zmigrować pól: ${error instanceof Error ? error.message : String(error)}`);
				confirm.disabled = false;
			}
		});
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
