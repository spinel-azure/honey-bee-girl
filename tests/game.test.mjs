import test from 'node:test';
import assert from 'node:assert/strict';
import rules from '../js/game.js';

const { Game, WIDTH, HEIGHT, TOP, BOTTOM, PLAYER_SIZE, BULLET_LIMIT, FLOWER_GUARD, HORNET_QUEEN } = rules;

const STEP = 1 / 60;
const releaseTick = Math.ceil((rules.QUEEN_TURN_FRAME_SECONDS + rules.VESPA_PROFILE_SECONDS) / STEP);

test('gem drops scatter, home in, score once and settle before the clear tally', () => {
  for (const [kind, count] of [1, 3, 30, 100].entries()) {
    const game = new Game({ measureQueenDrop: true });
    const enemy = game.spawn(kind, 250, 170);
    enemy.hp = 0;
    game.resolveKills();
    if (kind === HORNET_QUEEN) {
      tick(game, 240);
      assert.equal(game.gems.length, 0);
      assert.equal(game.outcome, null);
      game.beginQueenEscape();
      game.beginQueenEscape();
      tick(game, releaseTick - 1);
      assert.equal(game.gems.length, 0);
      tick(game, 1);
    }
    assert.equal(game.gems.length, count);
    assert.equal(Boolean(game.recovery), kind === FLOWER_GUARD);
    const before = game.score;
    game.advanceGems(STEP);
    assert.ok(game.gems.every(gem => gem.x !== 250 || gem.y !== 170));
    if (kind === HORNET_QUEEN) {
      const oldX = game.player.x;
      tick(game, 299, { dx: 1 });
      assert.ok(game.player.x > oldX);
      assert.equal(game.score, before);
      assert.ok(game.gems.every(gem => gem.x >= 9 && gem.x <= WIDTH-9 && gem.y >= 9 && gem.y <= HEIGHT-9));
      assert.equal(game.gems.length, 100);
      assert.equal(game.outcome, null);
      tick(game, 65);
      assert.equal(game.outcome, 'clear');
      assert.equal(game.score - before - game.clearBonus.life - game.clearBonus.bomb, count * 500);
      const finalScore = game.score;
      tick(game, 120);
      assert.equal(game.score, finalScore);
      assert.ok(game.sounds.has('gem-pickup'));
      game.reset();
      assert.equal(game.gemHold, 0);
      assert.equal(game.victory, false);
      assert.equal(game.outcome, null);
      continue;
    } else {
      game.player.x = 250;
      game.player.y = 170;
      for (let i = 0; i < 100; i++) game.advanceGems(STEP);
      assert.equal(game.score - before, count * 500);
    }
    assert.equal(game.gems.length, 0);
    assert.ok(game.sounds.has('gem-pickup'));
  }
});

test('recovery awards the special bonus only when already at full health', () => {
  for (const [hp, expectedHp, bonus] of [[10, 10, 50000], [9, 10, 0], [3, 8, 0]]) {
    const game = new Game();
    game.hp = hp;
    game.score = 1200;
    game.waveTimer = 10;
    game.recovery = { origin: game.player.x, y: game.player.y, age: 0 };
    game.update(STEP);
    assert.equal(game.recovery, null);
    assert.equal(game.hp, expectedHp);
    assert.equal(game.specialBonusTimer > 0, bonus > 0);
    assert.equal(game.sounds.has('special-bonus'), bonus > 0);
    assert.equal(game.sounds.has('hp-recovery'), bonus === 0);
    tick(game, 121);
    assert.equal(game.score, 1200 + bonus);
    assert.equal(game.specialBonusTimer, 0);
  }
});

