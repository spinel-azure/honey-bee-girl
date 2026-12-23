import test from 'node:test';
import assert from 'node:assert/strict';
import engine from '../js/game.js';
const {
  Game,
  DIVE_WINDOW,
  GREENHOUSE,
  archY
} = engine;
const dt = 1 / 60;

test('voiced Blume leaves gems at takeoff, with petals continuing after she exits', () => {
  const g = new Game({ stage: 4 });
  const boss = g.spawn(3, 180, 220);
  g.enemies.length = 0;
  g.defeatBoss(boss);
  g.beginQueenEscape({ voiced: true });
  let gusts = 0;
  for (let frame = 1; frame <= 348; frame++) {
    g.update(dt);
    if (g.sounds.delete('blume-gust')) gusts++;
    assert.ok(!g.sounds.has('Mantis_Blume_Shatter'));
    if (frame === 246) assert.equal(boss.x, 270);
    if (frame === 263) assert.ok(boss.y < 100 && !g.queenGemsReleased);
    if (frame === 264) assert.equal(g.gems.length, 100);
    if (frame === 270) assert.ok(!g.defeatedQueen && g.blumeExit);
    assert.equal(g.outcome, frame < 348 ? null : 'clear');
  }
  assert.equal(gusts, 1);
  g.reset(0);
  assert.equal(g.blumeExit, null);
});

test('Blume shatters once during escape only when the defeat scene is cut', () => {
  for (const shatter of [false, true]) {
    const g = new Game({ stage: 4 });
    g.defeatedQueen = g.spawn(3, 270, 220);
    g.enemies.length = 0;
    g.victory = true;
    g.beginQueenEscape({ shatter });
    const impacts = [];
    for (let frame = 1; frame <= 185; frame++) {
      g.update(dt);
      if (g.sounds.delete('Mantis_Blume_Shatter')) impacts.push(frame);
      if (frame === 138) assert.ok(!g.queenGemsReleased);
      if (frame === 139) assert.ok(g.queenGemsReleased);
    }
    assert.deepEqual(impacts, shatter ? [14] : []);
    assert.equal(g.defeatedQueen, null);
  }
});

for (const pilot of [0, 1]) {
  test('greenhouse: dive, miss and retry for pilot ' + pilot, () => {
    const g = new Game({
      stage: 4,
      powerEnabled: true
    });
    g.reset(pilot);
    const [first, second] = g.bridgePasses;
    assert.equal(first.origin - second.origin, 2 * GREENHOUSE.tile);
    g.dive();
    assert.equal(first.state, 'waiting');
    let below = false,
      windowTicks = 0;
    for (let n = 0; n < 1800 && !g.outcome; n++) {
      g.streamDistance += GREENHOUSE.speed * dt;
      g.advanceArches(dt);
      if (first.state === 'warning') {
        assert.equal(first.remaining, DIVE_WINDOW);
        g.dive();
        g.dive();
      }
      if (Math.abs(first.origin + g.streamDistance + archY(g.player.x, first.origin + g.streamDistance) - g
          .player.y) < 2) {
        assert.equal(g.diveAmount, 1);
        below = true;
      }
      if (second.state === 'warning') windowTicks++;
      if (second.state === 'missed') g.dive();
    }
    assert.equal(windowTicks, Math.round(60 * DIVE_WINDOW));
    assert.ok(below && first.success && !second.success);
    assert.equal(g.hp, g.pilot.maxHp - 1);
    assert.equal(g.outcome, null);
    assert.equal(g.diveAmount, 0);
    g.reset(pilot);
    assert.ok(g.bridgePasses.every(p => p.state === 'waiting' && !p.success));
    assert.equal(g.streamDistance, 0);
  });
}

test('greenhouse: supports and apex follow the curve', () => {
  for (const y of [-96, 384, 864]) {
    assert.equal(archY(65, y), 96);
    assert.equal(archY(475, y), 96);
    assert.equal(archY(50, y), 96);
  }
  assert.equal(archY(270, 384), 96);
  assert.ok(archY(270, -96) < 45);
  assert.ok(archY(270, 864) > 147);
});

for (const pilot of [0, 1]) {
  test('stage 4: two arches either side of a long midboss fight, then Blume, pilot ' + pilot, () => {
    const g = new Game({
      stage: 4,
      powerEnabled: true
    });
    g.reset(pilot);
    const kinds = new Set(),
      order = [];
    // Exercise the actual wave, movement and firing clocks without killing a boss early.
    g.advanceAutoFire = () => {};
    g.player.invincible = 300;
    let midTicks = 0,
      frozen;
    for (let n = 0; n < 11000 && !g.victory; n++) {
      g.update(dt);
      for (const enemy of g.enemies) kinds.add(enemy.kind);
      if (g.bridgePasses.some(p => p.state === 'warning')) {
        assert.equal(g.boss, null);
        order.push('arch');
        g.dive();
      }
      if (g.boss?.kind === 2) {
        if (!midTicks) {
          order.push('plant');
          frozen = g.streamDistance;
        }
        assert.equal(g.streamDistance, frozen);
        assert.deepEqual(g.bridgePasses.map(p => p.success), [true, true, false, false]);
        if (++midTicks === 2400) {
          assert.ok(g.bullets.length);
          g.damageByShot(g.boss, g.boss.hp);
          g.resolveKills();
          assert.equal(g.gems.filter(gem => gem.bossDrop).length, 30);
        }
      }
      if (g.boss?.kind === 3) {
        order.push('blume');
        assert.equal(g.boss.maxHp, 820);
        assert.ok(g.bridgePasses.every(p => p.success));
        assert.equal(g.diveAmount, 0);
        for (let i = 0; i < 420; i++) g.update(dt);
        assert.ok(g.bullets.some(b => b.flower === 2));
        g.damageByShot(g.boss, g.boss.hp);
        g.resolveKills();
      }
    }
    assert.deepEqual([...kinds].sort(), [0, 1, 2, 3]);
    assert.deepEqual(order, ['arch', 'arch', 'plant', 'arch', 'arch', 'blume']);
    assert.ok(g.victory);
    g.beginQueenEscape();
    for (let i = 0; i < 300 && !g.outcome; i++) g.update(dt);
    assert.equal(g.outcome, 'clear');
    assert.equal(g.gems.length, 0);
    g.reset(pilot);
    assert.equal(g.wave, 0);
    assert.equal(g.tick, 0);
    assert.ok(g.bridgePasses.every(p => p.state === 'waiting'));
  });
}

test('stage 4 reserves petals and scythes for Blume', () => {
  for (const [kind, turn, count] of [[0, 0, 1], [1, 0, 3], [2, 0, 5], [2, 2, 16], [3, 0, 20]]) {
    const game = new Game({stage: 4});
    const enemy = game.spawn(kind, 270, 220);
    Object.assign(enemy, {age: 3, turn, fire: 0});
    game.advanceEnemies(dt);
    assert.equal(game.bullets.length, count);
    assert.ok(game.bullets.every(b => b.radius === 6));
    if (kind === 3) assert.deepEqual(game.bullets.map(b => b.flower), Array.from({length: count}, (_, i) => i % 2));
    else assert.ok(game.bullets.every(b => b.flower == null));
  }
});
