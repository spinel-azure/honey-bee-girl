import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import createGamepad from '../js/gamepad.js';

function fixture() {
  const pad = {
    connected: true,
    mapping: 'standard',
    axes: [0, 0],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
  };
  return { pad, controller: createGamepad(() => [null, pad]) };
}

test('discovers an unmapped controller after connection and prefers a standard pad', () => {
  const raw = fixture().pad;
  raw.mapping = '';
  raw.axes[0] = 1;
  raw.buttons[1].pressed = true;
  const standard = fixture().pad;
  const devices = [];
  const controller = createGamepad(() => devices);
  assert.equal(controller.poll().dx, 0);
  devices.push(raw);
  assert.equal(controller.poll().secondary, true);
  assert.equal(controller.poll().dx, 1);
  devices.push(standard);
  assert.equal(controller.poll().dx, 0);
  raw.connected = standard.connected = false;
  assert.equal(controller.poll().dx, 0);
});

test('standard pad applies a stick dead zone, preserves analog speed and prioritizes the D-pad', () => {
  const { pad, controller } = fixture();
  pad.axes[0] = .1;
  assert.equal(controller.poll().dx, 0);
  pad.axes[0] = .61;
  assert.ok(Math.abs(controller.poll().dx - .5) < 1e-9);
  pad.buttons[12].pressed = true;
  const movement = controller.poll();
  assert.deepEqual([movement.dx, movement.dy, movement.menuStep], [0, -1, -1]);
  assert.equal(controller.poll().menuStep, 0);
  pad.connected = false;
  assert.equal(controller.poll().dy, 0);
});

test('ACTION uses the west face button once per press and ignores held input on resume', () => {
  const { pad, controller } = fixture();
  pad.buttons[2].pressed = true;
  const first = controller.poll();
  assert.equal(first.action, true);
  assert.equal(first.secondary, false);
  assert.equal(controller.poll().action, false);
  controller.suspend();
  assert.equal(controller.poll().action, false);
  pad.buttons[2].pressed = false;
  controller.poll();
  pad.buttons[2].pressed = true;
  assert.equal(controller.poll().action, true);
});

test('only fires single-press actions on button edges and waits for neutral controls after losing focus', () => {
  const { pad, controller } = fixture();
  pad.buttons[1].pressed = true;
  pad.buttons[4].pressed = true;
  assert.equal(controller.poll().secondary, true);
  const held = controller.poll();
  assert.equal(held.secondary, false);
  assert.equal(held.slow, true);
  controller.suspend();
  pad.buttons[9].pressed = true;
  assert.equal(controller.poll().pause, false);
  for (const button of pad.buttons) button.pressed = false;
  controller.poll();
  pad.buttons[9].pressed = true;
  assert.equal(controller.poll().pause, true);
});

test('escape input fires on horizontal edges after the pad returns to neutral', () => {
  const { pad, controller } = fixture();
  controller.suspend();
  pad.axes[0] = 1;
  assert.equal(controller.poll().horizontalPress, undefined);
  pad.axes[0] = 0;
  controller.poll();
  pad.axes[0] = -.54;
  assert.equal(controller.poll().horizontalPress, undefined);
  pad.axes[0] = -.55;
  assert.equal(controller.poll().horizontalPress, -1);
  assert.equal(controller.poll().horizontalPress, undefined);
  pad.axes[0] = .7;
  assert.equal(controller.poll().horizontalPress, 1);
  pad.buttons[14].pressed = true;
  assert.equal(controller.poll().horizontalPress, -1);
  assert.equal(controller.poll().horizontalPress, undefined);
});

test('boss intro preserves held movement without repeating bomb or action on replay and skip', () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const finish = main.slice(main.indexOf('  function finishBossEvent('), main.indexOf('  function pause()'));
  for (const skipped of [false, true]) for (const stage of [1, 2]) {
    const { pad, controller } = fixture();
    if (stage === 1) pad.axes[0] = .8;
    else pad.buttons[15].pressed = true;
    for (const id of [1, 2, 4]) pad.buttons[id].pressed = true;
    const held = controller.poll();
    const noop = () => {};
    const context = {
      skipped, queenEventTime: 1, queenEvent: { close: noop },
      queenDefeat: {}, aceDefeat: {}, weaverDefeat: {}, blumeDefeat: {},
      gamepad: controller, game: { stage, protectBossEntrance: noop },
      audio: { stopVoice: noop, finishQueenIntro: noop }, input: { reset: noop },
      eventScenes: { complete: noop }, bossSceneId: noop, accumulator: 0, screen: 'queen-event',
    };
    vm.runInNewContext(finish + '\nfinishBossEvent({ skipped });', context);
    assert.equal(context.screen, 'play');
    const resumed = controller.poll();
    assert.ok(resumed.dx > 0);
    assert.equal(resumed.dx, held.dx);
    assert.equal(resumed.slow, true);
    assert.equal(resumed.secondary, false);
    assert.equal(resumed.action, false);
    pad.buttons[9].pressed = true;
    assert.equal(controller.poll().pause, true);
  }
});
