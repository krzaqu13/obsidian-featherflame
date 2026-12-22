import { setIcon } from 'obsidian';

export interface PropRowSpec {
	icon: string;
	label: string;
	hint?: string;
}

/**
 * Tworzy siatkę 2-kolumnową dla właściwości (wzorzec ze zrzutów TaskNotes).
 */
export function createPropertyGrid(container: HTMLElement): HTMLElement {
	return container.createDiv('ff-prop-grid');
}

/**
 * Pojedynczy wiersz właściwości: [ikona + etykieta] | [slot wartości].
 */
export function createPropertyRow(grid: HTMLElement, spec: PropRowSpec): HTMLElement {
	const row = grid.createDiv('ff-prop-row');
	const keyEl = row.createDiv('ff-prop-key');
	if (spec.hint) keyEl.setAttribute('title', spec.hint);
	setIcon(keyEl.createSpan('ff-prop-key-icon'), spec.icon);
	keyEl.createSpan({ cls: 'ff-prop-key-label', text: spec.label });
	return row.createDiv('ff-prop-val-slot');
}

export interface InlinePropSaveOptions {
	value?: string | number | null;
	placeholder?: string;
	type?: 'text' | 'number' | 'color';
	readOnly?: boolean;
	mono?: boolean;
	onSave: (nextValue: string) => Promise<void> | void;
}

/**
 * Klikalna wartość tekstowa/liczbowa/kolorowa w wierszu siatki właściwości.
 */
export function renderInlinePropValue(slot: HTMLElement, opts: InlinePropSaveOptions): HTMLElement {
	const type = opts.type ?? 'text';
	let current = opts.value === undefined || opts.value === null ? '' : String(opts.value);

	if (type === 'color') {
		const wrap = slot.createDiv('ff-prop-color-wrap');
		const swatch = wrap.createEl('input', {
			cls: 'ff-prop-color-input',
			attr: { type: 'color' },
		});
		swatch.value = /^#[0-9a-fA-F]{6}$/.test(current) ? current : '#6366f1';
		const label = wrap.createSpan({ cls: 'ff-prop-color-hex', text: swatch.value });
		swatch.addEventListener('change', async () => {
			label.textContent = swatch.value;
			await opts.onSave(swatch.value);
		});
		return wrap;
	}

	const pill = slot.createDiv(
		`ff-prop-value${!current ? ' is-empty' : ''}${opts.readOnly ? ' is-readonly' : ' is-editable'}${opts.mono ? ' is-mono' : ''}`,
	);

	const drawRead = (): void => {
		pill.empty();
		pill.className = `ff-prop-value${!current ? ' is-empty' : ''}${opts.readOnly ? ' is-readonly' : ' is-editable'}${opts.mono ? ' is-mono' : ''}`;
		pill.textContent = current || opts.placeholder || 'Set…';
		if (opts.readOnly) return;
		pill.setAttribute('title', 'Click to edit');
		pill.onclick = (e) => {
			e.stopPropagation();
			drawEdit();
		};
	};

	const drawEdit = (): void => {
		pill.empty();
		pill.onclick = null;
		pill.className = 'ff-prop-value is-editing';
		const input = pill.createEl('input', {
			cls: 'ff-prop-inline-input',
			attr: {
				type: type === 'number' ? 'number' : 'text',
				placeholder: opts.placeholder ?? '',
			},
		});
		input.value = current;

		let done = false;
		const commit = async (): Promise<void> => {
			if (done) return;
			done = true;
			const next = input.value.trim();
			if (next !== current) {
				await opts.onSave(next);
				current = next;
			}
			drawRead();
		};
		const cancel = (): void => {
			if (done) return;
			done = true;
			drawRead();
		};

		input.addEventListener('keydown', (e) => {
			e.stopPropagation();
			if (e.key === 'Enter') {
				e.preventDefault();
				void commit();
			} else if (e.key === 'Escape') {
				e.preventDefault();
				cancel();
			}
		});
		input.addEventListener('blur', () => {
			void commit();
		});
		input.focus();
		input.select();
	};

	drawRead();
	return pill;
}
