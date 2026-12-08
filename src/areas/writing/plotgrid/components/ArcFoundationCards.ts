import type { Arc } from '../../../../models/Arc';
import type { EditableFieldType } from './EditableFieldRow';

export interface ArcFoundationField {
	key: keyof Arc;
	label: string;
	fallback: string;
}

const FOUNDATION_FIELDS: ArcFoundationField[] = [
	{ key: 'ghost', label: 'ghost', fallback: 'brak' },
	{ key: 'lie', label: 'lie', fallback: 'brak' },
	{ key: 'truth', label: 'truth', fallback: 'jeszcze niezdefiniowane' },
	{ key: 'want', label: 'want', fallback: 'brak' },
	{ key: 'need', label: 'need', fallback: 'brak' },
	{ key: 'flaws', label: 'flaws', fallback: 'brak' },
	{ key: 'handicaps', label: 'handicaps', fallback: 'brak' },
	{ key: 'limitations', label: 'limitations', fallback: 'brak' },
];

export type FoundationSaveHandler = (
	filePath: string,
	key: string,
	rawValue: string,
	type: EditableFieldType,
) => Promise<void>;

/**
 * Renderuje siatkę 8 kart fundamentu postaci (ghost, lie, truth, want, need, flaws, handicaps, limitations)
 * na samej górze widoku Arcs. Gdy przekazano `onSaveField`, karty pozwalają na edycję w miejscu.
 */
export function renderArcFoundationCards(
	container: HTMLElement,
	arc: Arc,
	onSaveField?: FoundationSaveHandler,
): HTMLElement {
	const grid = container.createDiv('ff-pg-arc-foundation-grid');
	const editable = Boolean(arc.filePath && onSaveField);

	for (const field of FOUNDATION_FIELDS) {
		const rawVal = arc[field.key];
		let current = typeof rawVal === 'string' && rawVal.trim() ? rawVal.trim() : '';

		const card = grid.createDiv(`ff-pg-arc-foundation-card${editable ? ' is-editable' : ''}`);
		card.createDiv({ cls: 'ff-pg-arc-card-label', text: field.label });
		const valueEl = card.createDiv('ff-pg-arc-card-value');

		const renderDisplay = (): void => {
			valueEl.empty();
			const isFallback = !current;
			valueEl.className = `ff-pg-arc-card-value${isFallback ? ' is-empty' : ''}`;
			valueEl.textContent = current || field.fallback;
			card.removeClass('is-editing');
			if (!editable) return;

			card.setAttribute('title', `${current || field.fallback}\nKliknij, aby edytować`);
			card.onclick = (e: MouseEvent) => {
				e.stopPropagation();
				renderEditor();
			};
		};

		const renderEditor = (): void => {
			card.onclick = null;
			card.removeAttribute('title');
			card.addClass('is-editing');
			valueEl.empty();
			valueEl.className = 'ff-pg-arc-card-value';

			const area = valueEl.createEl('textarea', {
				cls: 'ff-pg-arc-card-editor',
				attr: { rows: '3' },
			});
			area.value = current;

			let finished = false;
			const commit = async (): Promise<void> => {
				if (finished) return;
				finished = true;
				const next = area.value.trim();
				if (next !== current && onSaveField && arc.filePath) {
					current = next;
					await onSaveField(arc.filePath, String(field.key), next, 'textarea');
				} else {
					renderDisplay();
				}
			};

			area.addEventListener('blur', () => { void commit(); });
			area.addEventListener('keydown', (e: KeyboardEvent) => {
				if (e.key === 'Escape') {
					e.preventDefault();
					finished = true;
					renderDisplay();
				} else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
					e.preventDefault();
					area.blur();
				}
			});
			area.focus();
		};

		renderDisplay();
	}

	return grid;
}
