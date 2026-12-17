import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import rules from '../js/game.js';
import codec from '../js/score-code.js';

const { Game, FLOWER_GUARD, HORNET_QUEEN, honeyChanceScore } = rules;
const step = 1 / 60;
const cases = [
  [0,200000], [300,200000], [480,200000], [599,200000], [600,200000],
  [601,199833], [660,190000], [720,180000], [900,150000], [1200,100000],
  [1500,50000], [1740,10000], [1770,5000], [1799,166], [1800,0], [1801,0],
];

test('HONEY CHANCE! caps, floors and times out on exact combat ticks', () => {
  for (const [tick, points] of cases) assert.equal(honeyChanceScore(tick), points, String(tick));
});

for (const stage of [1,2]) for (const id of [0,1]) {
  test('midboss exclusion, bomb finish, timeout and reset: stage '+stage+' pilot '+id, () => {
    const g = new Game({stage});
    g.reset(id);
    g.elapsed = 50;
    g.updateStage(0);
    assert.equal(g.boss.kind, FLOWER_GUARD);
    g.boss.hp = 100;
    g.bomb();
    assert.equal(g.bossChanceTicks, null);
    assert.equal(g.bossChanceBonus, null);
    for (const [ticks, points] of cases) {
      g.reset(id);
      assert.equal(g.bossChanceBonus, null);
      assert.equal(g.bossChanceTicks, null);
      assert.equal(g.score, 0);
      g.elapsed = 80;
      g.nextBoss = HORNET_QUEEN;
      g.updateStage(0);
      assert.equal(g.bossChanceTicks, 0);
      const boss = g.boss;
      g.bossChanceTicks = ticks;
      boss.hp = 200;
      g.bomb();
      assert.equal(boss.hp, 100);
      assert.equal(g.hitChain.count, 1);
      assert.equal(g.victory, false);
      assert.equal(g.bossChanceBonus, null);
      g.bullets.push({}, {});
      const before = g.score;
      g.bomb();
      assert.equal(g.hitChain.count, 2);
      assert.equal(g.score-before, g.enemyTypes[boss.kind].points + g.hitChain.points + 10 + points);
      assert.equal(g.bossChanceBonus, points);
      assert.equal(g.bossChanceText, 'HONEY CHANCE! +' + points.toLocaleString('en-US'));
      const after = g.score;
      g.resolveKills();
      g.bomb();
      g.update(step);
      assert.equal(g.score, after);
      assert.equal(g.bossChanceTicks, ticks);
      assert.equal(g.victory, true);
      const record = {name:'TST',stage,characterId:id,score:g.score,timestamp:Date.UTC(2026,11,17,0,0,23)};
      const code = codec.encode(record);
      assert.equal(code.length, 13);
      assert.equal(codec.decode(code).score, g.score);
    }
  });
}

