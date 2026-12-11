import { setIcon } from 'obsidian';
import {
	DEFAULT_ENTRY_CONFIDENCE,
	weakestConfidence,
	type EntryConfidence,
} from '../../../../models/EntryConfidence';

interface CellEntryOptions {
	onMoreClick?: () => void;
	onEntryClick?: (index: number) => void;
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

	const weakest = weakestConfidence(options.statuses ?? []);
	container.addClass(`is-confidence-${weakest ?? DEFAULT_ENTRY_CONFIDENCE}`);

	const wrap = container.createDiv('ff-pg-cell-entries-wrap');
	const entries: HTMLElement[] = [];
	for (let i = 0; i < values.length; i++) {
		const val = values[i] ?? '';
		const confidence = options.statuses?.[i] ?? DEFAULT_ENTRY_CONFIDENCE;
		const entryEl = wrap.createDiv(`ff-pg-cell-entry is-${confidence}`);
		entryEl.textContent = val;
		entryEl.setAttribute('title', `Pewność wpisu: ${confidence}`);
		entries.push(entryEl);
		options.onEntryClick && entryEl.addEventListener('click', (event) => {
			event.stopPropagation();
			options.onEntryClick?.(i);
		});
	}

	if (maxLines === Number.MAX_SAFE_INTEGER) return;

	requestAnimationFrame(() => {
		if (!wrap.isConnected) return;

		let linesLeft = maxLines;
		let remaining = 0;
		let hasOverflow = false;

		for (let index = 0; index < entries.length; index++) {
			const entry = entries[index]!;
			const range = document.createRange();
			range.selectNodeContents(entry);
			const rects = Array.from(range.getClientRects());
			const measuredLines = rects.length > 0
				? new Set(rects.map(rect => Math.round(rect.top * 10) / 10)).size
				: 0;
			const fontSize = Number.parseFloat(getComputedStyle(entry).fontSize) || 12;
			const width = entry.clientWidth || wrap.clientWidth || container.clientWidth;
			const charsPerLine = width > 0
				? Math.max(1, Math.floor(width / (fontSize * 0.55)))
				: 24;
			const estimatedLines = (entry.textContent ?? '').split('\n').reduce(
				(total, line) => total + Math.max(1, Math.ceil(line.length / charsPerLine)),
				0,
			);
			const lineCount = Math.max(measuredLines, estimatedLines);

			if (linesLeft <= 0) {
				hasOverflow = true;
				remaining = entries.length - index;
				entry.remove();
				continue;
			}

			if (lineCount > linesLeft) {
				entry.addClass('is-clamped');
				entry.style.webkitLineClamp = String(linesLeft);
				linesLeft = 0;
				hasOverflow = true;
				remaining = entries.length - index - 1;
				for (const overflowEntry of entries.slice(index + 1)) overflowEntry.remove();
				break;
			}

			linesLeft -= lineCount;
		}

		if (!hasOverflow) return;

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

		const expand = (event: Event): void => {
			event.stopPropagation();
			options.onMoreClick?.();
		};
		indicator.addEventListener('click', expand);
		indicator.addEventListener('keydown', (event: KeyboardEvent) => {
			if (event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				expand(event);
			}
		});
	});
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
	onEntryClick?: (index: number) => void,
): void {
	container.addClass('ff-pg-cell-expandable');
	const draw = (expanded: boolean): void => {
		container.empty();
		renderCellEntries(container, values, placeholder, expanded ? Number.MAX_SAFE_INTEGER : maxLines, {
			statuses,
			onEntryClick,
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
