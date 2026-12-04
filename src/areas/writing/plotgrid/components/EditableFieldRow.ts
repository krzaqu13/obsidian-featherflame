import { Notice } from 'obsidian';

/** Typ pola frontmattera — decyduje o formacie zapisu. */
export type EditableFieldType = 'text' | 'number' | 'textarea';

export interface EditableFieldSpec {
	/** Etykieta wyświetlana po lewej stronie wiersza. */
	label: string;
	/** Klucz w frontmatterze, pod którym zapisywana jest wartość. */
	fmKey: string;
	/** Aktualna wartość (z modelu). */
	value?: string | number | null;
	type?: EditableFieldType;
	/** Wartości strukturalne (np. id) nie są edytowalne. */
	readOnly?: boolean;
	hint?: string;
}

export interface EditableFieldRowCallbacks {
	onSaveField?: (
		filePath: string,
		key: string,
		rawValue: string,
		type: EditableFieldType,
	) => Promise<void>;
}

/** Host śledzący aktywny wiersz — bez przycisków Zapisz/Anuluj. */
export interface EditableFieldHost {
	beginEdit: () => void;
	endEdit: () => void;
}

/**
 * Ramka pól z edycją w miejscu. Zapis następuje automatycznie po opuszczeniu
 * pola lub naciśnięciu Enter; powtórne kliknięcie otwiera edycję ponownie.
 */
export function renderEditableFieldBox(
	container: HTMLElement,
	filePath: string,
	specs: EditableFieldSpec[],
	callbacks: EditableFieldRowCallbacks,
	options: { className?: string } = {},
): HTMLElement {
	const wrapper = container.createDiv('ff-pg-field-box-wrap');
	const box = wrapper.createDiv(`ff-pg-def-kv-box${options.className ? ` ${options.className}` : ''}`);

	// Przejście do innego pola naturalnie wywołuje blur, więc zapis odbywa się
	// sam — host pozostaje tylko częścią interfejsu dla istniejących wywołań.
	const host: EditableFieldHost = { beginEdit: () => {}, endEdit: () => {} };

	for (const spec of specs) {
		renderEditableFieldRow(box, filePath, spec, callbacks, host);
	}

	return wrapper;
}

/**
 * Wiersz `klucz: wartość` w wyglądzie definicji kolumny.
 * Kliknięcie edytowalnej wartości podmienia tekst na pole w miejscu —
 * bez przycisków i bez zmiany wysokości wiersza.
 */
export function renderEditableFieldRow(
	container: HTMLElement,
	filePath: string,
	spec: EditableFieldSpec,
	callbacks: EditableFieldRowCallbacks,
	host: EditableFieldHost,
): HTMLElement {
	const type = spec.type ?? 'text';
	const editable = !spec.readOnly && !!filePath && !!callbacks.onSaveField;
	let current = spec.value === undefined || spec.value === null || spec.value === '' ? '' : String(spec.value);

	const row = container.createDiv('ff-pg-def-kv-row');
	row.createSpan({ cls: 'ff-pg-def-k', text: spec.label });
	const valueEl = row.createSpan('ff-pg-def-v');

	const renderValue = (): void => {
		valueEl.empty();
		valueEl.className = `ff-pg-def-v${current ? '' : ' is-empty'}${editable ? ' is-editable' : ''}`;
		valueEl.textContent = current || 'jeszcze niezdefiniowane';
		row.removeClass('is-editing');
		host.endEdit();
		if (!editable) return;

		valueEl.setAttribute('title', `${current || '—'}\n${spec.hint ?? 'Kliknij, aby edytować'}`);
		valueEl.addEventListener('click', (e) => {
			e.stopPropagation();
			renderEditor();
		}, { once: true });
	};

	const renderEditor = (): void => {
		valueEl.empty();
		valueEl.className = `ff-pg-def-v${current ? '' : ' is-empty'}${editable ? ' is-editable' : ''}`;
		valueEl.removeAttribute('title');
		valueEl.setAttribute('contenteditable', 'plaintext-only');
		valueEl.setAttribute('spellcheck', 'false');
		valueEl.textContent = current;
		row.addClass('is-editing');
		host.beginEdit();

		let done = false;
		const finish = (): void => {
			if (done) return;
			done = true;
			valueEl.removeAttribute('contenteditable');
			renderValue();
		};

		const save = async (): Promise<void> => {
			if (done) return;
			const raw = (valueEl.textContent ?? '').trim();
			if (type === 'number' && raw && !Number.isFinite(Number(raw))) {
				new Notice('Podaj poprawną liczbę.');
				return;
			}
			try {
				await callbacks.onSaveField?.(filePath, spec.fmKey, raw, type);
				current = raw;
			} catch (err) {
				console.error('FeatherFlame PlotGrid: nie udało się zapisać pola', err);
				new Notice('Nie udało się zapisać pola.');
			}
			finish();
		};

		valueEl.addEventListener('keydown', (e) => {
			const key = (e as KeyboardEvent).key;
			if (key === 'Escape') {
				e.preventDefault();
				done = true;
				valueEl.removeAttribute('contenteditable');
				renderValue();
			} else if (key === 'Enter') {
				e.preventDefault();
				void save();
			}
		});
		valueEl.addEventListener('blur', () => { void save(); });

		valueEl.focus();
		const range = document.createRange();
		range.selectNodeContents(valueEl);
		const selection = window.getSelection();
		selection?.removeAllRanges();
		selection?.addRange(range);
	};

	renderValue();
	return row;
}
