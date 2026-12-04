import { App, Modal, Notice, setIcon, TFile } from 'obsidian';
import type FeatherFlamePlugin from '../../main';
import { ROLE_DEFS, type RepairPlan } from '../../models/BookConfig';
import { buildFrontmatterDiff, previewFrontmatterAfterFixes } from '../../services/bookSetupLogic';

/**
 * Modal z podglądem frontmattera przed i po poprawkach. Nic nie jest zapisywane
 * bez zatwierdzenia. Kopie zapasowe nie są tworzone — poprawki zapisujemy
 * bezpośrednio w plikach przez `processFrontMatter`.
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

		contentEl.createEl('h2', { text: `Podgląd frontmattera — ${ROLE_DEFS[this.plan.role].label}` });
		contentEl.createEl('p', {
			cls: 'feather-flame-book-setup-muted',
			text: 'Dodajemy brakujący Class i pola wymagane oraz atrybuty oznaczone do dodania przy zapisie książki. Zmiany są zapisywane od razu po zatwierdzeniu. Pliki wymagające decyzji (Class innej klasy) nie są zmieniane.',
		});

		const legend = contentEl.createDiv('feather-flame-fix-preview-legend');
		for (const [kind, label] of [
			['removed', 'usunięte'],
			['added', 'dodane'],
			['used', 'poprawnie przypisane'],
			['unused', 'nieużywane'],
		] as const) {
			legend.createSpan({ cls: `is-${kind}`, text: label });
		}

		if (this.plan.files.length === 0) {
			contentEl.createEl('p', {
				cls: 'feather-flame-book-setup-empty',
				text: 'Brak zmian do pokazania w tej roli.',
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
				attr: { title: 'Uwzględnij ten plik' },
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
				text: `Zmieniane pola: ${changed.join(', ') || 'brak'}`,
			});

			const abstractFile = this.plugin.app.vault.getAbstractFileByPath(file.path);
			const currentFm = abstractFile instanceof TFile
				? { ...(this.plugin.app.metadataCache.getFileCache(abstractFile)?.frontmatter ?? {}) }
				: {};
			const nextFm = previewFrontmatterAfterFixes(currentFm, file.fixes);

			const box = card.createEl('pre', { cls: 'feather-flame-fix-preview-diff' });
			const lines = buildFrontmatterDiff(currentFm, nextFm, this.usedKeys);
			if (lines.length === 0) box.setText('(pusty)');
			for (const line of lines) {
				box.createSpan({ cls: `is-${line.kind}`, text: `${line.text}\n` });
			}
		}

		const actions = contentEl.createDiv('feather-flame-book-setup-actions');

		const cancel = actions.createEl('button', { text: 'Anuluj' });
		cancel.onclick = () => this.close();

		const withoutChanges = actions.createEl('button', {
			text: 'Zapisz książkę bez poprawek',
			cls: 'mod-muted',
		});
		withoutChanges.onclick = () => {
			this.onCreateWithoutChanges();
			this.close();
		};

		const applyButton = actions.createEl('button', {
			text: `Zastosuj poprawki (${this.selected.size})`,
			cls: 'mod-cta',
		});
		applyButton.disabled = this.selected.size === 0;
		applyButton.onclick = async () => {
			applyButton.disabled = true;
			applyButton.setText('Zastosowywanie...');
			try {
				const modified = await this.plugin.bookConfigService.applyFixes(this.plan, Array.from(this.selected));
				new Notice(`Poprawiono ${modified} plików.`);
				this.onApplied();
				this.close();
			} catch (error) {
				new Notice(`Błąd poprawek: ${error instanceof Error ? error.message : String(error)}`);
				applyButton.disabled = false;
				applyButton.setText(`Zastosuj poprawki (${this.selected.size})`);
			}
		};
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
