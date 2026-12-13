import { App, Modal, Notice } from 'obsidian';

export interface UnassignedBeatPreview {
	beatName: string;
	entryCount: number;
}

export interface SubcolumnTarget {
	slug: string;
	label: string;
}

export class MoveUnassignedEntriesModal extends Modal {
	constructor(
		app: App,
		private readonly beats: UnassignedBeatPreview[],
		private readonly targets: SubcolumnTarget[],
		private readonly defaultTarget: string | null,
		private readonly onConfirm: (targetSlug: string) => Promise<number>,
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: 'Przenieś wpisy bez podkolumny' });
		const total = this.beats.reduce((count, beat) => count + beat.entryCount, 0);
		contentEl.createEl('p', {
			text: `Podgląd: ${total} wpisów w ${this.beats.length} beatach zostanie przeniesionych do wybranej podkolumny. Przed zapisem powstanie kopia zapasowa.`,
		});
		const list = contentEl.createEl('ul');
		for (const beat of this.beats) {
			list.createEl('li', { text: `${beat.beatName}: ${beat.entryCount} wpisów` });
		}

		const row = contentEl.createDiv('ff-pg-create-modal-field');
		row.createEl('label', { text: 'Podkolumna docelowa' });
		const select = row.createEl('select', { cls: 'ff-pg-create-modal-input' });
		for (const target of this.targets) {
			select.createEl('option', { text: target.label, value: target.slug });
		}
		select.value = this.targets.some(target => target.slug === this.defaultTarget)
			? this.defaultTarget!
			: this.targets[0]?.slug ?? '';

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		actions.createEl('button', { text: 'Anuluj' })
			.addEventListener('click', () => this.close());
		const runButton = actions.createEl('button', {
			text: 'Utwórz kopię i przenieś',
			cls: 'mod-cta',
		});
		runButton.disabled = this.targets.length === 0;
		runButton.addEventListener('click', async () => {
			runButton.disabled = true;
			runButton.textContent = 'Przetwarzanie…';
			try {
				const moved = await this.onConfirm(select.value);
				this.close();
				new Notice(`Przeniesiono wpisy w ${moved} beatach.`);
			} catch (error) {
				new Notice(`Nie udało się przenieść wpisów: ${error instanceof Error ? error.message : String(error)}`);
				runButton.disabled = false;
				runButton.textContent = 'Utwórz kopię i przenieś';
			}
		});
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
