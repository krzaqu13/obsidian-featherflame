import type { GridCol, PlotGridState } from '../state/PlotGridState';

/** Callback otwierający menu nagłówka kolumny (w `PlotGridView` jest to `showColumnMenu`). */
export type ColumnMenuCallback = (col: GridCol, sub: string | null, event: MouseEvent) => void;

/**
 * Podpina prawy przycisk nagłówka w widokach Arcs / Subplots / Mechanics.
 * Widoki te pracują na encji (Arc/Subplot/Mechanic), więc `GridCol` musimy
 * odnaleźć w stanie — to ten sam obiekt, którego używa menu w macierzy.
 */
export function openColumnMenuFromHeader(
  state: PlotGridState,
  colId: string,
  sub: string | null,
  onColumnMenu: ColumnMenuCallback | undefined,
  event: MouseEvent,
  cols?: readonly GridCol[],
): boolean {
  const col = (cols ?? state.readGridView().data.cols).find(item => item.source.id === colId);
  if (!col || !onColumnMenu) return false;
  event.preventDefault();
  event.stopPropagation();
  onColumnMenu(col, sub, event);
  return true;
}
