
import { createRequire } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const { createEventScenes } = require('../js/event-scenes.js');
const { Game, CLARIS_LAUNCH, CLARIS_EXIT_END, HORNET_QUEEN, BOSS_EVENT_PROTECTION_SECONDS } = require('../js/game.js');
const dt = 1 / 60;

test('Vespa portrait follows the typed laugh, blinks independently and rewinds', async () => {
  const code = readFileSync(new URL('../js/queen-event.js', import.meta.url), 'utf8');
  const cells = [], lines = [];
  const brush = { drawImage(_sheet, sx, sy, w, h, x) { cells.push(Math.round((sx - x) / 540)); } };
  const ctx = { clearRect() {}, save() {}, restore() {}, drawImage() {}, fillRect() {},
    fillText(line) { lines.push(line); } };
  const create = vm.runInNewContext(code + '\ncreateQueenEvent', {
    location: { protocol: 'file:' },
    Image: class { naturalWidth = 1620; naturalHeight = 960; async decode() {} },
    matchMedia: () => ({ matches: false }),
    document: { createElement: () => ({ getContext: () => brush }) },
  });
  for (const defeated of [false, true]) {
    const scene = create({ getContext: () => ctx }, { style: {} }, {}, {}, {}, defeated);
    assert.equal(await scene.load(), true);
    const pose = t => {
      lines.length = cells.length = 0;
      scene.draw(scene.warningEnd + .42 + t);
      return cells.slice();
    };
    for (const t of [.9, 2.15, 2.43, 4.5]) assert.equal(pose(t)[0], defeated ? 2 : 1);
    const speaking = t => pose(scene.speech.start - scene.warningEnd - .42 + t);
    if (!defeated) {
      assert.deepEqual(speaking(.1), [0, 0]);
      assert.equal(lines[1], 'お');
      for (const t of [.73, .99, 1.23, 1.49]) assert.equal(speaking(t)[1], 0);
      assert.equal(lines[1], 'おーっほっほっほ！');
      assert.equal(speaking(1.84)[1], 1);
    } else {
      assert.equal(speaking(.5)[1], 1);
      assert.equal(speaking(2.84)[1], 0);
    }
    pose(scene.end - scene.warningEnd - .45);
    assert.equal(lines.join(''), 'ヴェスパ・クラリス' + (defeated
      ? 'うぅ～っ！ 覚えてらっしゃい！この借りは必ず返しますわッ！'
      : 'おーっほっほっほ！偉大なるお母様の名にかけて、叩き潰して差し上げますわ！'));
    assert.deepEqual(pose(.7), [0, defeated ? 0 : 1]);
    assert.equal(lines.length, 0);
  }
});

test('Blume voice and blade cues use the same timeline with or without WARNING', () => {
  const code = readFileSync(new URL('../js/blume-event.js', import.meta.url), 'utf8');
  const create = vm.runInNewContext(code + '\ncreateBlumeEvent');
  for (const defeated of [false, true]) {
    const s = create({ getContext: () => ({}) }, {}, {}, {}, defeated);
    assert.equal(s.speech.name, defeated ? 'blume_voice_02' : 'blume_voice_01');
    assert.ok(s.speech.mouth.includes('5') && s.speech.mouth.includes('0'));
    assert.ok(s.speech.start + s.speech.cues.at(-1)[2] < s.end);
    const impacts = Array.from(s.cues, ([offset, name]) => [Math.round((offset + s.warningEnd) * 100), name]);
    assert.deepEqual(impacts, defeated ? [[200, 'Mantis_Blume_Shatter']]
      : [[731, 'Blume_Slash'], [805, 'Blume_Glint']]);
  }
});

test('Weaver silk cues share the viewer clock and match both dialogue pages', () => {
  const code = readFileSync(new URL('../js/queen-event.js', import.meta.url), 'utf8');
  const create = vm.runInNewContext(code + '\ncreateQueenEvent', {
    location: { protocol: 'file:' }, matchMedia: () => ({ matches: false }),
  });
  for (const defeated of [false, true]) {
    const s = create({ getContext: () => ({}) }, {}, {}, {}, {}, defeated, false, true);
    const [[offset, effect]] = s.cues;
    assert.equal(effect, defeated ? 'silk-break' : 'silk-pluck');
    assert.ok(Math.abs(offset + s.warningEnd - (defeated ? 1.98 : 12.4)) < 1e-6);
    assert.equal(s.speech.name, defeated ? 'weaver_voice_02' : 'weaver_voice_01');
    assert.equal(s.speech.cues.map(row => row[0]).join(''), defeated
      ? 'なっ……！わ、わたくしの大事な糸が……！ゆ、許せませんわ……！次は覚悟しておきなさいなっ！'
      : 'あら……可愛らしい子。でも、ごめんなさいね。ここは通せませんの。この糸で、ぐるぐる巻きにして差し上げますわ……！うふふっ……!');
    assert.ok(s.speech.mouth.includes('4') && s.speech.mouth.includes('0'));
  }
});

