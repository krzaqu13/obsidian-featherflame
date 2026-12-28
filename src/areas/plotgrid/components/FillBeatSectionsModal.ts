import { App, Modal, Notice } from 'obsidian';
import { plural } from '../../../i18n';
import { createButton } from '../../../ui/button';
import { buildModalShell, createModalSection } from '../../../ui/modalShell';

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
			contextLabel: 'Fill missing beat sections',
			subLabel: `${sectionCount} ${plural(sectionCount, 'missing section')}`,
			footerStatus: 'A backup will be created before saving',
			onPrimaryShortcut: () => { void runFn(); },
		});

		const { bodyEl, footerActionsEl } = shell;
		bodyEl.createDiv({
			cls: 'ff-modal-hint-box',
			text: `${sectionCount} ${plural(sectionCount, 'empty section')} will be added across ${this.targets.length} ${plural(this.targets.length, 'beat')}. A backup will be created before saving.`,
		});

		const sec = createModalSection(bodyEl, 'BEATS TO FILL', { counter: this.targets.length });
		const list = sec.sectionEl.createDiv('ff-mgr-card-list');
		for (const target of this.targets) {
			const row = list.createDiv('ff-mgr-compact-row');
			row.createSpan({ cls: 'ff-mgr-compact-k', text: target.beatName });
			row.createSpan({ cls: 'ff-mgr-compact-v', text: `${target.missingSections} ${plural(target.missingSections, 'section')}` });
		}

		createButton(footerActionsEl, 'modal', {
			text: 'Cancel',
			onClick: () => this.close(),
		});
		const runButton = createButton(footerActionsEl, 'modal', {
			text: 'Backup & fill (Shift+Enter)',
			variant: 'cta',
		});
		runFn = async () => {
			runButton.disabled = true;
			runButton.textContent = 'Processing…';
			try {
				const updated = await this.onConfirm();
				const doneShell = buildModalShell(this, {
					width: 'min(480px, 90vw)',
					icon: 'check-circle-2',
					contextLabel: 'Fill complete',
				});
				doneShell.bodyEl.createDiv({
					cls: 'ff-modal-hint-box',
					text: `Updated ${updated} ${plural(updated, 'beat')}.`,
				});
				createButton(doneShell.footerActionsEl, 'modal', {
					text: 'Close',
					variant: 'cta',
					onClick: () => this.close(),
				});
			} catch (error) {
				new Notice(`Failed to fill sections: ${error instanceof Error ? error.message : String(error)}`);
				runButton.disabled = false;
				runButton.textContent = 'Backup & fill (Shift+Enter)';
			}
		};
		runButton.addEventListener('click', () => { void runFn(); });
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
