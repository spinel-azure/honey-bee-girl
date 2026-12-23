
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { Game, FLOWER_GUARD, HORNET_QUEEN, STREAM_PATTERN_HEIGHT } = require('../js/game.js');
const step = 1 / 60;

for (const [stage, name] of [[1, 'Vespa'], [2, 'Ace']]) {
  test(name + ' HUD reacts to actual damage and bridges laser pulses without restarting', () => {
    const game = new Game({ stage });
    game.reset(1);
    const boss = game.boss = game.spawn(HORNET_QUEEN, 270, 200);
    game.bossProtection = 1;
    game.damageByShot(boss, 1);
    assert.equal(game.bossHitAge(), null);
    game.bossProtection = 0;
    game.damageByShot(game.spawn(0, 90, 200), 1);
    assert.equal(game.bossHitAge(), null);
    for (const age of [0, .15, .30]) {
      boss.age = age;
      game.shootPlayer(true);
      game.advanceLaser();
      assert.equal(game.bossHitAge(), age);
    }
    boss.age = .48;
    assert.equal(game.bossHitAge(), null);
    game.bomb();
    assert.equal(game.bossHitAge(), 0);
    game.reset();
    assert.equal(game.bossHitAge(), null);
  });
}

test('forest scroll wraps with the tree pattern and accelerates for the ace', () => {
  const game = new Game({ stage: 2 });
  game.scroll = STREAM_PATTERN_HEIGHT - .5;
  game.update(step);
  assert.ok(game.scroll > 0 && game.scroll < 1);
  game.boss = game.spawn(HORNET_QUEEN, 270, -110);
  const before = game.scroll;
  game.update(step, { slow: true });
  assert.equal(game.scroll - before, 300 * step);
  assert.ok(Math.abs(game.streamDistance - (76 + 300) * step) < 1e-9);
  game.reset(1);
  assert.equal(game.stage, 2);
  assert.equal(game.characterId, 1);
  assert.equal(game.environmentTime, 0);
  assert.equal(game.streamDistance, 0);
  assert.equal(game.scroll, 0);
});

test('ripple guard fires an expanding ring and drops the usual recovery', () => {
  const game = new Game({ stage: 2 });
  const guard = game.boss = game.spawn(FLOWER_GUARD, 270, 235);
  game.shootEnemy(guard);
  assert.equal(game.bullets.length, 19);
  assert.ok(game.bullets.every(bullet => Math.abs(Math.hypot(bullet.vx, bullet.vy) - 139) < .001));
  guard.hp = 0;
  game.resolveKills();
  assert.equal(game.boss, null);
  assert.equal(game.bullets.length, 0);
  assert.equal(game.recovery.origin, 270);
  assert.equal(game.gems.length, 30);
});

test('ace turns, releases gems once at the first rear pose and then clears', () => {
  const game = new Game({ stage: 2 });
  const ace = game.boss = game.spawn(HORNET_QUEEN, 270, 192);
  game.shootEnemy(ace);
  assert.equal(game.bullets.length, 7);
  for (let i = 0; i < 50; i++) game.advanceHazards(step);
  assert.ok(game.bullets.every(bullet => Math.abs(bullet.x - bullet.weave.lane) <= 16));
  assert.ok(Math.abs(game.bullets[3].x - game.bullets[2].x - 132) < .001);
  const firstOffset = game.bullets[0].x - game.bullets[0].weave.lane;
  for (let i = 0; i < 8; i++) game.advanceHazards(step);
  assert.notEqual(game.bullets[0].x - game.bullets[0].weave.lane, firstOffset);
  ace.hp = 0;
  game.resolveKills();
  assert.ok(game.victory);
  assert.equal(game.defeatedQueen, null);
  assert.equal(game.gems.length, 0);
  const scroll = game.scroll;
  game.update(step);
  assert.equal(game.aceRetreatTime, null);
  game.beginAceEscape();
  for (let i = 0; i < 12; i++) game.update(step);
  assert.equal(game.gems.length, 0);
  game.update(step);
  assert.equal(game.gems.length, 100);
  game.beginAceEscape();
  game.gems.length = 0;
  for (let i = 0; i < 150; i++) game.update(step);
  assert.equal(game.gems.length, 0);
  assert.equal(game.outcome, 'clear');
  assert.equal(game.scroll, scroll);
  assert.ok(game.environmentTime > 0);
});

