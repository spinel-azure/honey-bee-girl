import test from 'node:test';
import assert from 'node:assert/strict';
import engine from '../js/game.js';

function setup(pilot=0, x=270) {
  const g = new engine.Game({stage:3,powerEnabled:true});
  g.reset(pilot);
  g.player.x=x;
  g.player.y=580;
  g.player.invincible=0;
  g.wave=13;
  g.powerDrops=[];
  g.environmentTime=g.elapsed=g.web.time=11.5;
  g.advanceAutoFire=()=>{};
  g.update(1/60);
  assert.equal(g.web.state,'warning');
  return g;
}

function ticks(g,n) {
  for(let i=0;i<n;i++)g.update(1/60);
}

for(const pilot of [0,1]) {
  test('Silkwood pilot '+pilot+' earns 5000 once only by diving through the web',()=>{
    const g=setup(pilot);
    g.dive();
    ticks(g,100);
    assert.equal(g.diveAmount,1);
    assert.equal(g.score,0);
    ticks(g,170);
    assert.equal(g.score,5000);
    assert.equal(g.diveAmount,0);
    assert.ok(g.sounds.has('web-bonus'));
    g.dive();
    g.dragMove(0,300);
    ticks(g,120);
    assert.equal(g.score,5000);
    assert.ok(!g.capture);
  });
  test('Silkwood pilot '+pilot+' escapes on exactly eight alternating inputs',()=>{
    const g=setup(pilot);
    const {hp,bombs}=g;
    ticks(g,94);
    assert.ok(g.capture);
    const {environmentTime,elapsed}=g;
    g.bomb();
    g.escapeInput(-1);
    assert.equal(g.capture.inputs.length,0);
    ticks(g,20);
    g.escapeInput(1);
    for(let i=0;i<8;i++){
      const dir=i%2?1:-1;
      g.escapeInput(dir);
      g.escapeInput(dir);
      ticks(g,8);
      assert.equal(g.capture.inputs.length,i+1);
    }
    assert.equal(g.bombs,bombs);
    assert.equal(g.environmentTime,environmentTime);
    assert.equal(g.elapsed,elapsed);
    ticks(g,20);
    assert.ok(!g.capture&&g.player.invincible>0);
    assert.equal(g.hp,hp);
    assert.equal(g.score,0);
    assert.ok(g.sounds.has('web-escape'));
    ticks(g,280);
    assert.ok(!g.capture);
    assert.equal(g.hp,hp);
  });
  test('Silkwood pilot '+pilot+' timeout bites once then resumes',()=>{
    const g=setup(pilot);
    const hp=g.hp;
    ticks(g,94);
    g.update(5.22);
    g.escapeInput(-1);
    assert.equal(g.capture.inputs.length,0);
    assert.equal(g.hp,hp);
    assert.ok(g.sounds.has('web-timeout'));
    g.update(3);
    assert.equal(g.hp,hp-1);
    assert.ok(g.sounds.has('web-bite'));
    g.update(2);
    assert.ok(!g.capture);
    assert.equal(g.hp,hp-1);
    assert.ok(g.sounds.has('web-return'));
  });
}
test('Bypassing the outer strands is safe and gives no points',()=>{
  for(const dive of [true,false]){
    const g=setup(0,110);
    if(dive)g.dive();
    ticks(g,530);
    assert.equal(g.web.state,'passed');
    assert.equal(g.score,0);
    assert.ok(!g.capture);
  }
});
test('Fast touch drag crosses the entire web; invulnerability and reset protect the pilot',()=>{
  const g=setup(0,90);
  ticks(g,147);
  g.player.invincible=1;
  g.dragMove(360,0);
  assert.ok(!g.capture);
  g.player.invincible=0;
  g.dragMove(-360,0);
  assert.ok(g.capture);
  g.hp=1;
  g.update(10);
  assert.equal(g.outcome,'over');
  assert.ok(!g.capture);
  g.reset();
  assert.equal(g.web.state,'waiting');
  assert.ok(!g.web.broken);
});
