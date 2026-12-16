import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const { Game, HEIGHT, FLOWER_GUARD } = createRequire(import.meta.url)('../js/game.js');

test('powered attack profiles preserve default volleys and meet the four DPS targets', () => {
  for (const id of [0, 1]) {
    for (const slow of [false, true]) {
      const normal = new Game();
      const debug = new Game({ powerEnabled: true });
      normal.reset(id);
      debug.reset(id);
      normal.setPowerLevel(4, true);
      normal.elapsed = 28;
      normal.advancePowerHoneys(1 / 60);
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

test('two deliveries before the midboss and one five seconds after defeat, even in a long fight', () => {
  for (const [stage, times, lanes] of [[1, [5, 14], [160, 270, 380]], [2, [6, 17], [380, 160, 270]]]) {
    const game = new Game({ stage, powerEnabled: true, bridgeEnabled: false });
    for (const [index, time] of times.entries()) {
      game.elapsed = time - .1;
      game.advancePowerHoneys(0);
      assert.equal(game.powerHoneys.length, index);
      game.elapsed = time;
      game.advancePowerHoneys(0);
      assert.equal(game.powerHoneys.length, index + 1);
      assert.equal(game.powerHoneys[index].x, lanes[index]);
      assert.equal(game.powerLevel, 1);
    }
    game.elapsed = 90;
    game.advancePowerHoneys(0);
    assert.equal(game.powerHoneys.length, 2);
    assert.equal(game.powerCourier(), null);
    game.defeatBoss({kind:FLOWER_GUARD,x:270,y:180});
    game.elapsed = 94.9;
    game.advancePowerHoneys(0);
    assert.equal(game.powerHoneys.length, 2);
    assert.equal(game.powerCourier().flipX, false);
    game.elapsed = 95;
    game.advancePowerHoneys(0);
    assert.equal(game.powerHoneys.at(-1).x, lanes[2]);
    game.elapsed = 115;
    game.advancePowerHoneys(0);
    assert.equal(game.powerHoneys.length, 3);
    game.reset();
    game.advancePowerHoneys(0);
    assert.equal(game.powerHoneys.length, 0);
    game.elapsed = times[0];
    game.advancePowerHoneys(0);
    assert.equal(game.powerHoneys.length, 1);
    assert.equal(game.powerLevel, 1);
    game.elapsed = 96;
    game.advancePowerHoneys(0);
    assert.equal(game.powerHoneys.length, 2);
  }
});

test('Bumble flies through the player harmlessly and lines up with each drop', () => {
  for (const stage of [1, 2]) {
    const game = new Game({ stage, powerEnabled: true, bridgeEnabled: false });
    for (const [i, time] of (stage === 1 ? [5, 14, 65] : [6, 17, 65]).entries()) {
      if (i === 2) {
        game.elapsed = 60;
        game.defeatBoss({kind:FLOWER_GUARD,x:270,y:180});
      }
      const lane = (stage === 1 ? [160, 270, 380] : [380, 160, 270])[i];
      const crossing = time - (i === 1 ? lane - 92 : 448 - lane) / 200;
      game.elapsed = crossing - 1.29;
      const start = game.powerCourier();
      assert.ok(i === 1 ? start.x < 0 : start.x > 540);
      assert.equal(start.size, 188);
      game.elapsed = crossing - .4;
      const descending = game.powerCourier();
      assert.ok(descending.size < start.size && descending.size > 68);
      assert.ok(descending.y > start.y && descending.y < 412);
      game.elapsed = time;
      const courier = game.powerCourier();
      assert.equal(courier.size, 68);
      assert.equal(courier.flipX, i === 1);
      Object.assign(game.player, { x: courier.x, y: courier.y });
      game.advanceHazards(0);
      assert.equal(game.hp, game.pilot.maxHp);
      game.advancePowerHoneys(0);
      assert.equal(game.powerHoneys.at(-1).x, courier.x);
      assert.ok(game.powerHoneys.at(-1).y > courier.y);
      game.elapsed += .12;
      const bounce = game.powerCourier();
      assert.ok(bounce.y < courier.y - 20);
      assert.ok(i === 1 ? bounce.x > courier.x : bounce.x < courier.x);
      game.elapsed = crossing + 2.51;
      assert.equal(game.powerCourier(), null);
    }
  }
});

test('only actual damage costs one level, with a floor of one and a clean retry', () => {
  const game = new Game({ powerEnabled: true });
  game.setPowerLevel(4, true);
  game.bossProtection = 1;
  game.hit();
  assert.equal(game.powerLevel, 4);
  game.bossProtection = 0;
  for (const expected of [3, 2, 1, 1]) {
    game.player.invincible = 0;
    game.hit();
    game.hit();
    assert.equal(game.powerLevel, expected);
    assert.equal(game.powerNoticeUntil, 0);
  }
  assert.equal(game.hp, game.pilot.maxHp - 4);
  game.setPowerLevel(4);
  game.reset();
  assert.equal(game.powerLevel, 1);
  assert.equal(game.powerCourier(), null);
});

test('contact upgrades new shots, queues the pickup SE, and counts each item once', () => {
  const game = new Game({ powerEnabled: true });
  game.shootPlayer(false);
  const oldShot = game.shots[0];
  game.elapsed = 45;
  game.defeatBoss({kind:FLOWER_GUARD,x:270,y:180});
  game.elapsed = 50;
  game.advancePowerHoneys(.25);
  assert.equal(game.powerHoneys[0].y, 460);
  for (let level = 2; level <= 4; level++) {
    const item = game.powerHoneys[0];
    game.player.x = item.x;
    game.player.y = item.y;
    game.sounds.clear();
    game.advancePowerHoneys(0);
    assert.equal(game.powerLevel, level);
    assert.equal(game.powerHoneys.length, 4 - level);
    assert.ok(game.sounds.has(level === 4 ? 'full-power' : 'power-up'));
    game.advancePowerHoneys(0);
    assert.equal(game.powerLevel, level);
    if (level === 2) {
      game.shootPlayer(false);
      assert.equal(oldShot.damage ?? 1, 1);
      assert.equal(game.shots.at(-1).damage, 1.25);
    }
  }
  assert.equal(game.score, 0);
});

test('carried full power awards 10000 once and plays a pickup SE, and missed items expire', () => {
  const game = new Game({ stage: 2, powerEnabled: true, bridgeEnabled: false });
  game.setPowerLevel(4);
  game.elapsed = 6;
  game.advancePowerHoneys(0);
  Object.assign(game.player, game.powerHoneys[0]);
  game.advancePowerHoneys(0);
  assert.equal(game.powerLevel, 4);
  assert.ok(game.sounds.has('full-power'));
  game.advancePowerHoneys(0);
  assert.equal(game.score, 10000);
  assert.ok(game.powerBonus);
  assert.equal(game.powerHoneys.length, 0);
  game.elapsed = 17;
  game.advancePowerHoneys(0);
  game.powerHoneys[0].y = HEIGHT + 18;
  game.advancePowerHoneys(.25);
  assert.equal(game.powerHoneys.length, 0);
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

test('each stream delivery waits for bridge clearance and resurfacing before the midboss', () => {
  for (const y of [60, 600, 940]) for (const dive of [true, false]) {
    const game = new Game({stage:2, powerEnabled:true});
    game.player.y = y;
    for (let frame=1; frame<=42*60; frame++) {
      game.elapsed = frame/60;
      game.streamDistance = game.elapsed*76;
      game.advanceBridges(1/60);
      if (dive) game.dive();
      if (game.powerCourier()) {
        assert.equal(game.diveAmount, 0);
        assert.equal(game.bridgePasses[game.powerDrops.length-1].state, 'done');
      }
    }
    assert.equal(game.powerDrops.length, 2);
    assert.ok(game.powerDrops[1][0] < 42);
  }
});
