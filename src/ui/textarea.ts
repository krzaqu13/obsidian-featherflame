/**
 * Edytor wielolinijkowy w stylu sekcji OPIS ze zrzutu 1 — bez zbędnej ramki w spoczynku,
 * wyraźny fokus i auto-zapis po opuszczeniu pola lub Ctrl/Cmd+Enter.
 */
export function renderNarrativeTextarea(
	container: HTMLElement,
	options: {
		value?: string;
		placeholder?: string;
		rows?: number;
		readOnly?: boolean;
		onSave: (nextValue: string) => Promise<void> | void;
	},
): HTMLTextAreaElement {
	const initial = options.value ?? '';
	let saved = initial;

	const area = container.createEl('textarea', {
		cls: `ff-modal-narrative-area${!initial ? ' is-empty' : ''}`,
		attr: {
			rows: String(options.rows ?? 3),
			placeholder: options.placeholder ?? 'Add description…',
		},
	});
	area.value = initial;
	if (options.readOnly) {
		area.readOnly = true;
		return area;
	}

	const autoSize = (): void => {
		area.style.height = 'auto';
		area.style.height = `${Math.max(area.scrollHeight, (options.rows ?? 3) * 20 + 12)}px`;
	};
	requestAnimationFrame(autoSize);

	const commit = async (): Promise<void> => {
		const next = area.value.trim();
		area.toggleClass('is-empty', !next);
		if (next === saved.trim()) return;
		await options.onSave(next);
		saved = next;
	};

	area.addEventListener('input', () => {
		autoSize();
		area.toggleClass('is-empty', !area.value.trim());
	});
	area.addEventListener('blur', () => {
		void commit();
	});
	area.addEventListener('keydown', (e) => {
		if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
			e.preventDefault();
			area.blur();
		}
	});
	return area;
}
