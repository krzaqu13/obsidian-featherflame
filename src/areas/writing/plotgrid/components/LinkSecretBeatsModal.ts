import { App, Modal, Notice } from 'obsidian';
import type { Beat } from '../../../../models/Beat';
import { buildModalShell, createModalSection } from '../../../../ui/modalShell';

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
			contextLabel: `Link secret ${this.secretId}`,
			subLabel: `${this.beats.length} ${this.beats.length === 1 ? 'beat' : 'beats'}`,
			footerStatus: 'Proposal before creating a backup',
			onPrimaryShortcut: () => { void confirmFn(); },
		});

		const { bodyEl, footerActionsEl } = shell;
		bodyEl.createDiv({
			cls: 'ff-modal-hint-box',
			text: 'This is only a proposal. Only confirming writes reveal_target and secret events; dismissing leaves files unchanged.',
		});

		if (this.beats.length === 0) {
			bodyEl.createDiv({
				cls: 'ff-pg-val-item is-warn',
				text: 'No beats matched the beats field.',
			});
		} else {
			const sec = createModalSection(bodyEl, 'PROPOSED REVEAL TIMELINE', { counter: this.beats.length });
			const list = sec.sectionEl.createDiv('ff-mgr-card-list');
			for (const [index, beat] of this.beats.entries()) {
				const stage = this.beats.length === 1
					? 'seed & full reveal'
					: index === 0
						? 'seed'
						: index === this.beats.length - 1
							? 'full reveal'
							: 'partial';
				const row = list.createDiv('ff-mgr-compact-row');
				row.createSpan({ cls: 'ff-mgr-compact-k', text: `${beat.order}. ${beat.name}` });
				row.createSpan({ cls: 'ff-mgr-compact-v', text: stage });
			}
		}

		if (this.unmatchedTokens.length > 0) {
			bodyEl.createDiv({
				cls: 'ff-pg-val-item is-warn',
				text: `Unrecognized tokens will remain unchanged: ${this.unmatchedTokens.join(', ')}`,
			});
		}

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Dismiss', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());
		const confirm = footerActionsEl.createEl('button', {
			text: 'Backup & confirm (Shift+Enter)',
			cls: 'ff-modal-btn mod-cta',
			attr: { type: 'button' },
		});
		confirm.disabled = this.beats.length === 0;
		confirmFn = async () => {
			if (confirm.disabled) return;
			confirm.disabled = true;
			confirm.textContent = 'Processing…';
			try {
				await this.onConfirm();
				this.close();
				new Notice(`Linked secret ${this.secretId} to ${this.beats.length} ${this.beats.length === 1 ? 'beat' : 'beats'}.`);
			} catch (error) {
				new Notice(`Failed to link secret: ${error instanceof Error ? error.message : String(error)}`);
				confirm.disabled = false;
				confirm.textContent = 'Backup & confirm (Shift+Enter)';
			}
		};
		confirm.addEventListener('click', () => { void confirmFn(); });
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
