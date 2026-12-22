import test from 'node:test';
import assert from 'node:assert/strict';
import engine from '../js/game.js';

const dt = 1 / 60;

test('Two independent dives with a scenery-only grove in between', () => {
  const g = new engine.Game({ stage: 3 });
  g.reset(0);
  g.player.y = 580;
  g.wave = 13;
  g.advanceAutoFire = () => {};
  const winds = [];
  function advance(frames) {
    for (let i = 0; i < frames; i++) {
      g.sounds.clear();
      if (g.web.state === 'warning') g.dive();
      g.update(dt);
      if (g.sounds.has('web-wind')) winds.push(g.web.section);
      assert.ok(!g.capture);
    }
  }
  advance(1201);
  assert.equal(g.score, 5000);
  assert.equal(g.web.section, 2);
  assert.equal(g.web.broken, true);
  advance(1200);
  assert.equal(g.score, 5000);
  assert.equal(g.boss.kind, engine.FLOWER_GUARD);
  g.environmentTime += 19;
  g.defeatBoss(g.boss);
  g.enemies = [];
  g.gems = [];
  g.recovery = null;
  g.wave = 17;
  const before = g.score;
  assert.equal(g.web.section, 3);
  assert.equal(g.web.time, 4.3);
  assert.equal(g.bridgePasses[0], g.web);
  advance(950);
  assert.equal(g.score - before, 5000);
  assert.deepEqual(winds, [1, 2, 3]);
  g.reset(0);
  assert.equal(g.web.section, 1);
  assert.equal(g.web.origin, 0);
});

test('The lowest spider drops first, then the others follow at 18-frame intervals', () => {
  const g = new engine.Game({ stage: 3 });
  g.reset(0);
  g.wave = 8;
  g.updateSilkwood(dt);
  const snaps = [], landings = [];
  for (let i = 0; i < 410; i++) {
    g.sounds.clear();
    g.player.x = i < 315 ? 0 : 540;
    g.advanceEnemies(dt);
    if (g.sounds.has('web-snap')) snaps.push(i);
    if (g.sounds.has('web-land')) landings.push(i);
    for (const e of g.enemies) {
      if (!e.land) continue;
      assert.ok(e.x >= 151 && e.x <= 389);
      assert.equal(e.size, 72);
      assert.ok(e.path.length <= 11);
    }
    if (snaps.length === 1) assert.ok(g.enemies[2].snap);
  }
  assert.equal(snaps.length, 3);
  assert.deepEqual(snaps.map(i => i - snaps[0]), [0, 18, 36]);
  assert.deepEqual(landings.map(i => i - snaps[0]), [22, 40, 58]);
  assert.ok(g.enemies.every(e => e.y > 750 && e.beat > 0));
});

test('Ground spiders pass under a flying pilot and hit a diving one', () => {
  const g = new engine.Game({ stage: 3 });
  g.reset(0);
  const e = g.spawn(1, 270);
  e.age = 5.2;
  g.moveThreadSpider(e, dt);
  Object.assign(g.player, { x: e.x, y: e.y, invincible: 0 });
  const hp = g.hp;
  g.advanceHazards(dt);
  assert.equal(g.hp, hp);
  g.diveAmount = 1;
  g.advanceHazards(dt);
  assert.equal(g.hp, hp - 1);
});
