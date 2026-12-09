
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { Game, FLOWER_GUARD, HORNET_QUEEN, STREAM_PATTERN_HEIGHT } = require('../js/game.js');
const step = 1 / 60;

test('forest scroll wraps with the tree pattern and accelerates for the ace', () => {
  const game = new Game({ stage: 2 });
  game.scroll = STREAM_PATTERN_HEIGHT - .5;
  game.update(step);
  assert.ok(game.scroll > 0 && game.scroll < 1);
  game.boss = game.spawn(HORNET_QUEEN, 270, -110);
  const before = game.scroll;
  game.update(step, { slow: true });
  assert.equal(game.scroll - before, 300 * step);
  game.reset(1);
  assert.equal(game.stage, 2);
  assert.equal(game.characterId, 1);
  assert.equal(game.environmentTime, 0);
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

test('ace fires weaving lanes and can clear without a queen event', () => {
  const game = new Game({ stage: 2 });
  const ace = game.boss = game.spawn(HORNET_QUEEN, 270, 192);
  game.shootEnemy(ace);
  assert.equal(game.bullets.length, 9);
  const bullet = game.bullets[4];
  game.advanceHazards(step);
  const firstOffset = bullet.weave.offset;
  assert.ok(Math.abs(firstOffset) < 7);
  for (let i = 0; i < 8; i++) game.advanceHazards(step);
  assert.notEqual(Math.sign(bullet.weave.offset - firstOffset), 0);
  ace.hp = 0;
  game.resolveKills();
  assert.ok(game.victory);
  assert.equal(game.defeatedQueen, null);
  assert.equal(game.gems.length, 100);
  game.gems.length = 0;
  const scroll = game.scroll;
  for (let i = 0; i < 45; i++) game.update(step);
  assert.equal(game.outcome, 'clear');
  assert.equal(game.scroll, scroll);
  assert.ok(game.environmentTime > 0);
});
