import test from 'node:test';
import assert from 'node:assert/strict';

import { PlotGridState } from '../src/areas/writing/plotgrid/state/PlotGridState.ts';

function makeState(): PlotGridState {
	const state = new PlotGridState();
	state.data.beats = [
		{ filePath: 'Beaty/01.md', name: 'Pierwszy', cells: {}, act: 1, order: 1 } as any,
		{ filePath: 'Beaty/02.md', name: 'Drugi', cells: {}, act: 1, order: 2 } as any,
	];
	state.data.cols = [
		{
			type: 'Arc',
			source: { id: 'arc1', nazwa: 'Łuk' },
			leaves: [null],
			color: '#fff',
		} as any,
	];
	return state;
}

test('switchTab selects the first cell when the tab has no saved selection', () => {
	const state = makeState();

	state.switchTab('beats');

	assert.deepEqual(state.selection, {
		kind: 'cell',
		beatFilePath: 'Beaty/01.md',
		colId: 'arc1',
		sub: null,
		colType: 'arc',
	});
});

test('switchTab restores the cell the user picked before leaving the tab', () => {
	const state = makeState();
	state.switchTab('beats');
	state.selectCell('Beaty/02.md', 'arc1', null, 'arc');

	state.switchTab('scenes');
	state.switchTab('beats');

	assert.equal(state.selection?.kind, 'cell');
	assert.equal((state.selection as any).beatFilePath, 'Beaty/02.md');
});

test('each tab keeps its own selection', () => {
	const state = makeState();
	state.switchTab('beats');
	state.selectCell('Beaty/02.md', 'arc1', null, 'arc');

	state.switchTab('scenes');
	state.selectScene('Sceny/01.md');

	state.switchTab('beats');
	assert.equal((state.selection as any).beatFilePath, 'Beaty/02.md');

	state.switchTab('scenes');
	assert.deepEqual(state.selection, { kind: 'scene', sceneFilePath: 'Sceny/01.md' });
});

test('column widths are retained and clamped to their allowed range', () => {
	const state = makeState();

	state.setColumnWidth('grid:["arc1",null]', 347, 100, 600);
	assert.equal(state.getColumnWidth('grid:["arc1",null]', 200), 347);

	state.setColumnWidth('grid:["arc1",null]', 40, 100, 600);
	assert.equal(state.getColumnWidth('grid:["arc1",null]', 200), 100);
});