test('kill and boss-hit chains climb independently, cap, and expire during play', () => {
  const game = new Game();
  game.elapsed = 33;
  game.updateStage(0);
  assert.ok(game.sounds.delete('boss-warning'));
  game.updateStage(0);
  assert.equal(game.sounds.has('boss-warning'), false);
  const boss = game.boss;
  function hitBoss() {
    game.shots.push({ x: boss.x, y: boss.y, vx: 0, vy: 0 });
    game.advanceShots(0);
  }
  function kill() {
    game.spawn(0, 100, 100).hp = 0;
    game.resolveKills();
  }
  for (const bonus of [100, 300, 500, 800, 1000, 1000]) {
    const before = game.score;
    hitBoss();
    assert.equal(game.score - before, bonus);
    kill();
    assert.equal(game.score - before, bonus * 2 + 100);
    game.elapsed += .2;
  }
  game.elapsed += .4;
  assert.equal(game.hitChain.count, 6);
  assert.equal(game.killChain.count, 6);
  let before = game.score;
  hitBoss();
  kill();
  assert.equal(game.score - before, 100 + 1000 + 100);
  assert.deepEqual([game.hitChain.count, game.hitChain.points], [1, 100]);
  assert.deepEqual([game.killChain.count, game.killChain.points], [7, 1000]);
  game.elapsed += 1.6;
  before = game.score;
  kill();
  assert.equal(game.score - before, 200);
});

test('stage clear awards remaining HP and bombs exactly once and resets for retry', () => {
  for (const [hp, bombs] of [[1, 0], [6, 2], [10, 3]]) {
    const game = new Game();
    Object.assign(game, { hp, bombs, score: 15000, victory: true });
    game.update(STEP);
    assert.equal(game.outcome, 'clear');
    assert.deepEqual(game.clearBonus, { life: hp * 2000, bomb: bombs * 10000 });
    game.update(STEP);
    assert.equal(game.score, 15000 + hp * 2000 + bombs * 10000);
    game.reset();
    assert.equal(game.score, 0);
    assert.equal(game.clearBonus, null);
  }
});

function tick(game, count, input) {
  for (let i = 0; i < count; i++) game.update(STEP, input);
}

test('normalizes keyboard movement, keeps the sprite inside the field and switches shot spread', () => {
  const game = new Game();
  const start = { ...game.player };
  game.update(STEP, { dx: 1, dy: -1 });
  assert.ok(Math.abs(Math.hypot(game.player.x - start.x, game.player.y - start.y) - 330 * STEP) < 1e-9);
  assert.equal(game.shots.length, 4);
  game.reset();
  game.update(STEP, { dx: 1, slow: true });
  assert.ok(Math.abs(game.player.x - start.x - 145 * STEP) < 1e-9);
  assert.equal(game.shots.length, 2);
  game.reset();
  game.update(STEP, { dx: .5 });
  assert.ok(Math.abs(game.player.x - start.x - .5 * 330 * STEP) < 1e-9);
  game.move(-1000, -1000);
  assert.deepEqual([game.player.x, game.player.y], [PLAYER_SIZE / 2, TOP + PLAYER_SIZE / 2]);
  game.move(1000, 1000);
  assert.deepEqual([game.player.x, game.player.y], [WIDTH - PLAYER_SIZE / 2, BOTTOM - PLAYER_SIZE / 2]);
  assert.deepEqual([TOP, BOTTOM], [0, HEIGHT]);
});

test('horizontal movement tilts the player, including drag, and recenters after release', () => {
  const game = new Game();
  tick(game, 12, { dx: -1 });
  assert.ok(game.player.lean < -.9);
  const x = game.player.x;
  tick(game, 24);
  assert.ok(Math.abs(game.player.lean) < .01);
  assert.equal(game.player.x, x);
  game.move(20, 0);
  game.update(STEP);
  assert.ok(game.player.lean > 0);
});

test('introduces all three enemies and keeps the warning independent of the bomb timer', () => {
  const game = new Game();
  game.player.invincible = 60;
  const seen = new Set();
  for (let i = 0; i < 1981; i++) {
    game.update(STEP);
    for (const enemy of game.enemies) seen.add(enemy.kind);
    if (i === 1978) assert.equal(game.boss, null);
  }
  assert.deepEqual([...seen], [0, 1, 2]);
  assert.ok(game.warning > 2.45);
  const before = game.warning;
  game.bomb();
  assert.equal(game.warning, before);
  assert.equal(game.burst, 1.1);
  const quieter = new Game();
  quieter.elapsed = 33;
  quieter.update(STEP);
  tick(quieter, 90);
  assert.ok(quieter.warning > 0);
  assert.equal(quieter.burst, 0);
});

