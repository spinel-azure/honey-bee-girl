import test from 'node:test';
import assert from 'node:assert/strict';
import engine from '../js/game.js';

const dt = 1/60;
function battle(pilot = 0, hp = 710) {
  const g = new engine.Game({stage:4, powerEnabled:true});
  g.reset(pilot);
  g.streamDistance = 36 * engine.GREENHOUSE.speed;
  g.bridgePasses = g.bridgePasses.slice(2);
  g.powerDrops = [];
  g.update(dt);
  assert.equal(g.boss.maxHp, 710);
  g.boss.hp = hp;
  g.boss.age = 2.3;
  g.boss.fire = g.shotTimer = 60;
  return g;
}

function tick(g,n) {
  for (let i = 0; i < n; i++) g.update(dt);
}

function catchPilot(g) {
  for (let i = 0; i < 150 && !g.capture && !g.outcome; i++) g.update(dt);
  assert.ok(g.capture || g.outcome);
}

for (const pilot of [0,1]) {
  test('vines: pilot '+pilot+' can break free on the last tick with eight alternating inputs', () => {
    const g = battle(pilot);
    catchPilot(g);
    const {x,y} = g.player;
    const bombs = g.bombs;
    g.bomb();
    g.dragMove(100,100);
    assert.equal(g.bombs,bombs);
    assert.deepEqual([g.player.x,g.player.y],[x,y]);
    g.shotTimer = 0;
    g.update(dt,{slow:true});
    assert.ok(!g.laserActive && !g.shots.length);
    for (let i=0; i<7; i++) {
      const dir = (pilot+i)%2 ? 1 : -1;
      g.escapeInput(dir);
      g.escapeInput(dir);
    }
    tick(g,148);
    assert.equal(g.capture.count,7);
    g.escapeInput(pilot ? -1 : 1);
    assert.ok(!g.capture && g.boss.vines.result.escaped);
    assert.equal(g.player.invincible,1.5);
    assert.equal(g.hp,g.pilot.maxHp-1);
    g.update(dt);
    assert.ok(g.sounds.has('player-shot'));
    tick(g,91);
    assert.equal(g.player.invincible,0);
  });

  test('vines: pilot '+pilot+' takes one hit through bite, chew and spit', () => {
    const g = battle(pilot);
    catchPilot(g);
    for (let i=0; i<7; i++) g.escapeInput(i%2 ? -1 : 1);
    tick(g,150);
    g.escapeInput(-1);
    assert.equal(g.capture.count,7);
    const sounds = [];
    for (let i=0; i<113; i++) {
      g.sounds.clear();
      g.enemyBullet(g.player.x,g.player.y,0,0,6,'red');
      g.update(dt);
      sounds.push(...[...g.sounds].filter(s=>s.startsWith('vine-')));
    }
    assert.deepEqual(sounds,['vine-bite','vine-chew','vine-chew','vine-chew','vine-spit']);
    assert.equal(g.hp,g.pilot.maxHp-1);
    assert.ok(!g.capture && !g.boss.vines.result.escaped);
    assert.deepEqual([g.player.x,g.player.y,g.player.invincible],[270,677,1.5]);
  });
}

test('vines: decide arm count once per cycle and reverse the opening side', () => {
  for (const hp of [363,355,347]) {
    const g = battle(0,hp);
    g.player.invincible = 8;
    tick(g,100);
    const v = g.boss.vines;
    assert.equal(v.poses.length,hp>355 ? 1 : 2);
    g.boss.hp = 310;
    tick(g,10);
    assert.equal(v.arms.length,hp>355 ? 1 : 2);
    tick(g,160);
    assert.equal(g.boss.vines.first,1);
    assert.equal(g.boss.vines.arms.length,2);
    assert.ok(!g.capture);
  }
});

test('vines: lock just before launch and track only during the first half of extension', () => {
  const g = battle();
  tick(g,113);
  const arm = g.boss.vines.arms[0];
  assert.equal(arm.lock,undefined);
  tick(g,1);
  assert.equal(arm.lock.x,270);
  g.player.x = 370;
  tick(g,2);
  assert.equal(arm.lock.x,270);
  tick(g,1);
  assert.equal(arm.lock.x,294);
  tick(g,9);
  const aim = arm.lock.x;
  assert.ok(aim > 294 && aim < 370);
  g.player.x = 110;
  tick(g,9);
  assert.equal(arm.lock.x,aim);
  const tip = g.boss.vines.poses[0].points.at(-1);
  assert.ok(Math.hypot(tip.x-aim,tip.y-arm.lock.y) < 2);
});

test('vines: stopping after the first strike gets caught, reversing evades both', () => {
  for (const reverse of [false,true]) {
    const g = battle(0,330);
    g.shots = [];
    g.player.x = 175;
    g.player.y = 733;
    for (let i=0; i<190 && !g.capture; i++) {
      const dx = i<87 ? 0 : i<149 ? 1 : reverse ? -1 : 0;
      g.update(dt,{dx,slow:true});
    }
    assert.equal(g.capture?.side,reverse ? undefined : 1);
  }
});

test('vines: the second arm tracks the dodge and only the striking arm can grab', () => {
  const g = battle(0,355);
  g.player.x = 110;
  tick(g,126);
  g.player.x = 400;
  tick(g,18);
  const [left,right] = g.boss.vines.arms;
  assert.deepEqual([left.lock.x,right.lock.x],[110,400]);
  tick(g,48);
  assert.equal(g.capture.side,1);
  assert.equal(g.boss.vines.poses.length,1);
  assert.equal(g.boss.vines.arms.length,0);
});

test('vines: first contact cancels the delayed strike, kill and reset release the pilot', () => {
  const g = battle(1,355);
  catchPilot(g);
  assert.equal(g.capture.side,-1);
  assert.equal(g.boss.vines.arms.length,0);
  const before = g.score;
  g.boss.hp = 0;
  g.resolveKills();
  assert.ok(!g.capture && !g.boss);
  assert.equal(g.gems.length,30);
  assert.equal(g.score-before,6800);
  assert.ok(g.recovery);
  g.reset();
  assert.ok(!g.capture && !g.outcome);
});

test('vines: fatal contact ends the game without locking controls', () => {
  const g = battle();
  g.hp = 1;
  catchPilot(g);
  assert.equal(g.outcome,'over');
  assert.ok(!g.capture);
});
