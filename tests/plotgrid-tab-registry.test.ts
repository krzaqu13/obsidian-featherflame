import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CORE_TAB_DEFS,
  buildPlotGridTabs,
  fromCustomTabId,
  isCustomTabId,
  slugifyAreaName,
  toCustomTabId,
} from '../src/areas/writing/plotgrid/tabRegistry.ts';
import { getActiveTab } from '../src/areas/AreaRouter.ts';

test('custom tab ids round-trip through the area: prefix', () => {
  const id = toCustomTabId('swiat');
  assert.equal(id, 'area:swiat');
  assert.equal(isCustomTabId(id), true);
  assert.equal(fromCustomTabId(id), 'swiat');
  assert.equal(fromCustomTabId('arcs'), null);
  assert.equal(isCustomTabId('arcs'), false);
});

test('buildPlotGridTabs appends custom areas after the core tabs', () => {
  const tabs = buildPlotGridTabs([
    { id: 'swiat', name: 'Świat', folder: 'Ksiega/swiat', color: '#ff0000' },
  ]);

  assert.equal(tabs.length, CORE_TAB_DEFS.length + 1);
  assert.deepEqual(tabs.slice(0, CORE_TAB_DEFS.length), CORE_TAB_DEFS);
  assert.deepEqual(tabs.at(-1), {
    id: 'area:swiat',
    label: 'Świat',
    icon: 'layout-dashboard',
    color: '#ff0000',
    custom: true,
  });
});

test('slugifyAreaName keeps ids ASCII and folder-safe', () => {
  assert.equal(slugifyAreaName('Świat Łodzi'), 'swiat-lodzi');
  assert.equal(slugifyAreaName('Nowa zakładka!'), 'nowa-zakladka');
  assert.equal(slugifyAreaName('***'), 'obszar');
});

test('getActiveTab keeps a custom plotgrid tab instead of falling back to the first tab', () => {
  const tab = getActiveTab('plotgrid', 'area:swiat');
  assert.deepEqual(tab, { id: 'area:swiat', label: 'swiat', icon: 'layout-dashboard' });

  assert.equal(getActiveTab('plotgrid', 'arcs')?.id, 'arcs');
});
