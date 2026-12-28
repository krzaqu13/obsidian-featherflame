import type { PlotGridState } from '../state/PlotGridState';
import { addResizableTableColumns } from './ColumnResizer';

/** Ctrl/Cmd + wheel zoom shared by every PlotGrid table (the level is kept per tab). */
export function attachGridZoom(
	scrollWrap: HTMLElement,
	table: HTMLElement,
	state: PlotGridState,
): void {
	table.style.setProperty('zoom', String(state.getZoom()));
	scrollWrap.addEventListener('wheel', (event: WheelEvent) => {
		if (!event.ctrlKey && !event.metaKey) return;
		event.preventDefault();
		if (event.deltaY < 0) {
			state.zoomIn();
		} else {
			state.zoomOut();
		}
		table.style.setProperty('zoom', String(state.getZoom()));
	}, { passive: false });
}

export interface GridTable {
	table: HTMLTableElement;
	/** Call after the header row is filled: column widths are measured from it. */
	enableColumnResize: () => void;
}

/** A PlotGrid table with the shared behaviour: zoom and resizable columns. */
export function createGridTable(
	scrollWrap: HTMLElement,
	state: PlotGridState,
	cls: string,
	viewKey: string,
): GridTable {
	const table = scrollWrap.createEl('table', { cls });
	attachGridZoom(scrollWrap, table, state);
	return { table, enableColumnResize: () => addResizableTableColumns(table, state, viewKey) };
}
