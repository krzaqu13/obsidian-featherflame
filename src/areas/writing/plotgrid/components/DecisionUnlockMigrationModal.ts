import { App, Modal, Notice } from 'obsidian';
import type { Decision } from '../../../../models/Decision';
import { buildModalShell, createModalSection } from './ModalShell';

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
		let confirmFn = async (): Promise<void> => {};
		const shell = buildModalShell(this, {
			width: 'min(760px, 94vw)',
			icon: 'unlock',
			contextLabel: 'Migracja „Odblokowuje”',
			managerHeader: {
				eyebrow: 'DZIENNIK DECYZJI · MIGRACJA',
				title: 'Podgląd migracji „Odblokowuje”',
			},
			footerStatus: `${this.plans.length} decyzji do aktualizacji`,
			onPrimaryShortcut: () => { void confirmFn(); },
		});

		const { bodyEl, footerActionsEl } = shell;
		bodyEl.createDiv({
			cls: 'ff-modal-hint-box',
			text: 'Identyfikatory #12 i D12 trafią do listy odblokowywanych decyzji. Pozostały tekst zostanie zachowany w odblokowuje_opis.',
		});

		const sec = createModalSection(bodyEl, 'ZMIANY W DECYZJACH', { counter: this.plans.length });
		const list = sec.sectionEl.createDiv('ff-mgr-card-list');
		for (const plan of this.plans) {
			const card = list.createDiv('ff-mgr-card');
			const head = card.createDiv('ff-mgr-card-head');
			head.createEl('strong', { text: `#${plan.decision.id} — ${plan.decision.pytanie}` });
			const meta = card.createDiv('ff-mgr-card-meta-rows');
			meta.createDiv({ text: `Przed: ${plan.decision.odblokowuje.join('; ') || '—'}` });
			meta.createDiv({ text: `ID: ${plan.ids.join(', ') || 'brak'}` });
			meta.createDiv({ text: `Opis: ${plan.description || 'brak'}` });
		}

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Anuluj', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());
		const confirm = footerActionsEl.createEl('button', {
			text: 'Utwórz kopie i zastosuj (Shift+Enter)',
			cls: 'ff-modal-btn mod-cta',
			attr: { type: 'button' },
		});
		confirmFn = async () => {
			confirm.disabled = true;
			try {
				await this.onConfirm(this.plans);
				this.close();
			} catch (error) {
				new Notice(`Nie udało się zmigrować pól: ${error instanceof Error ? error.message : String(error)}`);
				confirm.disabled = false;
			}
		};
		confirm.addEventListener('click', () => { void confirmFn(); });
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
