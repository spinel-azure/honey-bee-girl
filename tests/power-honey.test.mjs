import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const { Game, HEIGHT, FLOWER_GUARD } = createRequire(import.meta.url)('../js/game.js');

test('debug attack profiles preserve default volleys and meet the four DPS targets', () => {
  for (const id of [0, 1]) {
    for (const slow of [false, true]) {
      const normal = new Game();
      const debug = new Game({ powerEnabled: true });
      normal.reset(id);
      debug.reset(id);
      normal.setPowerLevel(4, true);
      normal.spawnPowerHoney(3);
      normal.shootPlayer(slow);
      debug.shootPlayer(slow);
      assert.equal(normal.powerLevel, 1);
      assert.equal(normal.powerHoneys.length, 0);
      assert.deepEqual(normal.shots, debug.shots);
      assert.equal(normal.laserPulse, debug.laserPulse);
      const base = normal.attackProfile(slow);
      const counts = id === 0 ? (slow ? [2, 2, 3, 4] : [4, 4, 6, 8])
        : slow ? [1, 1, 1, 1] : [2, 2, 2, 4];
      for (let level = 1; level <= 4; level++) {
        debug.setPowerLevel(level);
        const profile = debug.attackProfile(slow);
        assert.equal(profile.count, counts[level - 1]);
        assert.ok(Math.abs(profile.dps / base.dps - [1, 1.25, 1.5, 2][level - 1]) < 1e-9);
        if (id === 1 && slow) assert.equal(profile.width, [6, 8, 10, 14][level - 1]);
      }
    }
  }
});

test('power honey falls, collects once, and caps at level four without altering score', () => {
  const game = new Game({ powerEnabled: true });
  game.shootPlayer(false);
  const oldShot = game.shots[0];
  game.spawnPowerHoney(3);
  const startY = game.powerHoneys[0].y;
  game.advancePowerHoneys(.25);
  assert.equal(game.powerHoneys[0].y, startY + 10);
  game.advancePowerHoneys(1);
  assert.equal(game.powerLevel, 2);
  assert.equal(game.powerHoneys.length, 2);
  assert.ok(game.sounds.has('power-up'));
  game.shootPlayer(false);
  assert.equal(oldShot.damage ?? 1, 1);
  assert.equal(game.shots.at(-1).damage, 1.25);
  game.advancePowerHoneys(1);
  game.advancePowerHoneys(1);
  assert.equal(game.powerHoneys.length, 0);
  assert.equal(game.powerLevel, 4);
  assert.ok(game.sounds.has('full-power'));
  assert.ok(!game.sounds.has('power-up'));
  game.spawnPowerHoney(1);
  game.advancePowerHoneys(1.25);
  game.spawnPowerHoney(1);
  game.powerHoneys[0].y = HEIGHT + 18;
  game.advancePowerHoneys(.25);
  assert.equal(game.powerHoneys.length, 0);
  assert.equal(game.powerLevel, 4);
  assert.equal(game.score, 0);
  game.reset(1);
  assert.equal(game.powerLevel, 1);
  assert.equal(game.powerNoticeUntil, 0);
});

test('wider laser reaches the nearest target only and uses the current level on each pulse', () => {
  const game = new Game({ powerEnabled: true });
  game.reset(1);
  const near = { x: game.player.x + 15, y: 500, radius: 10, hp: 30, kind: 0 };
  const far = { x: game.player.x, y: 350, radius: 10, hp: 30, kind: 0 };
  game.enemies = [far, near];
  game.shootPlayer(true);
  game.advanceLaser();
  assert.equal(far.hp, 26);
  assert.equal(near.hp, 30);
  game.setPowerLevel(4);
  game.shootPlayer(true);
  game.advanceLaser();
  assert.equal(far.hp, 26);
  assert.equal(near.hp, 22);
});

test('fractional damage credits only whole HP crossed and preserves boss protection', () => {
  const game = new Game({ powerEnabled: true });
  const boss = { hp: 5, kind: FLOWER_GUARD };
  game.boss = boss;
  game.bossProtection = 1;
  game.damageByShot(boss, 1.25);
  assert.equal(boss.hp, 5);
  game.bossProtection = 0;
  for (let i = 0; i < 4; i++) game.damageByShot(boss, 1.25);
  assert.equal(boss.hp, 0);
  assert.equal(game.hitChain.count, 5);
});
