import test from 'node:test';
import assert from 'node:assert/strict';
import engine from '../js/game.js';
import rain from '../js/glass-rain.js';

function setup(hp = 710, pilot = 0) {
  const g = new engine.Game({ stage: 4 });
  g.reset(pilot);
  g.streamDistance = 4032;
  g.bridgePasses = g.bridgePasses.slice(2);
  g.powerDrops = [];
  g.advanceAutoFire = () => {};
  g.update(1/60);
  g.boss.hp = hp;
  g.player.invincible = 300;
  return g;
}

for (const hard of [false, true]) {
  test('Glass rain timing and vine overlap at ' + (hard ? 'half' : 'full') + ' HP', () => {
    const g = setup(hard ? 355 : 710);
    const cues = {};
    let attack, overlap = false;
    for (let i = 0; i < 1100; i++) {
      g.sounds.clear();
      g.update(1/60);
      const b = g.boss;
      attack ??= b.slam;
      for (const sound of g.sounds) cues[sound] ??= i;
      if (attack && !b.slam) break;
      if (attack?.shards.length && b.vines.poses.some(p => p.t >= 1.95)) overlap = true;
    }
    assert.equal(cues['plant-slam'] - cues['plant-jump'], 78);
    assert.equal(cues['glass-rain'] - cues['plant-slam'], 30);
    assert.ok(cues['glass-floor'] > cues['glass-rain']);
    assert.equal(attack.spawned, hard ? 37 : 23);
    assert.equal(overlap, hard);
    assert.equal(g.boss.slam, null);
  });
}

test('Captured pilot is protected and crossing glass costs only one HP', () => {
  const g = setup();
  rain.nextCycle(g.boss);
  const hp = g.hp;
  const shard = { x: g.player.x - 40, y: g.player.y, r: 17 };
  g.boss.slam.shards.push(shard, {...shard});
  g.player.invincible = g.bossProtection = 0;
  const from = { x: g.player.x - 80, y: g.player.y };
  g.boss.vines = { grab: {} };
  assert.equal(rain.contact(g, from), false);
  delete g.boss.vines.grab;
  assert.equal(rain.contact(g, from), true);
  assert.equal(rain.contact(g, from), false);
  assert.equal(g.hp, hp - 1);
});

for (const pilot of [0, 1]) {
  test('Pilot ' + pilot + ' can break glass and boss defeat clears the rest', () => {
    const g = setup(710, pilot);
    const b = g.boss;
    rain.nextCycle(b);
    const target = { x: g.player.x, y: 500, r: 17 };
    b.slam.shards.push(target, { ...target, x: 30 });
    if (pilot) {
      g.laserActive = true;
      g.laserEnd = 280;
    } else g.shots.push({ ...target });
    rain.shoot(g);
    assert.equal(b.slam.shards.length, 1);
    assert.ok(g.sounds.has('glass-shot'));
    b.vines ??= {};
    b.hp = 0;
    g.resolveKills();
    assert.ok(!g.boss && !b.slam);
  });
}
