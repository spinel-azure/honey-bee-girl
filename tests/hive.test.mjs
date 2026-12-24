import test from 'node:test';
import assert from 'node:assert/strict';
import HiveGame from '../js/hive-game.js';
import route from '../js/hive-route.js';

const dt = 1/60;

test('Queen’s Hive can be cleared with both pilots and restarted', () => {
  for (const pilot of [0,1]) {
    const game = new HiveGame({powerEnabled:true});
    game.reset(pilot);
    game.setPowerLevel(route.startPower);
    const fights = [];
    let bonus = 0;
    for (let i=0; i<60*240 && !game.outcome; i++) {
      if (game.phase === 'fight' && !game.age) fights.push(game.bossName);
      if (game.boss && game.age > 7) {
        assert.ok(game.bullets.length);
        game.damageByShot(game.boss, game.boss.hp);
        game.resolveKills();
        assert.equal(game.bullets.length, 0);
        assert.equal(game.defeatedQueen, null);
        assert.equal(game.victory, game.phase === 'won');
        if (!game.victory) bonus += game.bossChanceBonus;
        else assert.ok(game.bossChanceBonus > bonus);
      }
      game.update(dt);
    }
    assert.deepEqual(fights, ['VESPA CLARIS','DRAGONFLY ACE','SILK WEAVER','MANTIS BLUME','HORNET QUEEN','TRUE QUEEN']);
    assert.equal(game.outcome, 'clear');
    game.reset();
    assert.equal(game.characterId, pilot);
    assert.equal(game.phase, 'hall');
    assert.equal(game.up, false);
    assert.equal(game.score, 0);
    assert.equal(game.chanceTotal, 0);
    assert.equal(game.powerDrops.length, 0);
  }
});

test('Blume fires petals and telegraphed scythes during ascent and leaves no pending attacks', () => {
  const game = new HiveGame();
  game.up = true;
  game.fightIndex = route.ascent.indexOf('weaver');
  game.enter('burst');
  game.age = 2;
  game.update(dt);
  assert.equal(game.bossName,'MANTIS BLUME');
  assert.equal(game.boss.maxHp,750);
  const start = game.travel;
  const until = check => {
    for(let i=0;i<420 && !check();i++) game.update(dt);
    assert.ok(check());
  };
  until(()=>game.bullets.some(p=>p.flower===0));
  assert.ok(game.travel>start);
  until(()=>game.cues.length);
  assert.ok(game.sounds.has('Blume_Glint'));
  until(()=>game.bullets.some(p=>p.flower===2));
  assert.ok(game.slashes.length && game.sounds.has('Blume_Slash'));
  game.boss.hp=0;
  game.resolveKills();
  assert.equal(game.gems.length,100);
  assert.equal(game.slashes.length+game.cues.length+game.bullets.length,0);
  until(()=>game.phase==='exit');
  assert.equal(game.gems.length,0);
});

test('independent halls, optional formations and reordered rematches', () => {
  const original = {...route};
  try {
    route.opening = {seconds:13,scroll:200,waves:[{at:12,kind:0,lanes:[80,460]}]};
    route.underground = {seconds:2,scroll:180,waves:[{at:.1,kind:1,lanes:[270]}]};
    route.descent = ['weaver'];
    route.ascent = ['ace','claris'];
    const game = new HiveGame();
    const advance = seconds => {
      for(let i=0; i<Math.round(seconds*60); i++) game.update(dt);
    };
    advance(11.9);
    assert.equal(game.enemies.length,0);
    advance(.3);
    assert.deepEqual(game.enemies.map(e=>e.base),[80,460]);
    advance(1);
    assert.equal(game.phase,'dive');
    assert.equal(game.enemies.length,0);
    advance(route.diveSeconds);
    assert.equal(game.bossName,'SILK WEAVER');
    game.boss.hp=0;
    advance(.1);
    for(let i=0; i<900 && !game.up; i++) game.update(dt);
    assert.equal(game.phase,'hall');
    advance(.2);
    assert.equal(game.enemies[0].kind,1);
    advance(2);
    assert.equal(game.phase,'dive');
    advance(route.diveSeconds);
    assert.equal(game.bossName,'DRAGONFLY ACE');
  } finally {
    Object.assign(route,original);
  }
});

test('opening guards enter in a V, telegraph, fire and break formation', () => {
  const game = new HiveGame({powerEnabled:true});
  game.setPowerLevel(4);
  const until = time => { while(game.environmentTime < time) game.update(dt); };
  until(1);
  assert.ok(game.shots.length);
  assert.equal(game.enemies.length,0);
  until(2.6);
  const guards = [...game.enemies];
  assert.equal(guards.length,5);
  assert.ok(guards.every(e=>e.guard && e.kind===1 && e.maxHp===route.guard.hp && e.charge>0));
  assert.ok(guards.some(e=>e.hp<e.maxHp));
  assert.deepEqual(guards.map(e=>e.rank),[2,1,0,1,2]);
  assert.ok(guards[2].y>guards[1].y && guards[1].y>guards[0].y);
  assert.equal(game.bullets.length,0);
  until(2.95);
  assert.equal(game.bullets.length,15);
  until(5.8);
  assert.ok(guards.some(e=>e.targetX!=null));
  until(route.opening.seconds+.1);
  assert.equal(game.phase,'dive');
  assert.equal(game.enemies.length+game.bullets.length,0);
  game.reset();
  until(1.3);
  game.bomb();
  assert.equal(game.enemies.length,0);
  assert.equal(game.gems.length,15);
});