// Each digit represents three 60 Hz frames of ordinary FAST directional input.
// Start at boss spawn with a clear road. Skip preceding waves and keep real boss
// movement, shots, collision, fire cadence and HP throughout the encounter.
const inputs = [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const runs = JSON.parse(readFileSync(new URL('./fixtures/honey-chance.json',import.meta.url),'utf8'));
for (const {stage,id,barrier,y,path,first,finish} of runs) {
  test('FAST replay: stage '+stage+' pilot '+id+' barrier '+barrier+' y '+y, () => {
    const g = new Game({stage,powerEnabled:true});
    g.reset(id);
    g.setPowerLevel(4);
    g.elapsed = 80;
    g.streamDistance = 6080;
    for (const bridge of g.bridgePasses) Object.assign(bridge,{state:'done',farStart:1000});
    g.nextPowerHoney = 3;
    g.player.y = y;
    g.nextBoss = HORNET_QUEEN;
    g.update(step);
    const boss = g.boss;
    assert.equal(boss.hp, stage===1 ? 600 : 650);
    assert.equal(g.bossChanceTicks, 0);
    if (barrier) g.protectBossEntrance();
    let initialHit, frames = 0;
    for (const key of path) {
      const [dx,dy] = inputs[key];
      for (let i=0;i<3 && !g.victory;i++) {
        g.update(step,{dx,dy});
        frames++;
        if (boss.hp < boss.maxHp) initialHit ??= g.bossChanceTicks;
      }
    }
    assert.equal(g.victory,true);
    assert.equal(g.hp,g.pilot.maxHp);
    assert.equal(g.bombs,3);
    assert.equal(initialHit,first);
    assert.equal(g.bossChanceTicks,finish);
    assert.equal(frames,finish+(barrier ? 120 : 0));
    assert.equal(g.bossChanceBonus,finish<=600 ? 200000 : 195500);
    const score=g.score;
    if(stage===1) g.beginQueenEscape(); else g.beginAceEscape();
    for(let i=0;i<600 && !g.outcome;i++) g.update(step);
    assert.equal(g.outcome,'clear');
    assert.equal(g.bossChanceTicks,finish);
    assert.equal(g.score, score + g.hp*2000 + 30000 + 100*500);
  });
}

// Exercise the same code/board path as an operator registration without publishing test data.
test('non-five-point totals reach personal, world and the correct pilot boards', async () => {
  const records = [0,1].map(characterId => ({
    characterId, name:'TST', timestamp:Date.UTC(2026,11,17,0,0,23), stage:3,
    score:1500000 + honeyChanceScore(601 + characterId),
  }));
  const codes = records.map(codec.encode);
  const saved = new Map();
  let board;
  const seen = new Map();
  const ctx = new Proxy({
    fillText(value,x) { if (x===513) seen.get(board).add(Number(value)); },
  }, {get: (obj,key) => obj[key] ?? (()=>{})});
  const canvas = {
    getContext: () => ctx,
    setAttribute(_,title) { board=title; seen.set(board,new Set()); },
  };
  const doc = {addEventListener(){},getElementById(){return {addEventListener(){}};}};
  const ranking = vm.runInNewContext(readFileSync(new URL('../js/attract.js',import.meta.url),'utf8')+';HbgRanking', {
    document:doc, window:doc, location:{protocol:'https:'}, HbgScoreCode:codec,
    matchMedia:()=>({matches:true}),
    localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},
    fetch:async()=>({ok:true,json:async()=>({format:'HBG-score-ranking-1.1',codes})}),
  });
  records.forEach((r,i)=>assert.ok(ranking.save({...r,code:codes[i]})));
  const mode = ranking.create(canvas,{settings:{bgm:{enabled:false}},play(){},stopRankingEffects(){},stopRanking(){}});
  await new Promise(resolve=>setImmediate(resolve));
  const title={style:{}};
  for(let i=0;i<340;i++) mode.tick(.25,true,title);
  const [h,s]=records.map(r=>r.score);
  for(const label of ['PERSONAL','WORLD']) assert.deepEqual(seen.get(label+' RANKING'),new Set([h,s]));
  assert.deepEqual(seen.get('HONEY RANKING'),new Set([h]));
  assert.deepEqual(seen.get('SISTER RANKING'),new Set([s]));
});

test('timeout leaves combat active with no penalty until a later kill', () => {
  const g = new Game({stage:2,bridgeEnabled:false});
  g.elapsed=80;
  g.nextBoss=HORNET_QUEEN;
  g.updateStage(0);
  g.bossChanceTicks=1799;
  g.score=12345;
  for(let i=0;i<2;i++) g.update(step);
  assert.equal(g.bossChanceTicks,1801);
  assert.equal(g.bossChanceSecondsLeft,0);
  assert.equal(g.score,12345);
  assert.equal(g.outcome,null);
  assert.equal(g.boss.hp,650);
  g.damageByShot(g.boss,650);
  g.resolveKills();
  assert.equal(g.bossChanceText,'HONEY CHANCE! +0');
  assert.equal(g.victory,true);
});
