import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const { createHoneycombIndicator } = createRequire(import.meta.url)('../js/honeycomb-indicator.js');

test('honeycombs light in order and overlapping flashes expire independently in game time', () => {
  const cells = Array.from({ length: 3 }, () => ({ dataset: {} }));
  const button = {};
  const indicator = createHoneycombIndicator(cells, button);
  const states = () => cells.map(cell => cell.dataset.state);

  indicator.setLevel(1);
  assert.deepEqual(states(), ['off', 'off', 'off']);
  indicator.setLevel(2, { flash: true, nowMs: 100 });
  assert.deepEqual(states(), ['flash', 'off', 'off']);
  indicator.setLevel(3, { flash: true, nowMs: 250 });
  assert.deepEqual(states(), ['flash', 'flash', 'off']);
  indicator.update(300);
  assert.deepEqual(states(), ['on', 'flash', 'off']);
  indicator.setLevel(4, { flash: true, nowMs: 450 });
  assert.deepEqual(states(), ['on', 'on', 'flash']);
  indicator.update(650);
  assert.deepEqual(states(), ['on', 'on', 'on']);
  indicator.setLevel(5);
  assert.equal(indicator.level, 4);
  assert.equal(button.disabled, true);
  indicator.setLevel(1);
  assert.deepEqual(states(), ['off', 'off', 'off']);
  assert.equal(button.disabled, false);
});
