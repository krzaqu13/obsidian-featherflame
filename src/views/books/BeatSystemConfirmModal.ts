import { App, Modal, Setting } from 'obsidian';

export class BeatSystemConfirmModal extends Modal {
	private presetName: string;
	private onConfirm: () => Promise<void>;

	constructor(app: App, presetName: string, onConfirm: () => Promise<void>) {
		super(app);
		this.presetName = presetName;
		this.onConfirm = onConfirm;
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('feather-flame-confirm-modal');

		contentEl.createEl('h2', { text: 'Change Beat System' });
		
		const warnEl = contentEl.createDiv('feather-flame-confirm-warning-box');
		warnEl.createEl('p', {
			text: `Are you sure you want to replace the current beat system with "${this.presetName}"?`,
		});
		warnEl.createEl('ul', {}, ul => {
			ul.createEl('li', { text: 'Existing files in the Beats/ folder will be deleted.' });
			ul.createEl('li', { text: 'References to deleted beats in other files (e.g. target_beat in Secrets) will be cleared.' });
			ul.createEl('li', { text: `New beat files for the "${this.presetName}" profile will be generated in Beats/.` });
		});

		new Setting(contentEl)
			.addButton(btn => {
				btn.setButtonText('Cancel')
					.onClick(() => this.close());
			})
			.addButton(btn => {
				btn.setButtonText('Change beat system and update files')
					.setWarning()
					.setCta()
					.onClick(async () => {
						btn.setDisabled(true);
						btn.setButtonText('Processing...');
						await this.onConfirm();
						this.close();
					});
			});
	}

	onClose(): void {
		const { contentEl } = this;
		contentEl.empty();
	}
}
