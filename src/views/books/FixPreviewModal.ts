import { App, Modal, Notice, setIcon, TFile } from 'obsidian';
import type FeatherFlamePlugin from '../../main';
import { plural } from '../../i18n';
import { ROLE_DEFS, type RepairPlan } from '../../models/BookConfig';
import { buildFrontmatterDiff, previewFrontmatterAfterFixes } from '../../services/bookSetupLogic';

/**
 * Modal previewing frontmatter before and after fixes. Nothing is saved
 * until confirmed. No backups are created — fixes are written directly to
 * files via `processFrontMatter`.
 */
export class FixPreviewModal extends Modal {
	private readonly plugin: FeatherFlamePlugin;
	private readonly plan: RepairPlan;
	private readonly usedKeys: Set<string>;
	private readonly onApplied: () => void;
	private readonly onCreateWithoutChanges: () => void;
	private readonly selected: Set<string>;

	constructor(
		app: App,
		plugin: FeatherFlamePlugin,
		plan: RepairPlan,
		usedKeys: Set<string>,
		onApplied: () => void,
		onCreateWithoutChanges: () => void,
	) {
		super(app);
		this.plugin = plugin;
		this.plan = plan;
		this.usedKeys = usedKeys;
		this.onApplied = onApplied;
		this.onCreateWithoutChanges = onCreateWithoutChanges;
		this.selected = new Set(plan.files.map(file => file.path));
	}

	onOpen(): void {
		this.render();
	}

	private render(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('feather-flame-book-setup-fix-modal');

		contentEl.createEl('h2', { text: `Frontmatter preview — ${ROLE_DEFS[this.plan.role].label}` });
		contentEl.createEl('p', {
			cls: 'feather-flame-book-setup-muted',
			text: 'Adds missing Class and required fields plus attributes marked for creation on book save. Changes are saved immediately upon confirmation. Files needing a decision (Class of another role) are left untouched.',
		});

		const legend = contentEl.createDiv('feather-flame-fix-preview-legend');
		for (const [kind, label] of [
			['removed', 'removed'],
			['added', 'added'],
			['used', 'mapped'],
			['unused', 'unused'],
		] as const) {
			legend.createSpan({ cls: `is-${kind}`, text: label });
		}

		if (this.plan.files.length === 0) {
			contentEl.createEl('p', {
				cls: 'feather-flame-book-setup-empty',
				text: 'No changes to show for this role.',
			});
		}

		const list = contentEl.createDiv('feather-flame-fix-preview-list');
		for (const file of this.plan.files) {
			const card = list.createDiv('feather-flame-book-setup-fix-file');

			const header = card.createDiv('feather-flame-book-setup-fix-file-header');
			const label = header.createDiv('feather-flame-book-setup-fix-file-label');
			setIcon(label.createSpan('feather-flame-book-setup-fix-icon'), 'file-plus-2');
			label.createEl('span', { text: file.path });

			const checkbox = header.createEl('input', {
				type: 'checkbox',
				cls: 'feather-flame-book-setup-fix-checkbox',
				attr: { title: 'Include this file' },
			});
			checkbox.checked = this.selected.has(file.path);
			checkbox.onchange = () => {
				if (checkbox.checked) {
					this.selected.add(file.path);
				} else {
					this.selected.delete(file.path);
				}
				applyButton.disabled = this.selected.size === 0;
			};

			const changed = [...new Set(file.fixes.map(fix =>
				fix.kind === 'rename-field' ? `${fix.from} → ${fix.to}` : fix.key,
			))];
			card.createSpan({
				cls: 'feather-flame-fix-preview-changed',
				text: `Changed fields: ${changed.join(', ') || 'none'}`,
			});

			const abstractFile = this.plugin.app.vault.getAbstractFileByPath(file.path);
			const currentFm = abstractFile instanceof TFile
				? { ...(this.plugin.app.metadataCache.getFileCache(abstractFile)?.frontmatter ?? {}) }
				: {};
			const nextFm = previewFrontmatterAfterFixes(currentFm, file.fixes);

			const box = card.createEl('pre', { cls: 'feather-flame-fix-preview-diff' });
			const lines = buildFrontmatterDiff(currentFm, nextFm, this.usedKeys);
			if (lines.length === 0) box.setText('(empty)');
			for (const line of lines) {
				box.createSpan({ cls: `is-${line.kind}`, text: `${line.text}\n` });
			}
		}

		const actions = contentEl.createDiv('feather-flame-book-setup-actions');

		const cancel = actions.createEl('button', { text: 'Cancel' });
		cancel.onclick = () => this.close();

		const withoutChanges = actions.createEl('button', {
			text: 'Save book without fixes',
			cls: 'mod-muted',
		});
		withoutChanges.onclick = () => {
			this.onCreateWithoutChanges();
			this.close();
		};

		const applyButton = actions.createEl('button', {
			text: `Apply fixes (${this.selected.size})`,
			cls: 'mod-cta',
		});
		applyButton.disabled = this.selected.size === 0;
		applyButton.onclick = async () => {
			applyButton.disabled = true;
			applyButton.setText('Applying...');
			try {
				const modified = await this.plugin.bookConfigService.applyFixes(this.plan, Array.from(this.selected));
				new Notice(`Fixed ${modified} ${plural(modified, 'file')}.`);
				this.onApplied();
				this.close();
			} catch (error) {
				new Notice(`Fix error: ${error instanceof Error ? error.message : String(error)}`);
				applyButton.disabled = false;
				applyButton.setText(`Apply fixes (${this.selected.size})`);
			}
		};
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
