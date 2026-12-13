import { App, Modal } from 'obsidian';
import type { PlotGridState, PlotGridSelection } from '../state/PlotGridState';
import { renderPlotGridDrawer, type PlotGridDrawerCallbacks } from '../drawer/PlotGridDrawer';
import { subcolumnLabelFor } from '../../../../services/PlotGridReader';

export interface QuickEditModalOptions {
	state: PlotGridState;
	callbacks: PlotGridDrawerCallbacks;
	/** Ustawia zaznaczenie przed otwarciem (np. z menu kolumny). */
	selection?: PlotGridSelection;
}

/**
 * Wyskakujący edytor szczegółów komórki / kolumny / beatu / sceny / sekretu / postaci.
 * Używa tych samych rendererów co prawy drawer — edycja zapisuje się od razu,
 * a główny widok nie musi być przebudowywany przy każdej zmianie zaznaczenia.
 */
export class QuickEditModal extends Modal {
	private readonly options: QuickEditModalOptions;

	constructor(app: App, options: QuickEditModalOptions) {
		super(app);
		this.options = options;
	}

	onOpen(): void {
		const { contentEl } = this;
		this.modalEl.addClass('ff-pg-quick-edit-modal');
		this.modalEl.style.width = 'min(1000px, 95vw)';
		contentEl.empty();
		contentEl.addClass('ff-pg-create-modal');

		if (this.options.selection) {
			this.options.state.selection = this.options.selection;
			this.options.state.drawerMode = this.options.selection.kind === 'column' ? 'column' : 'cell';
			this.options.state.drawerOpen = true;
		}

		this.titleEl.setText(this.describeSelection());
		contentEl.createDiv({
			cls: 'ff-pg-create-modal-desc',
			text: 'Zmiany zapisują się od razu w plikach książki. Zamknij okno, aby wrócić do siatki.',
		});

		const callbacks: PlotGridDrawerCallbacks = {
			...this.options.callbacks,
			// Przycisk „zamknij" w headerze drawera zamyka okno, nie czyści zaznaczenia.
			onClose: () => this.close(),
		};
		renderPlotGridDrawer(contentEl, this.app, this.options.state, callbacks);
	}

	private describeSelection(): string {
		const selection = this.options.state.selection;
		if (!selection) return 'Szczegóły PlotGrid';

		switch (selection.kind) {
			case 'cell': {
				const beat = this.options.state.data.beats.find(b => b.filePath === selection.beatFilePath);
				const col = this.options.state.findGridCol(selection.colId);
				const sub = selection.sub && col
					? (subcolumnLabelFor(col.source, selection.sub) ?? selection.sub)
					: '';
				return `Komórka · ${beat?.name ?? ''}${col ? ` · ${col.source.nazwa}` : ''}${sub ? ` · ${sub}` : ''}`;
			}
			case 'column': {
				const col = this.options.state.findGridCol(selection.colId);
				return col?.source.nazwa ?? 'Kolumna';
			}
			case 'beat': {
				const beat = this.options.state.data.beats.find(b => b.filePath === selection.beatFilePath);
				return beat?.name ?? 'Beat';
			}
			case 'scene': {
				const scene = this.options.state.data.scenes.find(s => s.filePath === selection.sceneFilePath);
				return scene?.title ?? 'Scena';
			}
			case 'secret': {
				const secret = this.options.state.data.secrets.find(s => s.id === selection.secretId);
				return secret?.tytul ?? secret?.id ?? 'Sekret';
			}
			case 'character': {
				const character = this.options.state.data.characters.find(c => c.filePath === selection.characterFilePath);
				return character?.name ?? 'Postać';
			}
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
