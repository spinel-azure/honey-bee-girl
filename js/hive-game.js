const HiveGame = (() => {
  const {Game, HORNET_QUEEN, isBossEnraged} = typeof module !== 'undefined' ? require('./game.js') : HoneyBeeGame;
  const route=typeof module !== 'undefined' ? require('./hive-route.js') : HIVE_ROUTE;
  const c=Math.cos,s=Math.sin,mix=(x,y,k)=>x+(y-x)*k;
  const greenhouse = typeof module !== 'undefined' ? require('./greenhouse.js') : GreenhouseStage;
  // Slots 3 and 4 belong to the throne and awakening sequences.
  const rematches={claris:0,ace:1,weaver:2,blume:5};
  const PI=Math.PI, TRUE_HP=1100;
  // Wait for the entire 9.87 s recording and the final antenna flick.
  const seatedAt=5.5, voiceDelay=1.14, speechDuration=voiceDelay+10.56;
  const queenSpeech={name:'hornet_queen_voice_01',start:seatedAt+voiceDelay,delay:voiceDelay};
  function queenVolley(duel,b,hard) {
 const n=b.turn++%15, x=b.x,y=b.y+18
 const shot=(a,v,color,r=6)=>duel.enemyBullet(x,y,a,v,r,color)
 if(n<3){
  const count=hard?5:4
  for(let j=0;j<6;j++)for(let i=0;i<count;i++){
   const a=j*PI/3+n*.21, f=i/count
   const dx=mix(c(a),c(a+PI/3),f),dy=mix(s(a),s(a+PI/3),f)
   shot(Math.atan2(dy,dx),Math.hypot(dx,dy)*(hard?184:151),n===1?'#ff78bb':'#ffbb38')
  }
  b.fire+=hard?.74:.94
 }else if(n<12){
  for(let i=0;i<5;i++)for(const dir of [-1,1])
   shot(i*PI*.4+dir*(.16+(n-3)*.22),hard?184:154,dir>0?'#86eaff':'#ff79be',5)
  b.fire+=n===11?.92:hard?.19:.23
 }else{
  const aim=Math.atan2(duel.player.y-y,duel.player.x-x)
  for(let i=-3;i<=3;i++)shot(aim+i*.19,hard?226:199,'#ffb340')
  b.fire+=n===14?1.25:.59
 }
}
function royalVolley(duel,b){
 const hard=b.hp<=TRUE_HP*.45,n=b.turn++%20
 const shot=(x,y,a,v,r,color)=>duel.enemyBullet(x,y,a,v,r,color)
 const x=b.x,y=b.y
 if(n<6){
  for(const d of [-1,1]){
   const ox=x+d*104,oy=y-34
   for(let i=0;i<8;i++)shot(ox,oy,PI/2+i*PI/4+d*n*.175,hard?177:145,5,d<0?'#fe79bb':'#77edff')
  }
  b.fire+=n===5?.95:hard?.29:.37
 }else if(n<9){
  const aim=Math.atan2(duel.player.y-y,duel.player.x-x)
  for(let j=-3;j<=3;j++)shot(x,y+28,aim+.205*j,hard?225:202,7,'#ffb21c')
  b.fire+=n===8?1.12:.55
 }else{
  for(let k=0;k<6;k++){
   const a=PI/3*k+.22*(n-9)
   shot(x,y,a,hard?198:164,6,'#ff78d9')
   shot(x,y,-a+.3,hard?154:130,5,'#a6faff')
  }
  b.fire+=n===19?1.24:hard?.15:.185
 }
}

  const roster = [
    { name:'VESPA CLARIS', hp:600, size:180, radius:54 },
    { name:'DRAGONFLY ACE', hp:650, size:190, radius:53 },
    { name:'SILK WEAVER', hp:700, size:198, radius:54 },
    { name:'HORNET QUEEN', hp:900, size:180, radius:54 },
    { name:'TRUE QUEEN', hp:TRUE_HP, size:302, radius:74 },
    { ...greenhouse.specs[HORNET_QUEEN], name:'MANTIS BLUME', hp:750 }
  ];
  const clamp = v => Math.max(0,Math.min(1,v));
  const ease = v => clamp(v)**2*(3-2*clamp(v));

  // Stage select and seamless debug runs share the same hive route.
  return class HiveGame extends Game {
    static get queenSpeech(){return queenSpeech;}
    static get audienceEnd(){return 8.1+speechDuration;}
    static get wingAt(){return 6.14+speechDuration;}
    reset(id) {
      super.reset(id);
      this.stage=5;
      this.powerDrops=[];
      this.waveIndex=0;
      this.nextBoss=null;
      this.slot=0;
      this.up=false;
      this.travel=this.offset=this.speed=0;
      this.chanceTotal=0;
      this.freedBees=[];
      this.showAudience=true;
      this.audienceComplete=false;
      this.impact=null;
      this.enter('hall');
    }
    enter(phase) {
      this.cages=phase==='hall'?(this.hall.cages||[]).map(({at,x,recovery})=>({
        at,recovery,anchor:x,x,y:-100,hp:route.cageHp,radius:43,hit:0
      })):[];
      this.phase=phase;
      this.age=0;
    }
    get hall(){return this.up?route.underground:route.opening;}
    get sequence(){return this.up?route.ascent:route.descent;}
    get blumeRematch(){return this.slot===rematches.blume;}
    get bossName(){ return roster[this.slot].name; }
    engage(slot) {
      this.slot=slot;
      if(this.blumeRematch){
        this.tick=0;
        this.cues=[];
        this.slashes=[];
      }
      if(slot===4)this.realmStart=this.environmentTime;
      const spec=roster[slot];
      this.enemyTypes = {...this.enemyTypes,[HORNET_QUEEN]:{...spec,points:10000}};
      const b=this.boss=this.spawn(HORNET_QUEEN,270,slot===4?258:242);
      b.fire=slot===4?.42:1.1;
      this.impact=null;
      this.bossChanceTicks=0;
      this.bossChanceBonus=null;
      this.hitChain.expires=-1;
      this.enter('fight');
      this.protectBossEntrance();
    }
    updateStage() {
      if(this.phase!=='hall')return;
      const waves=this.hall.waves;
      while(this.waveIndex<waves.length && this.age>=waves[this.waveIndex].at){
        const wave=waves[this.waveIndex++];
        if(wave.formation==='hornetV'){
          for(let lane=-2;lane<=2;lane++){
            const rank=Math.abs(lane);
            const guard=this.spawn(1,270+lane*wave.spacing,-65-rank*wave.rise,lane*.73);
            Object.assign(guard,route.guard,{
              maxHp:route.guard.hp, guard:true, rank, lift:rank*wave.rise, fire:1.65
            });
          }
        }else for(const x of wave.lanes)this.spawn(wave.kind,x,-60,x/120);
      }
    }
    moveCages(dt){
      for(const cage of this.cages){
        const t=this.age-cage.at;
        if(t<0)continue;
        const swing=2.75*t+cage.anchor*.02;
        cage.angle=.145*s(swing);
        cage.x=cage.anchor-132*s(cage.angle);
        cage.y=-68+this.hall.scroll*t+132*(c(cage.angle)-1);
        cage.hit=Math.max(0,cage.hit-dt);
      }
      for(const bee of this.freedBees)bee.age+=dt;
      this.freedBees=this.freedBees.filter(bee=>bee.age<2.25);
    }
    advanceShots(dt){
      const visible=this.cages.filter(cage=>cage.y>=56 && cage.y<960);
      if(!visible.length)return super.advanceShots(dt);
      // Cages intercept shots and lasers, but never collide with the player or count as kills.
      super.advanceShots(dt,this.enemies.concat(visible));
      this.cages=this.cages.filter(cage=>cage.hp>0);
    }
    damageByShot(target,power){
      if(target.anchor==null)return super.damageByShot(target,power);
      target.hit=.1;
      target.hp-=power;
      if(target.hp>0)return;
      const {x,y}=target;
      this.explosion(x,y,18,'#ffe19b');
      this.freedBees.push({x,y,age:0,side:x<270?-1:1});
      this.sounds.add('queen-escape');
      if(target.recovery)this.recovery={x,y,age:0,origin:x,fallSpeed:this.hall.scroll};
      else if(this.powerEnabled)this.powerHoneys.push({x,y,age:0,origin:{x,y}});
    }
    advancePowerHoneys(dt){
      for(const item of this.powerHoneys){
        if(!item.origin||item.age>=1.25)continue;
        const {x,y}=item.origin;
        const u=ease((item.age+dt)/1.25);
        item.x=mix(x,x<270?178:362,u);
        item.y=mix(y,Math.max(y,595),u)-50*s(PI*u);
      }
      super.advancePowerHoneys(dt);
    }
    advanceGuard(enemy,dt){
      const t=enemy.age;
      const dive=t-3.5-enemy.rank*.34;
      if(dive<0){
        enemy.x=enemy.base+9*s(3*t)+3*s(4*t+enemy.phase);
        enemy.y=340-enemy.lift-405*(1-clamp(t/1.36))**2+7*s(5*t+enemy.rank);
        enemy.fire-=dt;
        if(enemy.fire<=0){
          const aim=Math.atan2(this.player.y-enemy.y,this.player.x-enemy.x);
          for(const angle of [-.21,0,.21])this.enemyBullet(enemy.x,enemy.y+40,aim+angle,204,5,'#ff59b5');
          this.sounds.add('boss-shot');
          enemy.fire+=1.35;
        }
        enemy.charge=clamp(1-enemy.fire/.35);
      }else{
        // Commit to a lane at launch so players can sidestep.
        if(enemy.targetX==null){
          enemy.targetX=mix(enemy.x,this.player.x,.52);
          enemy.launchX=enemy.x;
        }
        enemy.charge=0;
        enemy.x=mix(enemy.launchX,enemy.targetX,ease(dive/1.3));
        enemy.y+=dt*(90+605*ease(dive/.55));
      }
    }
    advanceEnemies(dt) {
      const b=this.boss;
      if(!b)return super.advanceEnemies(dt);
      b.age+=dt;
      if(this.blumeRematch)return greenhouse.move(this,b,dt);
      const t=Math.max(0,b.age-2);
      if (this.slot===4) {
        b.x=270+100*Math.sin(t*1.1); b.y=258+24*Math.sin(t*2.2);
      } else if (this.slot===1) {
        b.x=270+155*Math.sin(t*1.37); b.y=226+42*Math.sin(t*2.1);
      } else if (this.slot===2) {
        b.x=270+136*Math.sin(t*.98); b.y=258+44*Math.sin(t*1.96);
      } else {
        const a=t*2*PI/14;
        b.x=270+140*Math.sin(a); b.y=242+55*Math.sin(a*2);
      }
      if(this.bossProtection>0)return;
      b.fire-=dt;
      if(b.fire>0)return;
      if(this.slot===1)return this.shootStreamEnemy(b);
      if(this.slot===2)return this.shootWeaver(b);
      this.sounds.add('boss-shot');
      if(this.slot===0)this.shootVespa(b,isBossEnraged(b));
      if(this.slot===3)queenVolley(this,b,isBossEnraged(b));
      if(this.slot===4)royalVolley(this,b);
    }
    bomb(){
      if(this.phase==='fight'||this.enemies.length)super.bomb();
    }
    defeatBoss(b) {
      if(this.phase!=='fight')return;
      super.defeatBoss(b);
      this.chanceTotal+=this.bossChanceBonus;
      this.impact={x:b.x,y:b.y,t:this.environmentTime};
      this.defeatedQueen=null;
      this.dropGems(b);
      if(this.blumeRematch){
        this.cues.length=this.slashes.length=0;
      }
      if(this.slot===4){
        this.bossChanceBonus=this.chanceTotal;
        this.impact.pilot={x:this.player.x,y:this.player.y};
        this.player.invincible=0;
        this.enter('won');
        return;
      }
      this.victory=false;
      this.speed=.1;
      this.enter(this.slot===3?'awakening':'burst');
    }
    supply({enabled,hp,bombs}) {
      if(!enabled)return;
      this.hp=Math.min(this.pilot.maxHp,this.hp+hp);
      this.bombs=Math.min(3,this.bombs+bombs);
      this.setPowerLevel(4);
      this.sounds.add('power-up');
    }
    startExit(){
      // Finish on a full wall section regardless of how long the fight took.
      this.startDist=this.travel;
      this.goal=Math.ceil((this.travel+2250-7110)/3600)*3600+7110;
      this.offset=this.goal-7110;
      this.duration=(this.goal-this.startDist)/960+.42;
      this.enter('exit');
    }
    // Hold only the queen's pose while the room and ambient motes keep moving.
    get audienceTime(){
      if(this.phase!=='throne'||!this.showAudience)return null;
      const t=this.age-seatedAt;
      return t>=0&&t<speechDuration?t:null;
    }
    get audienceRemaining(){return seatedAt+speechDuration-this.age;}
    get throneTime(){
      return this.age-(this.showAudience?Math.min(speechDuration,Math.max(0,this.age-seatedAt)):0);
    }
    get throneVolume(){
      if(this.phase!=='throne'||!this.showAudience)return 1;
      return 1-.58*ease((this.age-5.35)/.54)*(1-ease((this.throneTime-5.52)/.62));
    }
    advanceRoute(dt) {
      const a=this.age;
      switch(this.phase){
        case 'hall':
          this.speed=clamp(this.hall.seconds-.4-a);
          if(a>=this.hall.seconds){
            this.enemies.length=this.bullets.length=this.shots.length=0;
            this.laserActive=this.laserPulse=false;
            this.fightIndex=0;
            this.enter('dive');
          }
          break;
        case 'dive':
          this.speed=ease(a/route.diveSeconds*3.2)-.2*ease((a/route.diveSeconds-.83)/.15);
          this.travel+=this.speed*dt*960;
          if(a>=route.diveSeconds)this.engage(rematches[this.sequence[0]]);
          break;
        case 'fight':
          this.speed=(this.slot<3||this.blumeRematch)?mix(.8,route.battleSpeed,ease(a/.65)):0;
          this.travel+=this.speed*dt*960;
          break;
        case 'burst':
          this.speed=.1+1.9*ease((a-.5)/.18)-.5*ease((a-1.08)/.22)-.7*ease((a-1.75)/.25);
          this.travel+=this.speed*dt*960;
          if(a>=2){
            if(++this.fightIndex<this.sequence.length){
              this.supply(route.betweenBosses);
              this.engage(rematches[this.sequence[this.fightIndex]]);
            }
            else this.startExit();
          }
          break;
        case 'exit': {
          const r=clamp(a/this.duration);
          const f=r<.56?r:r-(r-.56)**2/.88;
          this.travel=this.startDist+(this.goal-this.startDist)*f/.78;
          this.speed=(this.goal-this.startDist)/this.duration/960/.78*clamp((1-r)/.44);
          if(r===1){
            this.supply(route.afterShaft);
            if(this.up)this.enter('throne');
            else{this.up=true;this.waveIndex=0;this.travel=this.offset=0;this.enter('hall');}
          }
          break;
        }
        case 'throne':
          if(this.showAudience&&a>=seatedAt+speechDuration)this.audienceComplete=true;
          if(this.throneTime>=6.14&&this.throneTime-dt<6.14)this.sounds.add('hive-wing');
          if(this.throneTime>=8.1)this.engage(3);
          break;
        case 'awakening':
          for(const [i,[at]] of route.panel.hits.entries()){
            if(a>=at&&a-dt<at)this.sounds.add('queen-crack-'+(i+1));
          }
          if(a>=route.panel.shatter&&a-dt<route.panel.shatter)this.sounds.add('queen-shatter');
          if(a>=5.4){
            this.supply(route.awakening);
            this.engage(4);
          }
          break;
      }
    }
    get returnProgress(){
      const {collect,fly}=route.homecoming;
      return clamp((this.age-collect)/fly);
    }
    dragMove(dx,dy){
      if(!this.victory)super.dragMove(dx,dy);
    }
    returnToThrone(dt){
      const {collect,fly,linger}=route.homecoming;
      const u=this.returnProgress, start=this.impact.pilot;
      const approach=ease(u/.61), settle=ease((u-.61)/.39);
      this.player.x=mix(start.x,270,approach);
      this.player.y=mix(start.y,430,approach)+settle*217;
      this.player.lean*=Math.exp(-6*dt);
      this.elapsed+=dt;
      // Collect gems normally. Let the shared victory logic award bonuses once the room is visible.
      if(this.age>=collect+fly+linger)return super.update(dt,{});
      this.advanceEffects(dt);
      this.advanceGems(dt);
    }
    update(dt,input={}){
      if(this.outcome)return;
      this.environmentTime+=dt;
      this.age+=dt;
      this.advanceRoute(dt);
      this.moveCages(dt);
      if(this.phase==='won')return this.returnToThrone(dt);
      if(this.phase==='fight'||(this.phase==='hall'&&(this.hall.waves.length||this.hall.cages?.length)))super.update(dt,input);
      else{
        this.elapsed+=dt;
        this.advanceEffects(dt);
        this.flash=Math.max(0,this.flash-dt);
        this.burst=Math.max(0,this.burst-dt);
        this.player.invincible=Math.max(0,this.player.invincible-dt);
        this.moveWithInput(dt,input);
        if(this.recovery)this.advanceRecovery(dt);
        if(this.powerHoneys.length)this.advancePowerHoneys(dt);
        if(this.gems.length)this.advanceGems(dt);
      }
    }
  };
})();
if (typeof module !== 'undefined') module.exports = HiveGame;
