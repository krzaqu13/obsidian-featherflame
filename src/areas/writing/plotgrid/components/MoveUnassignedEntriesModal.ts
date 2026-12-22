import { App, Modal, Notice } from 'obsidian';
import { plural } from '../../../../i18n';
import { buildModalShell, createModalSection } from '../../../../ui/modalShell';
import { createPropertyGrid, createPropertyRow } from '../../../../ui/propertyGrid';
import { renderStyledSelect } from '../../../../ui/select';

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
			contextLabel: 'Move unassigned entries',
			subLabel: `${total} ${plural(total, 'entry')}`,
			footerStatus: 'A backup will be created before saving',
			onPrimaryShortcut: () => { void runFn(); },
		});

		const { bodyEl, footerActionsEl } = shell;
		bodyEl.createDiv({
			cls: 'ff-modal-hint-box',
			text: `Preview: ${total} ${plural(total, 'entry')} across ${this.beats.length} ${plural(this.beats.length, 'beat')} will be moved to the selected subcolumn.`,
		});

		const grid = createPropertyGrid(bodyEl);
		const slot = createPropertyRow(grid, { icon: 'columns', label: 'Target subcolumn' });
		const initialTarget = this.targets.some(target => target.slug === this.defaultTarget)
			? this.defaultTarget!
			: this.targets[0]?.slug ?? '';
		const select = renderStyledSelect(slot, {
			value: initialTarget,
			fullWidth: true,
			choices: this.targets.map(t => ({ value: t.slug, label: t.label })),
		});

		const sec = createModalSection(bodyEl, 'BEATS AFFECTED', { counter: this.beats.length });
		const list = sec.sectionEl.createDiv('ff-mgr-card-list');
		for (const beat of this.beats) {
			const row = list.createDiv('ff-mgr-compact-row');
			row.createSpan({ cls: 'ff-mgr-compact-k', text: beat.beatName });
			row.createSpan({ cls: 'ff-mgr-compact-v', text: `${beat.entryCount} ${plural(beat.entryCount, 'entry')}` });
		}

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Cancel', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());
		const runButton = footerActionsEl.createEl('button', {
			text: 'Backup & move (Shift+Enter)',
			cls: 'ff-modal-btn mod-cta',
			attr: { type: 'button' },
		});
		runButton.disabled = this.targets.length === 0;
		runFn = async () => {
			if (runButton.disabled) return;
			runButton.disabled = true;
			runButton.textContent = 'Processing…';
			try {
				const moved = await this.onConfirm(select.getValue());
				this.close();
				new Notice(`Moved entries in ${moved} ${plural(moved, 'beat')}.`);
			} catch (error) {
				new Notice(`Failed to move entries: ${error instanceof Error ? error.message : String(error)}`);
				runButton.disabled = false;
				runButton.textContent = 'Backup & move (Shift+Enter)';
			}
		};
		runButton.addEventListener('click', () => { void runFn(); });
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
