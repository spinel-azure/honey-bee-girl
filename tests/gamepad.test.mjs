import test from 'node:test';
import assert from 'node:assert/strict';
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
