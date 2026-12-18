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
  const id = toCustomTabId('world');
  assert.equal(id, 'area:world');
  assert.equal(isCustomTabId(id), true);
  assert.equal(fromCustomTabId(id), 'world');
  assert.equal(fromCustomTabId('arcs'), null);
  assert.equal(isCustomTabId('arcs'), false);
});

test('buildPlotGridTabs appends custom areas after the core tabs', () => {
  const tabs = buildPlotGridTabs([
    { id: 'world', name: 'World', folder: 'Book/world', color: '#ff0000' },
  ]);

  assert.equal(tabs.length, CORE_TAB_DEFS.length + 1);
  assert.deepEqual(tabs.slice(0, CORE_TAB_DEFS.length), CORE_TAB_DEFS);
  assert.deepEqual(tabs.at(-1), {
    id: 'area:world',
    label: 'World',
    icon: 'layout-dashboard',
    color: '#ff0000',
    custom: true,
  });
});

test('slugifyAreaName keeps ids ASCII and folder-safe', () => {
  assert.equal(slugifyAreaName('Świat Łodzi'), 'swiat-lodzi');
  assert.equal(slugifyAreaName('New tab!'), 'new-tab');
  assert.equal(slugifyAreaName('***'), 'area');
});

test('getActiveTab keeps a custom plotgrid tab instead of falling back to the first tab', () => {
  const tab = getActiveTab('plotgrid', 'area:world');
  assert.deepEqual(tab, { id: 'area:world', label: 'world', icon: 'layout-dashboard' });

  assert.equal(getActiveTab('plotgrid', 'arcs')?.id, 'arcs');
});
