import test from 'node:test';
import assert from 'node:assert/strict';
import engine from '../js/game.js';
import lurker from '../js/pot-lurker.js';

const { Game, GREENHOUSE, PLAYER_RADIUS } = engine;
const dt = 1 / 60;

function road() {
  const game = new Game({stage: 4});
  game.player.x = 206;
  game.player.y = 730;
  return game;
}

test('four pot ambushes follow road distance, with one cue per phase', () => {
  const game = road(), events = [];
  for (let i = 0; i < 72 * 60; i++) {
    game.streamDistance = i * dt * GREENHOUSE.speed;
    game.sounds.clear();
    lurker.update(game, GREENHOUSE);
    for (const sound of game.sounds) events.push([game.pot.tile, sound]);
    if (i === 36 * 60) assert.equal(game.pot, null);
  }
  assert.deepEqual(events, [1,2,4,7].flatMap(tile =>
    ['pot-peek','pot-lock','pot-launch','pot-return'].map(sound => [tile,sound])));
});

test('a pot locks on red, hits once, and clears on reset', () => {
  const game = road();
  for (let i = 0; i < 200; i++) game.update(dt);
  assert.ok(game.pot.hit);
  assert.equal(game.hp, game.pilot.maxHp - 1);
  game.player.invincible = 0;
  assert.equal(lurker.contact(game, PLAYER_RADIUS), false);
  game.reset(0);
  assert.equal(game.pot, null);
});

test('sidestepping on red evades the strike and a drag across the stem takes damage', () => {
  const game = road();
  for (let i = 0; i < 150; i++) game.update(dt);
  assert.equal(game.pot.frame, 3);
  assert.deepEqual(game.pot.aim, {x:206, y:730});
  assert.equal(game.pot.line.length, 0);
  game.dragMove(-120, 0);
  for (let i = 0; i < 50; i++) game.update(dt);
  assert.equal(game.pot.aim.x, 206);
  assert.equal(game.hp, game.pilot.maxHp);
  game.dragMove(330, 0);
  assert.ok(game.pot.hit);
  assert.equal(game.hp, game.pilot.maxHp - 1);
});
