import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import rules from '../js/game.js';

const script = readFileSync(new URL('../js/input.js', import.meta.url), 'utf8');

function fixture(width) {
  const canvas = new EventTarget();
  canvas.getBoundingClientRect = () => ({ left: 12, top: 16, width, height: width * 16 / 9 });
  let captured;
  canvas.setPointerCapture = id => { captured = id; };
  canvas.hasPointerCapture = id => captured === id;
  canvas.releasePointerCapture = () => { captured = undefined; };
  const field = Object.assign(new EventTarget(), { dataset: {} });
  const slowButton = Object.assign(new EventTarget(), { setAttribute() {} });
  const bombButton = new EventTarget();
  const pauseButton = new EventTarget();
  const game = new rules.Game();
  const bind = vm.runInNewContext(script + '\nbindHoneyBeeInput', {
    HoneyBeeGame: rules, window: new EventTarget(), document: new EventTarget(),
  });
  const input = bind({
    canvas, field, slowButton, bombButton, pauseButton, canPlay: () => true,
    onMove: (x, y) => game.dragMove(x, y), onBomb: () => game.bomb(),
    onPauseKey: () => input.reset(), onAutoPause: () => input.reset(),
  });
  function send(type, x, y, target = canvas, id = 1) {
    target.dispatchEvent(Object.assign(new Event(type), {
      button: 0, pointerType: 'touch', pointerId: id, clientX: x, clientY: y,
    }));
  }
  return { game, input, send, slowButton, bombButton, pauseButton };
}

for (const width of [270, 432]) {
  test('relative touch movement at CSS width ' + width, () => {
    const { game, input, send, slowButton, bombButton, pauseButton } = fixture(width);
    const pos = () => [game.player.x, game.player.y];
    send('pointerdown', 30, 40);
    assert.deepEqual(pos(), [270, 790]);
    send('pointermove', 30 + width / 10, 40 - width / 20);
    assert.deepEqual(pos(), [324, 763]);
    for (let i = 0; i < 10; i++) game.moveWithInput(1 / 60, input.read());
    assert.deepEqual(pos(), [324, 763]);
    send('pointerdown', 0, 0, slowButton, 2);
    send('pointerdown', 0, 0, bombButton, 3);
    send('pointerup', 0, 0, bombButton, 3);
    assert.equal(game.bombs, 2);
    send('pointermove', 30 + width / 5, 40 - width / 20);
    assert.ok(Math.abs(game.player.x - 347.76) < 1e-9);
    const stopped = pos();
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      send(end, 0, 0);
      send('pointermove', 90, 80);
      send('pointerdown', 60, 60);
      assert.deepEqual(pos(), stopped);
    }
    send('pointerdown', 0, 0, pauseButton, 2);
    send('pointermove', 200, 200);
    assert.deepEqual(pos(), stopped);
    assert.equal(input.read().slow, false);
    send('pointerdown', 20, 20);
    send('pointermove', width, 20);
    const edge = game.player.x;
    send('pointermove', width - 0.25, 20);
    assert.equal(game.player.x, edge - 0.25 * 540 / width);
  });
}

test('fast drag detects bullets and enemies on its path and permits a near miss', () => {
  for (const collection of ['bullets', 'enemies']) {
    const game = new rules.Game();
    game[collection].push({ x: 345, y: 800, radius: 5 });
    game.dragMove(150, 0);
    assert.equal(game.hp, rules.START_LIFE);
    game.dragMove(-150, 20);
    assert.equal(game.hp, rules.START_LIFE - 1);
    game.dragMove(150, -20);
    assert.equal(game.hp, rules.START_LIFE - 1);
  }
});
