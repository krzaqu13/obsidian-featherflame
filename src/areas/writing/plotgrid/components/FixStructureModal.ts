import { App, Modal, Notice } from 'obsidian';
import type { PlotGridMigrationPlan } from '../../../../services/plotGridMigrationLogic';
import type { PlotGridMigrationReport } from '../../../../services/plotGridMigrationService';

export class FixStructureModal extends Modal {
	private readonly aspectChoices = new Map<string, HTMLSelectElement>();

	constructor(
		app: App,
		private readonly plan: PlotGridMigrationPlan,
		private readonly onConfirmExecute: (
			arcAspectActions: Record<string, 'keep' | 'aspects'>,
		) => Promise<PlotGridMigrationReport>,
	) {
		super(app);
	}

	onOpen(): void {
		this.renderPreview();
	}

	private renderPreview(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: 'Napraw strukturę PlotGrid' });

		const s = this.plan.summary;
		if (s.alreadyClean) {
			contentEl.createEl('p', {
				text: 'Wszystkie beaty i pliki kolumn korzystają już z aktualnego formatu sekcji. Brak zmian do wykonania.',
			});
			if (this.plan.unrecognizedKeys.length > 0) {
				this.renderUnrecognizedList(contentEl);
			}
			const actions = contentEl.createDiv('ff-pg-create-modal-actions');
			actions.createEl('button', { text: 'Zamknij', cls: 'mod-cta' })
				.addEventListener('click', () => this.close());
			return;
		}

		contentEl.createEl('p', {
			cls: 'ff-pg-create-modal-desc',
			text: 'Migracja przeniesie wpisy komórek i statusy z frontmattera do sekcji w treści beatów oraz zapisze podkolumny w formacie „slug | Nazwa”. Przed zmianami powstanie kopia zapasowa w .feather-flame/backups/.',
		});

		const stats = contentEl.createEl('ul', { cls: 'ff-pg-migration-stats' });
		stats.createEl('li', { text: `Beaty do migracji: ${s.affectedBeats}` });
		stats.createEl('li', { text: `Wpisy komórek do przeniesienia: ${s.totalEntries}` });
		stats.createEl('li', { text: `Pliki kolumn do ujednolicenia (slug | Nazwa): ${s.affectedColumns}` });
		if (s.orphanedStatusKeys > 0) {
			stats.createEl('li', { text: `Osierocone pola *_stan do usunięcia: ${s.orphanedStatusKeys}` });
		}
		if (s.unassignedEntries > 0) {
			stats.createEl('li', {
				text: `Wpisy bez podkolumny w kolumnach z podkolumnami: ${s.unassignedEntries} (widoczne w kolumnie „(bez podkolumny)”)`,
			});
		}
		if (this.plan.legacyArcAspects.length > 0) {
			stats.createEl('li', {
				text: `Łuki z definicjami bez jawnych podkolumn: ${this.plan.legacyArcAspects.length}`,
			});
			const section = contentEl.createDiv('ff-pg-migration-aspects');
			section.createEl('h3', { text: 'Aspekty łuków a podkolumny' });
			section.createEl('p', {
				text: 'Stare pliki traktowały definicje jako podkolumny. Wybierz, czy zachować ten układ, czy pozostawić definicje wyłącznie jako aspekty.',
			});
			for (const candidate of this.plan.legacyArcAspects) {
				const row = section.createDiv('ff-pg-migration-aspect-row');
				row.createDiv({
					text: `${candidate.label}: dotąd ${candidate.definitionNames.length} definicji jako podkolumny`,
				});
				const choice = row.createEl('select');
				choice.createEl('option', {
					text: 'Zachowaj jako podkolumny',
					attr: { value: 'keep' },
				});
				choice.createEl('option', {
					text: 'Zostaw jako aspekty',
					attr: { value: 'aspects' },
				});
				choice.value = candidate.defaultAction;
				if (candidate.hasEntries) {
					row.createDiv({
						cls: 'ff-pg-create-modal-desc',
						text: 'W beatach są wpisy w tych sekcjach. Przy wyborze „Zostaw jako aspekty” pozostaną w plikach beatów, ale nie będą widoczne jako podkolumny.',
					});
				}
				this.aspectChoices.set(candidate.filePath, choice);
			}
		}
		if (this.plan.mappedCellPolesToDrop.length > 0) {
			stats.createEl('li', {
				text: `Jednorazowy import z mapowania pól książki: ${this.plan.mappedCellPolesToDrop.join(', ')}`,
			});
		}

		if (this.plan.unrecognizedKeys.length > 0) {
			this.renderUnrecognizedList(contentEl);
		}

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		actions.createEl('button', { text: 'Anuluj' })
			.addEventListener('click', () => this.close());

		const runBtn = actions.createEl('button', {
			text: 'Utwórz kopię i napraw strukturę',
			cls: 'mod-cta',
		});
		runBtn.addEventListener('click', async () => {
			runBtn.disabled = true;
			runBtn.textContent = 'Przetwarzanie…';
			try {
				const arcAspectActions = Object.fromEntries(
					Array.from(this.aspectChoices, ([filePath, select]) => [
						filePath,
						select.value as 'keep' | 'aspects',
					]),
				);
				const report = await this.onConfirmExecute(arcAspectActions);
				this.renderReport(report);
			} catch (error) {
				new Notice(`Błąd migracji: ${error instanceof Error ? error.message : String(error)}`);
				runBtn.disabled = false;
				runBtn.textContent = 'Utwórz kopię i napraw strukturę';
			}
		});
	}

	private renderUnrecognizedList(container: HTMLElement): void {
		container.createEl('p', {
			cls: 'ff-pg-create-modal-desc',
			text: `Nierozpoznane klucze (${this.plan.unrecognizedKeys.length}) — pozostaną nietknięte we frontmatterze:`,
		});
		const list = container.createEl('ul', { cls: 'ff-pg-migration-unrecognized' });
		for (const item of this.plan.unrecognizedKeys.slice(0, 15)) {
			list.createEl('li', { text: `${item.beatName}: ${item.key}` });
		}
		if (this.plan.unrecognizedKeys.length > 15) {
			list.createEl('li', { text: `…i jeszcze ${this.plan.unrecognizedKeys.length - 15}` });
		}
	}

	private renderReport(report: PlotGridMigrationReport): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl('h2', { text: 'Migracja zakończona' });

		const list = contentEl.createEl('ul', { cls: 'ff-pg-migration-stats' });
		list.createEl('li', { text: `Zmigrowane beaty: ${report.migratedBeats}` });
		list.createEl('li', { text: `Przeniesione wpisy: ${report.migratedEntries}` });
		list.createEl('li', { text: `Zaktualizowane kolumny: ${report.updatedColumns}` });
		list.createEl('li', { text: `Usunięte osierocone *_stan: ${report.removedOrphanStatuses}` });
		list.createEl('li', { text: `Utworzone kopie zapasowe: ${report.backupsCreated}` });
		if (report.unrecognizedKeysCount > 0) {
			list.createEl('li', { text: `Klucze nierozpoznane (nietknięte): ${report.unrecognizedKeysCount}` });
		}

		const actions = contentEl.createDiv('ff-pg-create-modal-actions');
		actions.createEl('button', { text: 'Zamknij', cls: 'mod-cta' })
			.addEventListener('click', () => this.close());
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