test('both pilots can free all captives in each corridor without scoring enemy kills', () => {
  for (const pilot of [0,1]) for (const up of [false,true]) {
    const game = new HiveGame({powerEnabled:true});
    game.reset(pilot);
    game.up=up;
    game.enter('hall');
    game.setPowerLevel(4);
    assert.equal(game.cages.length,up?3:2);
    let freed=0;
    const seen=new Set();
    while(game.phase==='hall'){
      const cage=game.cages[0];
      const distance=(cage?.x??270)-game.player.x;
      game.update(dt,{dx:Math.sign(distance),slow:Math.abs(distance)<20});
      for(const bee of game.freedBees) seen.add(bee);
      if(game.powerHoneys.length>freed) freed++;
    }
    assert.equal(seen.size,up?3:2);
    assert.equal(freed,2);
    assert.equal(game.cages.length,0);
    assert.equal(game.powerCourier(),null);
    game.reset(pilot);
    assert.equal(game.freedBees.length,0);
    assert.equal(game.powerHoneys.length,0);
  }
});

test('power cages ignore body contact and each release one normal power honey', () => {
  const game=new HiveGame({powerEnabled:true});
  game.up=true;
  game.enter('hall');
  for(let i=0;i<2;i++){
    const cage=game.cages[0];
    game.age=cage.at+1.7;
    game.moveCages(dt);
    game.player.x=cage.x;
    game.player.y=cage.y;
    game.advanceHazards(dt);
    assert.equal(game.hp,game.pilot.maxHp);
    game.setPowerLevel(i===0?2:4);
    game.shots=[1,2].map(()=>({x:cage.x,y:cage.y,vx:0,vy:0,damage:10}));
    game.advanceShots(dt);
    assert.equal(game.powerHoneys.length,1);
    assert.equal(game.score,0);
    game.advancePowerHoneys(dt);
    assert.equal(game.powerHoneys.length,0);
    assert.equal(game.powerLevel,i===0?3:4);
    assert.equal(game.score,i===0?0:10000);
  }
});

test('the third underground rescue drops recovery, only collected on contact', () => {
  for(const hp of [2,10]){
    const game=new HiveGame({powerEnabled:true});
    game.up=true;
    game.enter('hall');
    game.hp=hp;
    assert.deepEqual(game.cages.map(c=>c.anchor),[441,99,441]);
    const cage=game.cages[2];
    game.age=cage.at+1;
    game.moveCages(dt);
    game.damageByShot(cage,cage.hp);
    assert.equal(game.hp,hp);
    assert.equal(game.powerHoneys.length,0);
    assert.ok(game.recovery);
    game.player.x=cage.anchor;
    game.player.y=750;
    while(game.phase==='hall' && game.recovery){
      const dx=game.recovery.x-game.player.x;
      game.update(dt,{dx:Math.sign(dx),slow:true});
    }
    assert.equal(game.phase,'hall');
    assert.equal(game.recovery,null);
    assert.equal(game.hp,hp===2?7:10);
    assert.equal(game.score,hp===2?0:50000);
  }
});

test('Stage 5 supplies are opt-in at every transition',()=>{
  const game=new HiveGame({powerEnabled:true});
  game.hp=2;
  game.bombs=0;
  game.setPowerLevel(1);
  for(const phase of ['burst','exit','awakening']){
    game.enter(phase);
    game.age=6;
    game.fightIndex=0;
    game.duration=4;
    game.startDist=0;
    game.goal=7110;
    game.advanceRoute(dt);
    assert.notEqual(game.phase,phase);
    assert.deepEqual([game.hp,game.bombs,game.powerLevel],[2,0,1]);
  }
  game.supply({...route.awakening,enabled:true});
  assert.deepEqual([game.hp,game.bombs,game.powerLevel],[5,2,4]);
});

test('the awakening panel cracks three times and breaks before the final fight',()=>{
  const game=new HiveGame();
  game.enter('awakening');
  const cues=[];
  for(let i=0;i<330 && game.phase==='awakening';i++){
    game.sounds.clear();
    game.update(dt);
    for(const sound of game.sounds)if(sound.startsWith('queen-'))cues.push(sound);
  }
  assert.deepEqual(cues,['queen-crack-1','queen-crack-2','queen-crack-3','queen-shatter']);
  assert.equal(game.bossName,'TRUE QUEEN');
  assert.equal(game.phase,'fight');
});

test('Queen waits on the throne through dialogue, then launches once with music restored', () => {
  for (const enabled of [true,false]) {
    const g = new HiveGame();
    g.up = true;
    g.enter('throne');
    g.showAudience = enabled;
    let wings=0, speechFrames=0, quietest=1;
    for(let i=0;i<1300 && !g.boss;i++){
      g.update(dt);
      quietest=Math.min(quietest,g.throneVolume);
      if(g.audienceTime!==null){
        speechFrames++;
        assert.equal(g.boss,null);
        assert.ok(Math.abs(g.throneTime-5.5)<1e-6);
      }
      if(g.sounds.has('hive-wing')){
        wings++;
        assert.equal(g.throneVolume,1);
        assert.equal(g.audienceTime,null);
      }
      g.sounds.clear();
    }
    assert.equal(wings,1);
    assert.equal(HiveGame.queenSpeech.name,'hornet_queen_voice_01');
    assert.ok(HiveGame.queenSpeech.start+9.875 < HiveGame.wingAt);
    if(enabled) assert.ok(Math.abs(g.elapsed-HiveGame.audienceEnd)<dt+.00001);
    assert.equal(g.bossName,'HORNET QUEEN');
    assert.equal(g.audienceComplete,enabled);
    assert.ok(Math.abs(speechFrames-(enabled?702:0))<=1);
    assert.ok(Math.abs(quietest-(enabled ? .42 : 1))<1e-6);
    assert.ok(Math.abs(g.elapsed-(enabled?19.8:8.1))<dt+.00001);
    assert.equal(g.bossChanceTicks,0);
    assert.ok(g.bossProtection>0);
  }
});
