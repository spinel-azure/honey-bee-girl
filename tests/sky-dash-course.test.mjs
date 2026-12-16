import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {compileCourse,legacyCourse} from '../js/sky-dash-course.mjs';
import {createChainCounter,skyDashScore} from '../js/sky-dash.mjs';
const read = name => JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const project=read('../assets/bonus/sky-dash/flower-express.json');

test('MAX CHAIN BONUS counts only the longest run and ignores supply pickups', () => {
  const items = Array.from({length:60}, () => ({done:true,collected:true}));
  items.splice(35,0,{bee:true,done:true});
  items[20]={};
  const chain=createChainCounter(items);
  chain.settle();
  assert.equal(chain.current,20);
  items[20].done=true;
  chain.settle();
  assert.equal(chain.current,39);
  assert.equal(chain.longest,39);
  assert.deepEqual(skyDashScore(59,chain.longest),{
    gems:59,maxChain:39,gemScore:29500,chainBonus:195000,score:224500,
  });
  assert.equal(skyDashScore(0,0).score,0);
  assert.equal(skyDashScore(60,60).chainBonus,300000);
  assert.equal(skyDashScore(60,60).score,330000);
});

for (const [name,compile,fixture] of [
  ['Editor v1',()=>compileCourse(project),'Editor_017_expected.json'],
  ['Prototype 026',legacyCourse,'Game_026_expected.json'],
]) {
  test(name+' reproduces the original placement trace',()=>{
    const {items,duration,camera}=compile();
    const expected=read('./fixtures/'+fixture);
    assert.equal(duration,30);
    assert.equal(items.length,63);
    assert.equal(items.filter(o=>!o.bee).length,60);
    assert.deepEqual(items.filter(o=>o.bee).map(o=>o.item),['HP','BOMB','HP']);
    items.forEach((o,i)=>{
      const {u,v,at,...meta}=o;
      const {u:eu,v:ev,at:ea,...emeta}=expected[i];
      for(const [a,b] of [[u,eu],[v,ev],[at,ea]]) assert.ok(Math.abs(a-b)<1e-8);
      assert.deepEqual(meta,emeta);
    });
    assert.deepEqual(camera,{on:true,ground:580,sky:340,lag:.24,zoom:92});
  });
}

test('Editor JSON supports empty and variable courses and rejects malformed objects',()=>{
  const base={version:1,name:'test',duration:7,objects:[]};
  assert.deepEqual(compileCourse(base).items,[]);
  const single={type:'gem',a:2,b:3,n:1,alt:'custom',y:350,points:[210,220]};
  assert.deepEqual(compileCourse({...base,objects:[single]}).items,[{k:0,id:0,u:210,v:350,at:2}]);
  for(const bad of [{...base,duration:NaN},{...base,camera:{lag:-1}},{...base,objects:[{...single,alt:'constructor'}]},
      {...base,objects:[{...single,n:500}]},{...base,objects:[{...single,b:8}]}]) assert.throws(()=>compileCourse(bad));
});
