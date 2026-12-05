import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

test('blocked autoplay can be retried without leaving or restarting the four boards', async () => {
  const titles = [];
  const ctx = new Proxy({}, { get: (obj, key) => obj[key] ?? (() => {}) });
  const canvas = { getContext: () => ctx, setAttribute: (_, title) => titles.push(title) };
  let click;
  const button = { hidden: true, addEventListener(_, fn) { click = fn; } };
  const doc = { addEventListener() {}, hidden: false, getElementById: () => button };
  const attempts = [];
  const source = readFileSync(new URL('../js/attract.js', import.meta.url), 'utf8');
  const ranking = vm.runInNewContext(source + ';HbgRanking', {
    document: doc, window: doc, location: { protocol: 'file:' },
    matchMedia: () => ({ matches: true }), localStorage: { getItem: () => null }
  });
  const mode = ranking.create(canvas, {
    settings: { bgm: { enabled: true, level: 1 } }, play() {}, stopRankingEffects() {}, stopRanking() {},
    playRanking(elapsed) {
      attempts.push(elapsed);
      return attempts.length === 1 ? Promise.reject(new Error("NotAllowedError")) : Promise.resolve();
    }
  });
  const title = { style: {} };
  const tick = seconds => {
    for (let n = 0; n < seconds * 4; n++) mode.tick(.25, true, title);
  };
  tick(15);
  doc.hidden = true;
  tick(80);
  doc.hidden = false;
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(button.hidden, false);
  tick(2);
  click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(button.hidden, true);
  assert.deepEqual(attempts, [0, 2]);
  tick(69.5);
  assert.equal(mode.active, true);
  assert.deepEqual(titles, ['PERSONAL RANKING', 'WORLD RANKING', 'HONEY RANKING', 'SISTER RANKING']);
  tick(.25);
  assert.equal(mode.active, false);
});
