import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';

const { Game, FLOWER_GUARD, HORNET_QUEEN } = createRequire(import.meta.url)('../js/game.js');
const dt = 1 / 60;

test('Weaver cries, turns, releases gems once and clears after her voice ends', () => {
  const g = new Game({ stage: 3 });
  const boss = g.spawn(HORNET_QUEEN, 180, 200);
  g.enemies = [];
  g.defeatBoss(boss);
  g.beginQueenEscape({ voiced: true });
  let launches = 0;
  for (let i = 1; i <= 370; i++) {
    g.sounds.clear();
    g.update(dt);
    if (g.sounds.has('queen-escape')) {
      launches++;
      assert.equal(i, 184);
    }
    if (i === 170) assert.ok(Math.abs(boss.x - 270) < 7);
    if (i === 215) assert.ok(!g.queenGemsReleased && boss.y < 200);
    if (i === 216) assert.equal(g.gems.length, 100);
    if (i === 285) assert.equal(g.defeatedQueen, null);
    assert.equal(g.outcome, i < 370 ? null : 'clear');
  }
  assert.equal(launches, 1);
  g.reset(0);
  assert.equal(g.weaverExit, null);
});

test('Silkwood has both enemy types, two power drops and a single guardian', () => {
  const g = new Game({ stage: 3, powerEnabled: true });
  const seen = new Set();
  for (let i = 0; i < 2402; i++) {
    g.elapsed = i * dt;
    g.updateStage(dt);
    g.advanceEnemies(dt);
    g.resolveKills();
    for (const enemy of g.enemies) seen.add(enemy.kind);
    if (i < 2400) assert.equal(g.boss, null);
  }
  assert.deepEqual([...seen], [0, 1, FLOWER_GUARD]);
  assert.equal(g.powerDrops.length, 2);
  assert.equal(g.wave, 13);
  assert.equal(g.bossChanceTicks, null);
  assert.equal(g.nextBoss, HORNET_QUEEN);
  assert.equal(g.enemies.length, 1);
  assert.ok(g.sounds.has('boss-warning'));
});

for (const pilot of [0, 1]) {
  test('Silkwood pilot ' + pilot + ' continues after the guardian, fights Weaver and can retry', () => {
    const g = new Game({stage:3, powerEnabled:true});
    g.reset(pilot);
    g.elapsed = 40;
    g.updateStage(dt);
    const boss = g.boss;
    boss.y = 245;
    g.shootEnemy(boss);
    assert.equal(g.bullets.length, 12);
    boss.hp = 1;
    if (pilot) g.bomb();
    else {
      g.damageByShot(boss, 1);
      g.resolveKills();
    }
    assert.equal(g.victory, false);
    assert.ok(g.recovery);
    assert.equal(g.powerDrops.length, 3);
    assert.equal(g.bossDelay, 16);
    assert.equal(g.gems.length, 30);
    assert.equal(g.bullets.length, 0);
    assert.equal(g.outcome, null);
    g.wave = 13;
    g.player.invincible = 20;
    for (let i = 0; i < 959; i++) g.update(dt);
    assert.equal(g.boss, null);
    assert.equal(g.wave, 17);
    g.update(dt);
    const weaver = g.boss;
    assert.equal(weaver.kind, HORNET_QUEEN);
    assert.equal(g.enemies.length, 1);
    assert.equal(g.bossChanceTicks, 0);
    g.protectBossEntrance();
    for (let i=0; i<120; i++) g.update(dt);
    assert.equal(g.bossChanceTicks, 0);
    assert.equal(g.bossHitAge(), null);
    g.damageByShot(weaver, 1);
    assert.equal(g.bossHitAge(), 0);
    g.shotTimer = 2;
    for (let i=0; i<48; i++) g.update(dt);
    assert.ok(g.bullets.length);
    assert.equal(g.bossHitAge(), null);
    if (pilot) { weaver.hp = 99; g.bomb(); }
    else { g.damageByShot(weaver, weaver.hp); g.resolveKills(); }
    assert.equal(g.bossChanceBonus, 200000);
    assert.equal(g.bullets.length, 0);
    assert.equal(g.victory, true);
    g.update(dt);
    assert.equal(g.escapeTime, null);
    const score = g.score;
    g.beginQueenEscape();
    for (let i=0; i<300; i++) g.update(dt);
    assert.equal(g.outcome, 'clear');
    assert.equal(g.score, score + 100*500 + g.hp*2000 + g.bombs*10000);
    g.reset();
    assert.equal(g.stage, 3);
    assert.equal(g.characterId, pilot);
    assert.equal(g.score, 0);
    assert.equal(g.nextBoss, FLOWER_GUARD);
    assert.equal(g.environmentTime, 0);
  });
}
