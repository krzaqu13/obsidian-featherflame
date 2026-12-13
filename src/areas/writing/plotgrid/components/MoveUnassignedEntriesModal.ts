import { App, Modal, Notice } from 'obsidian';
import { buildModalShell, createModalSection, createPropertyGrid, createPropertyRow } from './ModalShell';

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
		let runFn = async (): Promise<void> => {};
		const total = this.beats.reduce((count, beat) => count + beat.entryCount, 0);
		const shell = buildModalShell(this, {
			width: 'min(620px, 94vw)',
			icon: 'folder-input',
			contextLabel: 'Przenieś wpisy bez podkolumny',
			subLabel: `${total} wpisów`,
			footerStatus: 'Przed zapisem powstanie kopia zapasowa',
			onPrimaryShortcut: () => { void runFn(); },
		});

		const { bodyEl, footerActionsEl } = shell;
		bodyEl.createDiv({
			cls: 'ff-modal-hint-box',
			text: `Podgląd: ${total} wpisów w ${this.beats.length} beatach zostanie przeniesionych do wybranej podkolumny.`,
		});

		const grid = createPropertyGrid(bodyEl);
		const slot = createPropertyRow(grid, { icon: 'columns', label: 'Podkolumna docelowa' });
		const select = slot.createEl('select', { cls: 'ff-prop-select' });
		for (const target of this.targets) {
			select.createEl('option', { text: target.label, value: target.slug });
		}
		select.value = this.targets.some(target => target.slug === this.defaultTarget)
			? this.defaultTarget!
			: this.targets[0]?.slug ?? '';

		const sec = createModalSection(bodyEl, 'BEATY OBJĘTE PRZENIESIENIEM', { counter: this.beats.length });
		const list = sec.sectionEl.createDiv('ff-mgr-card-list');
		for (const beat of this.beats) {
			const row = list.createDiv('ff-mgr-compact-row');
			row.createSpan({ cls: 'ff-mgr-compact-k', text: beat.beatName });
			row.createSpan({ cls: 'ff-mgr-compact-v', text: `${beat.entryCount} wpisów` });
		}

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Anuluj', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());
		const runButton = footerActionsEl.createEl('button', {
			text: 'Utwórz kopię i przenieś (Shift+Enter)',
			cls: 'ff-modal-btn mod-cta',
			attr: { type: 'button' },
		});
		runButton.disabled = this.targets.length === 0;
		runFn = async () => {
			if (runButton.disabled) return;
			runButton.disabled = true;
			runButton.textContent = 'Przetwarzanie…';
			try {
				const moved = await this.onConfirm(select.value);
				this.close();
				new Notice(`Przeniesiono wpisy w ${moved} beatach.`);
			} catch (error) {
				new Notice(`Nie udało się przenieść wpisów: ${error instanceof Error ? error.message : String(error)}`);
				runButton.disabled = false;
				runButton.textContent = 'Utwórz kopię i przenieś (Shift+Enter)';
			}
		};
		runButton.addEventListener('click', () => { void runFn(); });
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
