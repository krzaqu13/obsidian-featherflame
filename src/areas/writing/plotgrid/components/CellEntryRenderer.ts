import { setIcon } from 'obsidian';
import {
	DEFAULT_ENTRY_CONFIDENCE,
	weakestConfidence,
	type EntryConfidence,
} from '../../../../models/EntryConfidence';

interface CellEntryOptions {
	onMoreClick?: () => void;
	statuses?: EntryConfidence[];
}

/**
 * Renderuje wpisy wewnątrz komórki tabeli PlotGrid z obsługą ucinania tekstu
 * powyżej 4-5 linii oraz indykatorem z ikonką sugerującą więcej treści.
 */
export function renderCellEntries(
	container: HTMLElement,
	values: string[],
	placeholder: string = '+',
	maxLines: number = 4,
	options: CellEntryOptions = {},
): void {
	if (!values || values.length === 0) {
		container.createSpan({ cls: 'ff-pg-cell-placeholder', text: placeholder });
		return;
	}

	// Kolor komórki nadajemy tylko wtedy, gdy wpisy mają wyraźne oznaczenie.
	const explicitStatuses = (options.statuses ?? []).filter(Boolean);
	if (explicitStatuses.length > 0) {
		const weakest = weakestConfidence(explicitStatuses);
		container.addClass(`is-confidence-${weakest ?? DEFAULT_ENTRY_CONFIDENCE}`);
	}

	const wrap = container.createDiv('ff-pg-cell-entries-wrap');
	let totalLines = 0;
	let hasOverflow = false;
	let renderedCount = 0;

	for (let i = 0; i < values.length; i++) {
		const val = values[i] ?? '';
		// Szacunkowa liczba linii (w komórce ~200px mieści się ok. 30-34 znaków na linię)
		const linesFromLength = Math.max(1, Math.ceil(val.length / 32));
		const newlines = (val.match(/\n/g) || []).length;
		const estimatedLines = linesFromLength + newlines;

		if (totalLines + estimatedLines > maxLines && renderedCount > 0) {
			hasOverflow = true;
			break;
		}

		const explicit = options.statuses?.[i];
		const confidence = explicit ?? DEFAULT_ENTRY_CONFIDENCE;
		const entryEl = wrap.createDiv(`ff-pg-cell-entry is-${confidence}${explicit ? '' : ' is-unset'}`);
		entryEl.textContent = val;
		entryEl.setAttribute('title', explicit
			? `Pewność wpisu: ${confidence}`
			: 'Brak oznaczenia — domyślnie ROBOCZE. Kliknij etykietę w szczegółach, aby ustawić.');

		// Jeśli pojedynczy wpis sam w sobie przekracza limit linii, ucinamy go przez CSS line-clamp
		if (estimatedLines > maxLines) {
			entryEl.addClass('is-clamped');
			hasOverflow = true;
			renderedCount++;
			totalLines += maxLines;
			break;
		}

		totalLines += estimatedLines;
		renderedCount++;
	}

	if (!hasOverflow && renderedCount < values.length) {
		hasOverflow = true;
	}

	if (hasOverflow) {
		const remaining = values.length - renderedCount;
		const indicator = container.createDiv('ff-pg-cell-more-indicator');
		indicator.setAttribute('role', 'button');
		indicator.setAttribute('tabindex', '0');
		const iconEl = indicator.createSpan('ff-pg-cell-more-icon');
		setIcon(iconEl, 'chevrons-down');
		indicator.createSpan({
			cls: 'ff-pg-cell-more-text',
			text: remaining > 0 ? `+${remaining} więcej` : 'więcej…',
		});
		indicator.setAttribute('title', 'Rozwiń tę komórkę ( nad pozostałymi wierszami )');

		indicator.addEventListener('click', (e) => {
			e.stopPropagation();
			options.onMoreClick?.();
		});
		indicator.addEventListener('keydown', (e) => {
			const key = (e as KeyboardEvent).key;
			if (key === 'Enter' || key === ' ') {
				e.preventDefault();
				e.stopPropagation();
				options.onMoreClick?.();
			}
		});
	}
}

/**
 * Wersja z obsługą rozwijania:
 * - klik „więcej" rozwija tylko tę komórkę jako nakładkę nad wierszami,
 * - forceExpand (zaznaczenie kolumny/podkolumny lub beatu) pokazuje całą
 *   zawartość wszystkich komórek w danym obszarze.
 */
export function renderCellEntriesInteractive(
	container: HTMLElement,
	values: string[],
	placeholder: string = '+',
	maxLines: number = 4,
	forceExpand: boolean = false,
	statuses?: EntryConfidence[],
): void {
	const draw = (expanded: boolean): void => {
		container.empty();
		renderCellEntries(container, values, placeholder, expanded ? Number.MAX_SAFE_INTEGER : maxLines, {
			statuses,
			onMoreClick: () => {
				const next = !container.hasClass('is-expanded');
				container.toggleClass('is-expanded', next);
				draw(next);
			},
		});
	};

	if (forceExpand) {
		container.removeClass('is-expanded');
		draw(true);
	} else {
		draw(container.hasClass('is-expanded'));
	}
}
