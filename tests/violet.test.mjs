import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import settle from '../js/sky-rewards.js';
import {skyDashScore,createChainCounter} from '../js/sky-dash.mjs';
import gamepad from '../js/gamepad.js';

const source = name => readFileSync(new URL('../js/'+name+'.js',import.meta.url),'utf8');
const {violetTransfer} = vm.runInNewContext(source('violet-scene')+';({violetTransfer})',{settleSkyRewards:settle});
const stock = {HP:2,BOMB:1};

test('1st keeps its chain score and both courses convert only full pickups',()=>{
  for (const max of [8,10]) {
    for (const [hp,bombs,extra] of [[max,3,110000],[max-1,2,50000],[max-5,3,60000],[1,0,0]]) {
      for (const score of [skyDashScore(60,60).score,skyDashScore(59,39).score]) {
        const result=settle({hp,bombs},max,{score,supplies:stock});
        assert.deepEqual(result,{hp:max,bombs:Math.min(3,bombs+1),score:score+extra,supplyBonus:extra});
      }
    }
    assert.equal(settle({hp:max,bombs:3},max,{score:0,supplies:{HP:0,BOMB:0}}).score,0);
  }
});

test('4 to 5 handoff waits for confirmation, is idempotent, and can be aborted',()=>{
  for(const id of [0,1]){
    const previous=Object.freeze({characterId:id,score:444444,hp:2,bombs:1,powerLevel:4});
    const calls=[];
    const transfer=violetTransfer(previous,id?8:10,next=>calls.push(next));
    transfer.confirm();
    const result={score:330000,supplies:stock};
    const carry=transfer.settle(result);
    assert.equal(transfer.settle(result),carry);
    assert.equal(calls.length,0);
    transfer.confirm();transfer.confirm();
    assert.equal(calls.length,1);
    assert.deepEqual({...calls[0]},{...previous,score:774444,hp:id?8:10,bombs:2,supplyBonus:0});
    const aborted=violetTransfer(previous,10,next=>calls.push(next));
    aborted.cancel();aborted.settle(result);aborted.confirm();
    assert.equal(calls.length,1);
  }
});

test('Violet controller uses per-axis dead zone and Y edge only in 2nd',()=>{
  const pad={connected:true,mapping:'standard',axes:[.18,.8],buttons:[{},{},{},{pressed:true}]};
  const poll=gamepad(()=>[pad]).poll;
  assert.ok(poll(true,true).sound);
  const state=poll(true,true);
  assert.equal(state.sound,false);
  assert.ok(Math.abs(state.dx-.01/.83)<1e-6);
  assert.equal(poll(true).sound,undefined);
});

// Run the real 0.5 course against a no-op drawing surface. Read target
// positions only inside the test VM; pickups still use the real path checks.
async function trial(id, count, supplies, skip=-1) {
  const sounds=[],results=[];
  const ctx=new Proxy({getImageData:()=>({data:new Uint8ClampedArray(4)})},
    {get:(o,k)=>o[k]??(()=>{})});
  class Audio {
    constructor(file){this.file=file}
    play(){sounds.push(this.file.split('/').pop());return Promise.resolve()}
    pause(){} load(){} removeAttribute(){}
  }
  class Image {
    set src(value){this.width=this.height=1;this.onload()}
  }
  const create=vm.runInNewContext(source('violet-greenhouse').replace('draw, unlock, silence,',
    'draw, unlock, silence, targets:items, roadPosition, flightPose, castlePose, trailColor, highlight,')+';createVioletGreenhouse',{
      Audio,Image,matchMedia:()=>({matches:false}),document:{createElement:()=>({getContext:()=>ctx})}
    });
  const s=await create({getContext:()=>ctx},id,{settings:{se:{enabled:true,level:5}},play(){ }},null,r=>{results.push(r);return 0;},{skyDashScore,createChainCounter});
  assert.equal(s.trailColor,id?'#FF69B4':'#FFD447');
  assert.equal(s.highlight,id?'#FFD1EA':'#FFF2A6');
  assert.equal(Math.sign(s.flightPose(6,1.45).u-270),id?1:-1);
  assert.equal(Math.sign(s.flightPose(7,2.7).u-270),id?-1:1);
  for(const age of [8,10,120]) {
    const pose=s.flightPose(age,4.43);
    assert.equal(pose.u,270);
    assert.ok(Math.abs(pose.v-s.castlePose(age,4.43).gate)<1e-8);
    assert.equal(pose.scale,0);
  }
  const dt=1/60;
  // The greenhouse must keep moving after touchdown, before the collection timer starts.
  for(let i=0;i<180;i++)s.step(dt,0,0);
  const road = s.roadPosition();
  for(let i=180;i<407;i++)s.step(dt,0,0);
  assert.ok(road > 0 && s.roadPosition() > road);
  assert.equal(s.canDrag,false);
  s.step(dt,0,0);
  assert.equal(s.canDrag,true);
  const targets=s.targets.filter(o=>o.bee?supplies:skip>=0?o.id!==skip:o.id<count);
  let x=270,y=812;
  for(let i=0;i<1800;i++){
    const t=i/60;
    // Wait out the missed gem's late pickup window before crossing its lane.
    const target=targets.find(o=>o.at>=t && o.at<t+(o.id===skip+1 && skip>=0 ? .07 : .18));
    const u=target?.u??487, v=target?.v??(!count && t>10 && t<14 ? 812 : 194);
    s.drag(u-x,v-y);x=u;y=v;
    s.step(dt,0,0);
  }
  assert.equal(s.playing,false);
  for(let i=0;i<188;i++)s.step(dt,0,0);
  assert.equal(results.length,0);
  s.step(dt,0,0);
  assert.equal(results.length,1);
  for(let i=0;i<60;i++)s.step(dt,0,0);
  assert.equal(results.length,1);
  assert.equal(sounds.filter(s=>s==='cheer.wav').length,count===60?1:0);
  assert.equal(sounds.filter(s=>s==='throw.wav').length,3);
  const r=results[0];
  assert.equal(r.gems,count);
  const expected=skip>=0?Math.max(skip,59-skip):count;
  assert.equal(r.gemScore,count*500);
  assert.equal(r.maxChain,expected);
  assert.equal(r.chainBonus,expected*5000);
  assert.equal(r.score,skyDashScore(count,expected).score);
  if (count===60 && supplies) {
    assert.equal(settle({hp:10,bombs:3},10,r).score,440000);
    assert.equal(settle({hp:10,bombs:3},10,r).score*2,880000);
  }
  assert.deepEqual({...r.supplies},supplies?stock:{HP:0,BOMB:0});
  s.dispose();
}
for(const [id,count,supplies] of [[0,60,true],[1,60,false],[1,59,true],[0,0,false]])
  test('Violet exit and tally: '+count+' gems, supplies '+supplies,()=>trial(id,count,supplies));

