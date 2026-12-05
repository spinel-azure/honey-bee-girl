import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

test('all four boards finish even if media reports ended immediately', () => {
  const titles = [];
  const ctx = new Proxy({}, { get: (obj, key) => obj[key] ?? (() => {}) });
  const canvas = { getContext: () => ctx, setAttribute: (_, title) => titles.push(title) };
  const doc = { addEventListener() {}, hidden: false };
  class EndedTrack {
    ended = true;
    paused = true;
    duration = 71.56;
    play() { return Promise.resolve(); }
    pause() {}
  }
  const source = readFileSync(new URL('../js/attract.js', import.meta.url), 'utf8');
  const ranking = vm.runInNewContext(source + ';HbgRanking', {
    document: doc, window: doc, location: { protocol: 'file:' }, Audio: EndedTrack,
    matchMedia: () => ({ matches: true }), localStorage: { getItem: () => null }
  });
  const mode = ranking.create(canvas, {
    settings: { bgm: { enabled: true, level: 1 } }, play() {}, stopRankingEffects() {}
  });
  const title = { style: {} };
  const tick = seconds => {
    for (let n = 0; n < seconds * 4; n++) mode.tick(.25, true, title);
  };
  tick(15);
  doc.hidden = true;
  tick(80);
  doc.hidden = false;
  tick(71.5);
  assert.equal(mode.active, true);
  assert.deepEqual(titles, ['PERSONAL RANKING', 'WORLD RANKING', 'HONEY RANKING', 'SISTER RANKING']);
  tick(.25);
  assert.equal(mode.active, false);
});
