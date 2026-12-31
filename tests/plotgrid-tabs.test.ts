import test from 'node:test';
import assert from 'node:assert/strict';

import type { Arc } from '../src/models/Arc.ts';
import type { Beat } from '../src/models/Beat.ts';
import { PlotGridState, type GridCol } from '../src/areas/plotgrid/state/PlotGridState.ts';

function makeBeat(filePath: string, name: string, order: number, cells: Beat['cells'] = {}): Beat {
	return {
		filePath,
		id: filePath,
		name,
		act: 1,
		order,
		status: 'open',
		secretSeed: [],
		secretPartial: [],
		secretReveal: [],
		secretUndermine: [],
		cells,
		entryStatuses: {},
	};
}

function makeColumn(): GridCol {
	const source: Arc = {
		filePath: 'Arcs/arc1.md',
		id: 'arc1',
		name: 'Łuk',
		color: '#fff',
		columnOrder: 1,
		subcolumnNames: [],
		status: 'open',
		definitions: {},
	};
	return { type: 'Arc', source, leaves: [null], color: '#fff' };
}

function makeState(): PlotGridState {
	const state = new PlotGridState();
	state.setBeats([
		makeBeat('Beaty/01.md', 'Pierwszy', 1),
		makeBeat('Beaty/02.md', 'Drugi', 2),
	]);
	state.setColumns([makeColumn()]);
	return state;
}

test('switchTab selects the first cell when the tab has no saved selection', () => {
	const state = makeState();

	state.switchTab('beats');

	assert.deepEqual(state.readNavigation().selection, {
		kind: 'cell',
		beatFilePath: 'Beaty/01.md',
		colId: 'arc1',
		sub: null,
		colType: 'arc',
	});
});

test('auto-select prefers the first filled cell and does not open the drawer itself', () => {
	const state = makeState();
	state.setBeats([
		makeBeat('Beaty/01.md', 'Pierwszy', 1),
		makeBeat('Beaty/02.md', 'Drugi', 2, { arc_arc1: ['Wpis'] }),
	]);

	state.autoSelectFirst();

	assert.deepEqual(state.readNavigation().selection, {
		kind: 'cell',
		beatFilePath: 'Beaty/02.md',
		colId: 'arc1',
		sub: null,
		colType: 'arc',
	});
	assert.equal(state.readNavigation().drawerOpen, false);
});

test('switchTab restores the cell the user picked before leaving the tab', () => {
	const state = makeState();
	state.switchTab('beats');
	state.selectCell('Beaty/02.md', 'arc1', null, 'arc');

	state.switchTab('scenes');
	state.switchTab('beats');

	const selection = state.readNavigation().selection;
	assert.equal(selection?.kind, 'cell');
	if (selection?.kind === 'cell') assert.equal(selection.beatFilePath, 'Beaty/02.md');
});

test('each tab keeps its own selection', () => {
	const state = makeState();
	state.switchTab('beats');
	state.selectCell('Beaty/02.md', 'arc1', null, 'arc');

	state.switchTab('scenes');
	state.selectScene('Sceny/01.md');

	state.switchTab('beats');
	const beatSelection = state.readNavigation().selection;
	assert.equal(beatSelection?.kind, 'cell');
	if (beatSelection?.kind === 'cell') assert.equal(beatSelection.beatFilePath, 'Beaty/02.md');

	state.switchTab('scenes');
	assert.deepEqual(state.readNavigation().selection, { kind: 'scene', sceneFilePath: 'Sceny/01.md' });
});

test('restoring a column selection also restores column drawer mode', () => {
	const state = makeState();
	state.selectColumn('arc1', 'arc');

	state.switchTab('beats');
	state.switchTab('plotgrid');

	assert.deepEqual(state.readNavigation().selection, {
		kind: 'column',
		colId: 'arc1',
		colType: 'arc',
		sub: undefined,
	});
	assert.equal(state.readNavigation().drawerMode, 'column');
	assert.equal(state.readNavigation().drawerOpen, true);
});

test('tab zoom levels remain independent and zoom is clamped', () => {
	const state = makeState();
	state.setZoom(3);
	assert.equal(state.getZoom(), 2);

	state.switchTab('beats');
	assert.equal(state.getZoom(), 1);
	state.zoomIn();
	assert.equal(state.getZoom(), 1.1);

	state.switchTab('plotgrid');
	assert.equal(state.getZoom(), 2);
	state.setZoom(0);
	assert.equal(state.getZoom(), 0.5);
});

test('column widths are retained and clamped to their allowed range', () => {
	const state = makeState();

	state.setColumnWidth('grid:["arc1",null]', 347, 100, 600);
	assert.equal(state.getColumnWidth('grid:["arc1",null]', 200), 347);

	state.setColumnWidth('grid:["arc1",null]', 40, 100, 600);
	assert.equal(state.getColumnWidth('grid:["arc1",null]', 200), 100);
});

test('each incremental data operation preserves the other loaded slices', () => {
	const state = makeState();
	const replacement = makeBeat('Beaty/03.md', 'Trzeci', 3);

	state.setBeats([replacement]);

	const data = state.readGridView().data;
	assert.deepEqual(data.beats, [replacement]);
	assert.equal(data.cols[0]?.source.id, 'arc1');
});
