import { setIcon } from 'obsidian';

export interface NotionThOptions {
	label: string;
	icon?: string;
	cls?: string;
	title?: string;
}

/**
 * Tworzy nagłówek kolumny tabeli w stylu Notion: ikona właściwości + czytelna etykieta.
 */
export function renderNotionTh(
	tr: HTMLElement,
	options: NotionThOptions,
): HTMLTableCellElement {
	const th = tr.createEl('th', {
		cls: options.cls,
		attr: options.title ? { title: options.title } : undefined,
	});
	const inner = th.createDiv('ff-pg-th-prop-inner');
	if (options.icon) {
		setIcon(inner.createSpan({ cls: 'ff-pg-th-prop-icon' }), options.icon);
	}
	inner.createSpan({ text: options.label });
	return th;
}