test('20 gems, one miss, then 39 gems uses only the best chain',()=>trial(0,59,true,20));

for (const demoFinal of [false,true]) test('castle entry waits for a fresh confirm and hands off once ' + (demoFinal ? 'after the demo closing message' : 'on the regular route'), async () => {
  const nodes=new Map(), flights=[], calls=[];
  function element(){
    return {style:{}, focus(){}, addEventListener(k,fn){this[k]=fn;}};
  }
  const root=element();
  root.querySelector=k=>{
    if (!nodes.has(k)) nodes.set(k,element());
    return nodes.get(k);
  };
  let report;
  const mount=vm.runInNewContext(source('violet-scene')+';mountViolet',{
    window:element(),document:element(),AbortController,settleSkyRewards:settle,
    createVioletGreenhouse:async (canvas,id,audio,files,done)=>{
      report=done;
      return {playing:false,draw(t,closing,end){
        if(t===undefined) return;
        assert.equal(closing,demoFinal);
        assert.equal(end,demoFinal?7.25:5.5);
        flights.push(t);
      },step(){},unlock(){},dispose(){}};
    },
  });
  const sounds=[];
  const scene=await mount(root,{
    demoFinal,
    source:{characterId:0,hp:10,bombs:3,score:100,powerLevel:4},maxHp:10,
    sky:{},audio:{pauseMusic(){sounds.push('stop')},resetGemPitch(){},startBonusMusic(track='course'){sounds.push(track)}},onContinue:s=>calls.push(s),
  });
  scene.launch();
  report({score:330000,supplies:stock});
  const next=nodes.get('#violet-next'),summary=nodes.get('#violet-summary');
  next.click();
  for(let i=0;i<30;i++) scene.frame(1/60,{},false);
  assert.equal(flights.length,0);
  next.click();
  assert.equal(next.textContent,demoFinal?'FINISH':'INTO THE HIVE!');
  assert.deepEqual(sounds,['course','departure']);
  assert.equal(next.disabled,true);
  for(let i=0;i<15;i++) scene.frame(1/60,{confirm:true},true);
  assert.ok(Math.abs(Number(summary.style.opacity)-.5)<1e-6);
  for(let i=0;i<50;i++) scene.frame(0,{},false);
  assert.equal(flights.length,15);
  for(let i=15;i<269;i++) scene.frame(1/60,{confirm:true},true);
  assert.deepEqual(sounds,['course','departure']);
  scene.frame(1/60,{},false);
  assert.deepEqual(sounds,['course','departure','stop']);
  for(let i=270;i<(demoFinal?434:329);i++) { next.click(); scene.frame(1/60,{confirm:true},true); }
  assert.equal(summary.hidden,true);
  assert.equal(calls.length,0);
  scene.frame(1/60,{},false);
  assert.equal(calls.length,1);
  assert.equal(calls[0].score,440100);
  scene.dispose();
  assert.equal(summary.style.opacity,'');
});
