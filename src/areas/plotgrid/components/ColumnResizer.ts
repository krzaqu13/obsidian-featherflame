import type { PlotGridState } from '../state/PlotGridState';
import { createButton } from '../../../ui/button';

export interface ResizableColumn {
	key: string;
	defaultWidth: number;
	minWidth: number;
	maxWidth: number;
}

export interface ResizableColumnBinding {
	spec: ResizableColumn;
	element: HTMLTableColElement;
}

export function addColumnResizeHandle(
	header: HTMLTableCellElement,
	bindings: ResizableColumnBinding[],
	state: PlotGridState,
): void {
	if (bindings.length === 0) return;

	const label = header.textContent?.trim() || 'column';
	const handle = createButton(header, 'base', {
		cls: 'ff-pg-column-resize-handle',
		attr: {
			'aria-label': `Resize ${label}`,
			title: 'Drag to resize column',
		},
	});

	const applyDelta = (delta: number): void => {
		const share = delta / bindings.length;
		for (const { spec, element } of bindings) {
			state.setColumnWidth(
				spec.key,
				state.getColumnWidth(spec.key, spec.defaultWidth) + share,
				spec.minWidth,
				spec.maxWidth,
			);
			element.style.width = `${state.getColumnWidth(spec.key, spec.defaultWidth)}px`;
		}
	};

	handle.addEventListener('pointerdown', (event: PointerEvent) => {
		event.preventDefault();
		event.stopPropagation();
		handle.setPointerCapture(event.pointerId);
		const startX = event.clientX;
		const scale = tableVisualScale(header.closest('table'));
		const startWidths = bindings.map(({ spec }) => state.getColumnWidth(spec.key, spec.defaultWidth));

		const move = (moveEvent: PointerEvent) => {
			const delta = (moveEvent.clientX - startX) / scale;
			bindings.forEach(({ spec, element }, index) => {
				const startWidth = startWidths[index];
				if (startWidth === undefined) return;
				state.setColumnWidth(
					spec.key,
					startWidth + delta / bindings.length,
					spec.minWidth,
					spec.maxWidth,
				);
				element.style.width = `${state.getColumnWidth(spec.key, spec.defaultWidth)}px`;
			});
		};
		const finish = () => {
			if (handle.hasPointerCapture(event.pointerId)) {
				handle.releasePointerCapture(event.pointerId);
			}
			handle.removeEventListener('pointermove', move);
			handle.removeEventListener('pointerup', finish);
			handle.removeEventListener('pointercancel', finish);
		};

		handle.addEventListener('pointermove', move);
		handle.addEventListener('pointerup', finish);
		handle.addEventListener('pointercancel', finish);
	});
	handle.addEventListener('click', event => event.stopPropagation());
	handle.addEventListener('keydown', (event: KeyboardEvent) => {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault();
		event.stopPropagation();
		const step = (event.shiftKey ? 24 : 8) * (event.key === 'ArrowRight' ? 1 : -1);
		applyDelta(step);
	});
}

export function addResizableTableColumns(
	table: HTMLTableElement,
	state: PlotGridState,
	viewKey: string,
): void {
	const headerRow = table.tHead?.rows[0];
	if (!headerRow || headerRow.cells.length === 0) return;

	table.classList.add('ff-pg-resizable-table');
	const colgroup = table.createEl('colgroup');
	table.insertBefore(colgroup, table.firstChild);
	const occurrences = new Map<string, number>();

	for (const [index, header] of Array.from(headerRow.cells).entries()) {
		const label = header.textContent?.trim().toLowerCase().replace(/\s+/g, '-') || `column-${index}`;
		const classes = Array.from(header.classList).sort().join('.') || `column-${index}`;
		const baseKey = `${viewKey}:${classes}:${label}`;
		const occurrence = occurrences.get(baseKey) ?? 0;
		occurrences.set(baseKey, occurrence + 1);
		const isNarrow = /(?:num|secret-id|beat-num)/i.test(classes);
		const fallbackWidth = isNarrow ? 56 : /secret-title/i.test(classes) ? 300 : 180;
		const measuredWidth = header.getBoundingClientRect().width;
		const spec: ResizableColumn = {
			key: `${baseKey}:${occurrence}`,
			defaultWidth: Math.round(measuredWidth > 0 ? measuredWidth : fallbackWidth),
			minWidth: isNarrow ? 44 : 80,
			maxWidth: 720,
		};
		const column = colgroup.createEl('col');
		column.style.width = `${state.getColumnWidth(spec.key, spec.defaultWidth)}px`;
		addColumnResizeHandle(header, [{ spec, element: column }], state);
	}
}

function tableVisualScale(table: HTMLTableElement | null): number {
	if (!table) return 1;
	const zoom = Number.parseFloat(table.style.getPropertyValue('zoom'));
	if (Number.isFinite(zoom) && zoom > 0) return zoom;
	const layoutWidth = table.offsetWidth;
	if (layoutWidth === 0) return 1;
	const scale = table.getBoundingClientRect().width / layoutWidth;
	return Number.isFinite(scale) && scale > 0 ? scale : 1;
}