test('voiced Claris sobs, launches once and finishes crying before stage clear', () => {
  const g = new Game();
  const boss = g.spawn(HORNET_QUEEN, 270, 205);
  g.enemies = [];
  g.defeatBoss(boss);
  g.beginQueenEscape({ voiced: true });
  let launches = 0;
  for (let i = 1; i <= 360 && !g.outcome; i++) {
    g.sounds.clear();
    g.update(dt, {});
    if (g.sounds.has('queen-escape')) {
      assert.equal(i, Math.round(CLARIS_LAUNCH / dt));
      launches++;
    }
    if (i * dt < CLARIS_LAUNCH) assert.ok(g.defeatedQueen && !g.queenGemsReleased);
    if (i * dt < CLARIS_EXIT_END) assert.ok(!g.outcome);
  }
  assert.equal(launches, 1);
  assert.ok(g.queenGemsReleased && !g.defeatedQueen && g.outcome);
  g.reset(0);
  assert.equal(g.clarisTime, null);
});

test('event modes and completed history persist separately per stage, boss and phase', () => {
  const records = new Map();
  const storage = () => ({ getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) });
  let settings = createEventScenes(storage);
  assert.equal(settings.mode, 'FIRST ONLY');
  assert.equal(settings.shouldPlay(1, 3, 'before'), true);
  settings.cycle();
  assert.equal(settings.mode, 'SKIP');
  assert.equal(settings.shouldPlay(1, 3, 'before'), false);
  settings = createEventScenes(storage);
  assert.equal(settings.mode, 'SKIP');
  settings.cycle();
  assert.equal(settings.mode, 'ALWAYS');
  settings.complete(1, 3, 'before');
  assert.equal(settings.shouldPlay(1, 3, 'before'), true);
  settings.cycle();
  settings = createEventScenes(storage);
  assert.equal(settings.mode, 'FIRST ONLY');
  assert.equal(settings.shouldPlay(1, 3, 'before'), false);
  assert.equal(settings.shouldPlay(1, 3, 'after'), true);
  assert.equal(settings.shouldPlay(2, 3, 'before'), true);
  assert.equal(settings.shouldPlay(1, 4, 'before'), true);
});

test('unavailable storage still remembers settings and history during the session', () => {
  const settings = createEventScenes(() => { throw new Error('blocked'); });
  settings.complete(1, 3, 'after');
  assert.equal(settings.shouldPlay(1, 3, 'after'), false);
  settings.cycle();
  assert.equal(settings.mode, 'SKIP');
});

test('player, projectiles, laser, bombs and Honey Chance respect mutual protection', () => {
  for (const id of [0, 1]) {
    const game = new Game();
    game.reset(id);
    game.elapsed = 40;
    game.bossChanceTicks = 0;
    game.nextBoss = null;
    const queen = game.boss = game.spawn(HORNET_QUEEN, 270, 675);
    queen.fire = Infinity;
    game.player.invincible = 2.05;
    game.protectBossEntrance();
    assert.equal(game.bossProtection, BOSS_EVENT_PROTECTION_SECONDS);
    assert.equal(game.player.invincible, 2.05);
    game.player.invincible = 0;
    game.dragMove(0, -190);
    game.hit();
    assert.equal(game.hp, game.pilot.maxHp);
    game.player.y = 790;
    game.enemyBullet(270, 790, 0, 0, 5, 'red');
    game.advanceHazards(dt);
    assert.equal(game.hp, game.pilot.maxHp);
    game.shots = [{ x: queen.x, y: queen.y, vx: 0, vy: 0, damage: 2 }];
    game.advanceShots(dt);
    assert.equal(game.shots.length, 0);
    game.laserPulse = true;
    game.advanceLaser();
    assert.equal(game.laserPulse, false);
    game.bomb();
    assert.equal(game.bombs, 3);
    assert.equal(queen.hp, queen.maxHp);
    assert.equal(game.score, 0);
    assert.equal(game.hitChain.count, 0);
    assert.equal(game.sounds.has('boss-hit'), false);
    game.bullets.length = 0;
    for (let i = 0; i < 119; i++) game.update(dt, { slow: true });
    assert.ok(game.bossProtection > 0);
    assert.equal(game.bossChanceTicks, 0);
    game.update(dt, { slow: true });
    assert.equal(game.bossProtection, 0);
    assert.equal(game.bossChanceTicks, 0);
    assert.equal(queen.hp, queen.maxHp);
    assert.equal(game.bombs, 3);
    game.update(dt);
    assert.equal(game.bossChanceTicks, 1);
    const before = queen.hp;
    game.damageByShot(queen, 2);
    assert.equal(queen.hp, before - 2);
    game.bomb();
    assert.equal(game.bombs, 2);
    game.reset(id);
    assert.equal(game.bossProtection, 0);
    assert.equal(game.bossChanceTicks, null);
  }
});
