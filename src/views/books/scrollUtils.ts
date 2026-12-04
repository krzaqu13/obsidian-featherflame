/**
 * `containerEl.empty()` w ustawieniach Obsidian potrafi zresetować przewijanie
 * całej zakładki. Przy każdym rebuildie zapisujemy i przywracamy scrollTop
 * najbliższego przewijalnego przodka (zwykle `.vertical-tab-content`).
 */
function findScroller(element: HTMLElement): HTMLElement | null {
	let current: HTMLElement | null = element;
	while (current) {
		const overflow = window.getComputedStyle(current).overflowY;
		if ((overflow === 'auto' || overflow === 'scroll') && current.scrollHeight > current.clientHeight) {
			return current;
		}
		current = current.parentElement;
	}
	return null;
}

export function preserveScroll(element: HTMLElement, rebuild: () => void): void {
	const scroller = findScroller(element);
	const scrollTop = scroller?.scrollTop ?? 0;
	rebuild();
	if (scroller) scroller.scrollTop = scrollTop;
}
