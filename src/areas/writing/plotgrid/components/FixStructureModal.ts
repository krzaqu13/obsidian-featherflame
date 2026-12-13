import { App, Modal, Notice } from 'obsidian';
import type { PlotGridMigrationPlan } from '../../../../services/plotGridMigrationLogic';
import type { PlotGridMigrationReport } from '../../../../services/plotGridMigrationService';
import { buildModalShell, createModalSection, createPropertyGrid, createPropertyRow } from './ModalShell';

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
		const s = this.plan.summary;
		let runFn = async (): Promise<void> => {};
		const shell = buildModalShell(this, {
			width: 'min(760px, 94vw)',
			icon: 'wrench',
			contextLabel: 'Napraw strukturę PlotGrid',
			managerHeader: {
				eyebrow: 'PLOTGRID · MIGRACJA',
				title: 'Napraw strukturę PlotGrid',
			},
			footerStatus: s.alreadyClean ? 'Struktura aktualna' : 'Przed zmianami powstanie kopia zapasowa',
			onPrimaryShortcut: s.alreadyClean ? undefined : () => { void runFn(); },
		});

		const { bodyEl, footerActionsEl } = shell;

		if (s.alreadyClean) {
			bodyEl.createDiv({
				cls: 'ff-modal-hint-box',
				text: 'Wszystkie beaty i pliki kolumn korzystają już z aktualnego formatu sekcji. Brak zmian do wykonania.',
			});
			if (this.plan.unrecognizedKeys.length > 0) {
				this.renderUnrecognizedList(bodyEl);
			}
			footerActionsEl.createEl('button', { cls: 'ff-modal-btn mod-cta', text: 'Zamknij', attr: { type: 'button' } })
				.addEventListener('click', () => this.close());
			return;
		}

		bodyEl.createDiv({
			cls: 'ff-modal-hint-box',
			text: 'Migracja przeniesie wpisy komórek i statusy z frontmattera do sekcji w treści beatów oraz zapisze podkolumny w formacie „slug | Nazwa”. Przed zmianami powstanie kopia zapasowa w .feather-flame/backups/.',
		});

		const stats = bodyEl.createDiv('ff-mgr-stats');
		const addStat = (label: string, val: number | string, accent = false): void => {
			const pill = stats.createSpan({ cls: `ff-mgr-stat-pill${accent ? ' is-accent' : ''}` });
			pill.createSpan({ cls: 'ff-mgr-stat-label', text: label });
			pill.createSpan({ cls: 'ff-mgr-stat-val', text: String(val) });
		};
		addStat('Beaty do migracji', s.affectedBeats, s.affectedBeats > 0);
		addStat('Wpisy do przeniesienia', s.totalEntries);
		addStat('Pliki kolumn', s.affectedColumns);
		if (s.orphanedStatusKeys > 0) addStat('Osierocone *_stan', s.orphanedStatusKeys);
		if (s.unassignedEntries > 0) addStat('Wpisy bez podkolumny', s.unassignedEntries);

		if (this.plan.legacyArcAspects.length > 0) {
			const sec = createModalSection(bodyEl, 'ASPEKTY ŁUKÓW A PODKOLUMNY', {
				counter: this.plan.legacyArcAspects.length,
			});
			sec.sectionEl.createDiv({
				cls: 'ff-modal-hint-box',
				text: 'Stare pliki traktowały definicje jako podkolumny. Wybierz, czy zachować ten układ, czy pozostawić definicje wyłącznie jako aspekty.',
			});
			const grid = createPropertyGrid(sec.sectionEl);
			for (const candidate of this.plan.legacyArcAspects) {
				const slot = createPropertyRow(grid, {
					icon: 'columns',
					label: candidate.label,
					hint: `${candidate.definitionNames.length} definicji${candidate.hasEntries ? ' (zawiera wpisy)' : ''}`,
				});
				const choice = slot.createEl('select', { cls: 'ff-prop-select' });
				choice.createEl('option', { text: 'Zachowaj jako podkolumny', attr: { value: 'keep' } });
				choice.createEl('option', { text: 'Zostaw jako aspekty', attr: { value: 'aspects' } });
				choice.value = candidate.defaultAction;
				this.aspectChoices.set(candidate.filePath, choice);
			}
		}

		if (this.plan.mappedCellPolesToDrop.length > 0) {
			const sec = createModalSection(bodyEl, 'JEDNORAZOWY IMPORT Z MAPOWANIA');
			sec.sectionEl.createDiv({
				cls: 'ff-modal-hint-box',
				text: this.plan.mappedCellPolesToDrop.join(', '),
			});
		}

		if (this.plan.unrecognizedKeys.length > 0) {
			this.renderUnrecognizedList(bodyEl);
		}

		footerActionsEl.createEl('button', { cls: 'ff-modal-btn', text: 'Anuluj', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());

		const runBtn = footerActionsEl.createEl('button', {
			text: 'Utwórz kopię i napraw (Shift+Enter)',
			cls: 'ff-modal-btn mod-cta',
			attr: { type: 'button' },
		});
		runFn = async () => {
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
				runBtn.textContent = 'Utwórz kopię i napraw (Shift+Enter)';
			}
		};
		runBtn.addEventListener('click', () => { void runFn(); });
	}

	private renderUnrecognizedList(container: HTMLElement): void {
		const sec = createModalSection(container, 'NIEROZPOZNANE KLUCZE (NIETKNIĘTE)', {
			counter: this.plan.unrecognizedKeys.length,
		});
		const list = sec.sectionEl.createDiv('ff-mgr-card-list');
		for (const item of this.plan.unrecognizedKeys.slice(0, 15)) {
			const row = list.createDiv('ff-mgr-compact-row');
			row.createSpan({ cls: 'ff-mgr-compact-k', text: item.beatName });
			row.createSpan({ cls: 'ff-mgr-compact-v', text: item.key });
		}
		if (this.plan.unrecognizedKeys.length > 15) {
			list.createDiv({
				cls: 'ff-modal-hint-box',
				text: `…i jeszcze ${this.plan.unrecognizedKeys.length - 15} kluczy.`,
			});
		}
	}

	private renderReport(report: PlotGridMigrationReport): void {
		const shell = buildModalShell(this, {
			width: 'min(640px, 92vw)',
			icon: 'check-circle-2',
			contextLabel: 'Migracja zakończona',
			managerHeader: {
				eyebrow: 'PLOTGRID · RAPORT',
				title: 'Migracja zakończona pomyślnie',
			},
		});

		const stats = shell.bodyEl.createDiv('ff-mgr-stats');
		const addStat = (label: string, val: number): void => {
			const pill = stats.createSpan({ cls: 'ff-mgr-stat-pill is-accent' });
			pill.createSpan({ cls: 'ff-mgr-stat-label', text: label });
			pill.createSpan({ cls: 'ff-mgr-stat-val', text: String(val) });
		};
		addStat('Zmigrowane beaty', report.migratedBeats);
		addStat('Przeniesione wpisy', report.migratedEntries);
		addStat('Zaktualizowane kolumny', report.updatedColumns);
		addStat('Usunięte *_stan', report.removedOrphanStatuses);
		addStat('Kopie zapasowe', report.backupsCreated);
		if (report.unrecognizedKeysCount > 0) addStat('Nierozpoznane', report.unrecognizedKeysCount);

		shell.footerActionsEl.createEl('button', { cls: 'ff-modal-btn mod-cta', text: 'Zamknij', attr: { type: 'button' } })
			.addEventListener('click', () => this.close());
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