test('Vespa alternates flowers, mirrored spirals and aimed fans with a recovery gap', () => {
  for (const hard of [false, true]) {
    const game = new Game();
    const boss = game.spawn(HORNET_QUEEN, 270, 205);
    if (hard) boss.hp = 100;
    const groups = [];
    for (let wave = 0; wave < 9; wave++) {
      boss.fire = 0;
      game.bullets = [];
      game.shootEnemy(boss);
      groups.push(game.bullets.length);
      assert.ok(game.bullets.every(b => Math.hypot(b.vx,b.vy) <= 195));
      assert.ok(boss.fire >= .46);
      if (wave === 8) assert.ok(boss.fire > 1);
    }
    assert.deepEqual(groups, hard ? [24,24,12,12,12,12,5,5,5] : [24,24,10,10,10,10,3,3,3]);
  }
});

test('Flower Guard switches from 3-way to 5-way below 45% HP', () => {
  const game = new Game();
  const boss = game.spawn(FLOWER_GUARD, 270, 235);
  assert.equal(boss.maxHp, 550);
  for (const [hp, count, speed, spread, interval] of [
    [550, 18, 135, 1, .85], [247.5, 18, 135, 1, .85], [247, 20, 155, 2, .60],
  ]) {
    game.bullets.length = 0;
    boss.hp = hp;
    boss.fire = 0;
    const turn = boss.turn;
    game.shootEnemy(boss);
    assert.equal(boss.fire, interval);
    assert.equal(boss.turn, turn + .27);
    assert.equal(game.bullets.length, count + 2 * spread + 1);
    const aim = Math.atan2(game.player.y - boss.y, game.player.x - boss.x);
    game.bullets.forEach(({vx, vy, radius}, i) => {
      const ring = i < count;
      const angle = ring ? i * 2 * Math.PI / count + turn : aim + (i - count - spread) * .14;
      assert.equal(radius, ring ? 7 : 5);
      assert.ok(Math.abs(vx - Math.cos(angle) * (ring ? speed : 200)) < 1e-8);
      assert.ok(Math.abs(vy - Math.sin(angle) * (ring ? speed : 200)) < 1e-8);
    });
  }
});

test('enemy bullet limit still applies during Flower Guard volleys', () => {
  const game = new Game();
  game.shootEnemy(game.spawn(FLOWER_GUARD, 270, 235));
  for (let i = 0; i < BULLET_LIMIT; i++) game.enemyBullet(0, 0, 0, 1, 1, 'red');
  assert.equal(game.bullets.length, BULLET_LIMIT);
});

test('bomb scores cancelled bullets and midboss defeat leads to the animated final boss', () => {
  const game = new Game();
  game.elapsed = 33;
  game.update(STEP);
  const boss = game.boss;
  boss.hp = 100;
  game.spawn(0, 270, 320);
  game.enemyBullet(270, 400, 0, 1, 6, 'red');
  game.bomb();
  assert.equal(game.score, 5305);
  assert.equal(game.bombs, 2);
  assert.equal(game.player.invincible, 2);
  assert.equal(game.bullets.length, 0);
  assert.equal(game.enemies.length, 0);
  assert.equal(game.outcome, null);
  assert.equal(game.boss, null);
  assert.equal(game.bossBlasts.length, 3);
  assert.ok(game.sounds.has('boss-defeat'));
  game.hp = 3;
  game.player.x = game.recovery.origin;
  game.player.y = 50;
  game.update(STEP);
  assert.equal(game.hp, 8);
  assert.equal(game.recovery, null);
  tick(game, 92);
  assert.equal(game.boss, null);
  assert.ok(game.enemies.length > 0);
  game.player.invincible = 60;
  tick(game, 870);
  assert.equal(game.boss.kind, HORNET_QUEEN);
  assert.equal(game.bossBlasts.length, 0);
  assert.equal(game.outcome, null);
});

