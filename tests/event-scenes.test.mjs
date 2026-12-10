
import { createRequire } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { createEventScenes } = require('../js/event-scenes.js');
const { Game, HORNET_QUEEN, BOSS_EVENT_PROTECTION_SECONDS } = require('../js/game.js');
const dt = 1 / 60;

test('event modes and completed history persist separately per stage, boss and phase', () => {
  const records = new Map();
  const storage = () => ({ getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) });
  let settings = createEventScenes(storage);
  assert.equal(settings.mode, 'FIRST ONLY');
  assert.equal(settings.shouldPlay(1, 3, 'before'), true);
  settings.cycle();
  assert.equal(settings.mode, 'SKIP');
  assert.equal(settings.shouldPlay(1, 3, 'before'), false);
  settings = createEventScenes(storage);
  assert.equal(settings.mode, 'SKIP');
  settings.cycle();
  assert.equal(settings.mode, 'ALWAYS');
  settings.complete(1, 3, 'before');
  assert.equal(settings.shouldPlay(1, 3, 'before'), true);
  settings.cycle();
  settings = createEventScenes(storage);
  assert.equal(settings.mode, 'FIRST ONLY');
  assert.equal(settings.shouldPlay(1, 3, 'before'), false);
  assert.equal(settings.shouldPlay(1, 3, 'after'), true);
  assert.equal(settings.shouldPlay(2, 3, 'before'), true);
  assert.equal(settings.shouldPlay(1, 4, 'before'), true);
});

test('unavailable storage still remembers settings and history during the session', () => {
  const settings = createEventScenes(() => { throw new Error('blocked'); });
  settings.complete(1, 3, 'after');
  assert.equal(settings.shouldPlay(1, 3, 'after'), false);
  settings.cycle();
  assert.equal(settings.mode, 'SKIP');
});

test('player, projectiles, laser, bombs and Queen Chance respect mutual protection', () => {
  for (const id of [0, 1]) {
    const game = new Game();
    game.reset(id);
    game.elapsed = 40;
    game.queenStart = 2400;
    game.nextBoss = null;
    const queen = game.boss = game.spawn(HORNET_QUEEN, 270, 675);
    queen.fire = Infinity;
    game.player.invincible = 2.05;
    game.protectBossEntrance();
    assert.equal(game.bossProtection, BOSS_EVENT_PROTECTION_SECONDS);
    assert.equal(game.player.invincible, 2.05);
    game.player.invincible = 0;
    game.dragMove(0, -190);
    game.hit();
    assert.equal(game.hp, game.pilot.maxHp);
    game.player.y = 790;
    game.enemyBullet(270, 790, 0, 0, 5, 'red');
    game.advanceHazards(dt);
    assert.equal(game.hp, game.pilot.maxHp);
    game.shots = [{ x: queen.x, y: queen.y, vx: 0, vy: 0, damage: 2 }];
    game.advanceShots(dt);
    assert.equal(game.shots.length, 0);
    game.laserPulse = true;
    game.advanceLaser();
    assert.equal(game.laserPulse, false);
    game.bomb();
    assert.equal(game.bombs, 3);
    assert.equal(queen.hp, queen.maxHp);
    assert.equal(game.score, 0);
    assert.equal(game.hitChain.count, 0);
    assert.equal(game.sounds.has('boss-hit'), false);
    game.bullets.length = 0;
    for (let i = 0; i < 119; i++) game.update(dt, { slow: true });
    assert.ok(game.bossProtection > 0);
    assert.equal(game.queenElapsedTicks(), 0);
    game.update(dt, { slow: true });
    assert.equal(game.bossProtection, 0);
    assert.equal(game.queenElapsedTicks(), 0);
    assert.equal(queen.hp, queen.maxHp);
    assert.equal(game.bombs, 3);
    game.update(dt);
    assert.equal(game.queenElapsedTicks(), 1);
    const before = queen.hp;
    game.damageByShot(queen, 2);
    assert.equal(queen.hp, before - 2);
    game.bomb();
    assert.equal(game.bombs, 2);
    game.reset(id);
    assert.equal(game.bossProtection, 0);
    assert.equal(game.queenProtectionElapsed, 0);
  }
});
