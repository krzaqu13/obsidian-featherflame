import test from 'node:test';
import assert from 'node:assert/strict';

import { openColumnMenuFromHeader } from '../src/areas/writing/plotgrid/components/ColumnHeaderMenu.ts';
import { PlotGridState } from '../src/areas/writing/plotgrid/state/PlotGridState.ts';

function makeState(): PlotGridState {
	const state = new PlotGridState();
	state.data.cols = [
		{
			type: 'Arc',
			source: { id: 'arc1', nazwa: 'Łuk' },
			leaves: ['rana', null],
			leafLabels: new Map([['rana', 'Rana']]),
			color: '#fff',
		} as any,
	];
	return state;
}

function makeEvent(): MouseEvent & { prevented: boolean; stopped: boolean } {
	return {
		prevented: false,
		stopped: false,
		preventDefault() { this.prevented = true; },
		stopPropagation() { this.stopped = true; },
	} as any;
}

test('openColumnMenuFromHeader resolves GridCol and forwards the subcolumn', () => {
	const state = makeState();
	const event = makeEvent();
	let received: { colId: string; sub: string | null } | null = null;

	const opened = openColumnMenuFromHeader(state, 'arc1', 'rana', (col, sub) => {
		received = { colId: col.source.id, sub };
	}, event);

	assert.equal(opened, true);
	assert.deepEqual(received, { colId: 'arc1', sub: 'rana' });
	assert.equal(event.prevented, true);
	assert.equal(event.stopped, true);
});

test('openColumnMenuFromHeader passes null for a whole-column header', () => {
	const state = makeState();
	let receivedSub: string | null | undefined;

	openColumnMenuFromHeader(state, 'arc1', null, (_col, sub) => { receivedSub = sub; }, makeEvent());

	assert.equal(receivedSub, null);
});

test('openColumnMenuFromHeader ignores unknown owners and missing callbacks', () => {
	const state = makeState();
	const event = makeEvent();
	let called = false;

	assert.equal(openColumnMenuFromHeader(state, 'unknown', null, () => { called = true; }, event), false);
	assert.equal(openColumnMenuFromHeader(state, 'arc1', null, undefined, event), false);
	assert.equal(called, false);
	assert.equal(event.prevented, false);
});