test('Vespa crosses the middle of her figure eight and stage clear waits for her retreat and the last gem', () => {
  const game = new Game();
  game.elapsed = 33;
  game.update(STEP);
  assert.equal(game.boss.kind, FLOWER_GUARD);
  game.boss.hp = 1;
  game.bomb();
  game.bossDelay = 1.5;
  game.waveTimer = 2;
  tick(game, 92);
  const queen = game.boss;
  const entrance = (205 + 110) / 80;
  for (const [seconds, x, y] of [[0, 270, 205], [1.75, 369, 269], [3.5, 410, 205], [7, 270, 205], [10.5, 130, 205]]) {
    queen.age = entrance + seconds;
    game.advanceEnemies(0);
    assert.ok(Math.abs(queen.x - x) < 1);
    assert.ok(Math.abs(queen.y - y) < 1);
  }
  queen.hp = 100;
  game.bomb();
  assert.equal(game.score, 15200 + 30 * 500 + 200000);
  assert.equal(game.outcome, null);
  assert.ok(game.victory);
  assert.equal(game.bossBlasts.length, 0);
  game.beginQueenEscape();
  const finalTime = game.elapsed;
  tick(game, releaseTick);
  const drops = game.gems.length;
  assert.equal(drops, 100);
  const beforeCollection = game.score;
  tick(game, 12);
  assert.ok(game.gems.filter(gem => gem.age < .35).every(gem => !gem.attracted));
  assert.ok(game.gems.length >= 100);
  assert.equal(game.outcome, null);
  tick(game, 42);
  assert.ok(Math.abs(queen.x-130)<1);
  assert.ok(queen.y < 205);
  assert.ok(game.gems.every(gem => gem.attracted));
  tick(game, 90);
  assert.equal(game.gems.length, 0);
  assert.equal(game.outcome, 'clear');
  assert.equal(game.score - beforeCollection, drops * 500 + game.clearBonus.life + game.clearBonus.bomb);
  assert.equal(game.elapsed, finalTime);
});

test('shots deal damage and award a kill exactly once', () => {
  const game = new Game();
  game.waveTimer = 2;
  const target = game.spawn(0, 258, 739);
  target.hp = 1;
  game.update(STEP, { slow: true });
  assert.equal(game.enemies.length, 0);
  assert.equal(game.score, 200);
  assert.ok(game.sounds.has('player-shot'));
  assert.ok(game.sounds.has('enemy-defeat'));
  game.update(STEP);
  assert.equal(game.score, 200);
});

test('hit protection expires, game over freezes updates, and retry resets the run', () => {
  const game = new Game();
  const initial = new Game();
  function collide() {
    game.enemyBullet(game.player.x, game.player.y, 0, 0, 6, 'red');
    game.update(STEP);
  }
  collide();
  assert.equal(game.hp, 9);
  assert.ok(game.sounds.has('player-hit'));
  collide();
  assert.equal(game.hp, 9);
  for (let remaining = 8; remaining >= 0; remaining--) {
    game.player.invincible = .01;
    tick(game, 1);
    collide();
    assert.equal(game.hp, remaining);
  }
  assert.equal(game.hp, 0);
  assert.equal(game.outcome, 'over');
  const finalTime = game.elapsed;
  game.update(STEP);
  assert.equal(game.elapsed, finalTime);
  game.reset();
  assert.deepEqual(game, initial);
});

test('ordinary gem pickup radius and speed depend on the pilot', () => {
  for (const [id, radius, speed] of [[0,160,780],[1,80,580]]) {
    const g = new Game();
    g.reset(id);
    const {x,y} = g.player;
    g.gems = [radius,radius+1].map(d => ({x:x+d,y,age:.24,vx:0,vy:0,attracted:false}));
    g.advanceGems(STEP);
    assert.equal(g.gems[0].attracted,true);
    assert.equal(g.gems[1].attracted,false);
    assert.ok(Math.abs(g.gems[0].x-(x+radius-speed*STEP)) < 1e-6);
  }
});

test('both pilots collect all midboss and stage boss gems even outside normal range', () => {
  for (const [kind,count] of [[FLOWER_GUARD,30],[HORNET_QUEEN,100]]) for (const id of [0,1]) {
    const g = new Game();
    g.reset(id);
    g.player.x=490;
    g.player.y=910;
    g.dropGems({kind,x:270,y:300});
    for(let n=0;n<48;n++)g.advanceGems(STEP);
    assert.equal(g.gems.length,count);
    assert.ok(g.gems.every(gem=>!gem.attracted));
    const xs=g.gems.map(gem=>gem.x);
    assert.ok(Math.max(...xs)-Math.min(...xs)>250);
    for(let n=0;n<45;n++)g.advanceGems(STEP);
    assert.equal(g.gems.length,0);
    assert.equal(g.score,count*500);
  }
});
