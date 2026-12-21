import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/enemy-flight.js', import.meta.url), 'utf8');

function flight(stage) {
  const masks = new WeakMap();
  const document = {
    createElement() {
      const ops = [];
      const ctx = {
        drawImage(image, x, y) { ops.push([image, x, y]); },
        clearRect() { ops.length = 0; },
        rotate(angle) { ops.push(angle); },
        fillRect() {}, save() {}, restore() {}, translate() {}, setTransform() {}, scale() {},
      };
      return { ops, getContext: () => ctx };
    },
  };
  const create = vm.runInNewContext(source + '\ncreateEnemyFlight', { document });
  return { ...create({}, stage, masks), masks };
}

test('garden and stream formations reuse three wing poses in both directions', () => {
  for (const [stage, kind] of [[1, 0], [2, 0], [2, 1]]) {
    const { frame, masks } = flight(stage);
    const poses = [0, .06, .12, .18, .24].map(age => frame({ kind, age }));
    assert.equal(new Set(poses).size, 3);
    assert.equal(poses[1], poses[3]);
    assert.equal(poses[0], poses[4]);
    for (const pose of poses) assert.ok(masks.has(pose));
  }
});

test('articulated enemies rotate independent parts and refresh their shadows once per pose', () => {
  for (const [stage, kind, parts] of [[1, 1, 4], [1, 2, 4], [2, 2, 8]]) {
    const { frame, masks } = flight(stage);
    const enemy = { kind, size: kind === 1 ? 90 : 180, age: 0 };
    const image = frame(enemy);
    const shadow = masks.get(image);
    const angles = () => image.ops.filter(op => typeof op === 'number');
    const initial = angles();
    assert.equal(initial.length, parts);
    assert.equal(frame(enemy), image);
    assert.equal(shadow.ops.length, 1);
    enemy.age = 1 / 60;
    assert.equal(frame(enemy), image);
    assert.notDeepEqual(angles(), initial);
    assert.equal(shadow.ops.length, 2);
    assert.notEqual(frame({ ...enemy }), image);
  }
});
