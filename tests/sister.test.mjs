import test from 'node:test';
import assert from 'node:assert/strict';
import rules from '../js/game.js';
const {Game, HORNET_QUEEN} = rules;
const step = 1/60;

test('Sister uses independent shots, shared cooldown and a six-pixel first-target beam', () => {
  const g = new Game();
  g.reset(1);
  g.advanceAutoFire(step, false);
  assert.deepEqual(g.shots.map(s=>[s.x,s.y,s.damage]), [[262,752,2],[278,752,2]]);
  const far = g.spawn(HORNET_QUEEN,270,300), near = g.spawn(0,270,500);
  g.advanceAutoFire(step,true);
  g.advanceShots(0);
  assert.equal(near.hp,5);
  assert.equal(g.laserEnd,522);
  g.shotTimer=0;
  g.advanceAutoFire(step,true);
  g.advanceShots(0);
  assert.equal(near.hp,1);
  assert.equal(far.hp,600);
  g.player.x=far.x+far.radius+3.01;
  g.shotTimer=0;
  g.advanceAutoFire(step,true);
  g.advanceShots(0);
  assert.equal(g.laserEnd,0);
  assert.equal(far.hp,600);
});
test('Queen HIT points count actual HP loss, independent of shot power',()=>{
  for (const power of [1,2,4]) {
    const g=new Game(), q=g.spawn(HORNET_QUEEN,270,250);
    while(q.hp) g.damageByShot(q,power);
    assert.equal(g.hitChain.count,600);
    assert.equal(g.score,597700);
    q.hp=1;g.elapsed+=.51;
    g.damageByShot(q,power);
    assert.equal(g.hitChain.count,1);
    assert.equal(q.hp,0);
  }
});
test('Queen Chance uses combat ticks, stays outside score, and resets on retry',()=>{
  for (const [seconds,expected] of [[19,110000],[21,90000],[30,0],[31,0]]) {
    const g=new Game();g.reset(1);g.elapsed=40;g.nextBoss=HORNET_QUEEN;g.updateStage(0);
    g.boss.hp=4;g.elapsed+=seconds;g.bomb();
    assert.equal(g.queenBonus,expected);
    assert.equal(g.score,10100);
    g.reset();
    assert.equal(g.characterId,1);assert.equal(g.hp,8);assert.equal(g.queenBonus,null);
  }
});
test('Sister recovery caps at eight and rewards an already full pilot',()=>{
  const g=new Game();g.reset(1);g.hp=6;
  for(const expected of [0,50000]){
    g.recovery={origin:g.player.x,x:g.player.x,y:g.player.y,age:0};
    g.update(step);
    assert.equal(g.hp,8);assert.equal(g.score,expected);
  }
});