test('Ace turns, launches once, drops the gems and waits for the farewell', () => {
  const game = new Game({ stage: 2 });
  const boss = game.spawn(HORNET_QUEEN, 150, 200);
  game.enemies = [];
  game.defeatBoss(boss);
  game.beginAceEscape({ voiced: true });
  let launches = 0;
  for (let i = 1; i <= 240 && !game.outcome; i++) {
    game.sounds.clear();
    game.update(step);
    if (game.sounds.has('queen-escape')) {
      launches++;
      assert.equal(i, 99);
      assert.equal(boss.x, 270);
    }
    if (i === 110) assert.ok(boss.y < 200 && !game.aceGemsReleased);
    if (i === 120) assert.equal(game.gems.length, 100);
    if (i === 152) assert.equal(game.defeatedAce, null);
    assert.equal(game.outcome, i < 222 ? null : 'clear');
  }
  assert.equal(launches, 1);
  assert.equal(game.outcome, 'clear');
  game.reset(0);
  assert.equal(game.aceExit, null);
});

test('both pilots can follow the moving ace gap at slow speed, even in the final phase', () => {
  for (const id of [0, 1]) {
    const game = new Game({ stage: 2 });
    game.reset(id);
    const ace = game.spawn(HORNET_QUEEN, 270, 192);
    ace.hp = ace.maxHp * .4;
    let fire = 0;
    for (let tick = 0; tick < 20 * 60; tick++) {
      const time = tick * step;
      ace.x = 270 + 155 * Math.sin(time * 1.37);
      ace.y = 192 + 42 * Math.sin(time * 2.1);
      if (fire <= 0) {
        ace.fire = 0;
        game.shootEnemy(ace);
        fire += ace.fire;
      }
      fire -= step;

      const rowY = Math.max(...game.bullets.filter(bullet => bullet.y < game.player.y + 12).map(bullet => bullet.y));
      const row = game.bullets.filter(bullet => bullet.y === rowY);
      if (row[0]?.weave.age >= .82) {
        const next = row.findIndex((bullet, i) => i > 0 && bullet.x - row[i - 1].x > 100);
        if (next > 0) {
          const gap = (row[next].x + row[next - 1].x) / 2;
          const dx = Math.max(-1, Math.min(1, (gap - game.player.x) / (game.pilot.slowSpeed * step)));
          game.moveWithInput(step, { dx, dy: 0, slow: true });
        }
      }
      game.advanceHazards(step);
    }
    assert.equal(game.hp, game.pilot.maxHp);
  }
});

test('each bridge has its own dive window and can deal damage only once', () => {
  const game = new Game({ stage: 2 });
  game.streamDistance = 835;
  game.advanceBridges(step);
  assert.equal(game.bridgePasses[0].state, "warning");
  game.dive();
  for (let i = 0; i < 30; i++) game.advanceBridges(step);
  assert.equal(game.diveAmount, 1);
  game.streamDistance = 1080;
  game.advanceBridges(step);
  assert.equal(game.bridgePasses[0].state, "done");
  assert.equal(game.hp, game.pilot.maxHp);
  game.streamDistance = 2200;
  game.advanceBridges(step);
  assert.equal(game.bridgePasses[1].state, "warning");
  for (let i = 0; i < 110; i++) game.advanceBridges(step);
  game.dive();
  assert.equal(game.bridgePasses[1].state, "missed");
  game.streamDistance = 2220;
  game.advanceBridges(step);
  assert.equal(game.hp, game.pilot.maxHp - 1);
  game.player.invincible = 0;
  game.advanceBridges(step);
  assert.equal(game.hp, game.pilot.maxHp - 1);
  assert.ok(game.bridgePasses[1].farStart === null);
  game.streamDistance = 2350;
  game.advanceBridges(step);
  assert.equal(game.bridgePasses[1].farStart, 2350);
  game.reset();
  assert.ok(game.bridgePasses.every(bridge => bridge.state === "waiting"));
});
