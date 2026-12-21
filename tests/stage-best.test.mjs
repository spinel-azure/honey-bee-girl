import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const code = readFileSync(new URL('../js/stage-best.js', import.meta.url), 'utf8');
const load = localStorage => runInNewContext(code + '\nHbgStageBest', {localStorage});
const key = 'hbg-stage-best-v1-1';
const mixed = [150,100,150];
for (const [old, pilot, score, expected, flags, gain = null] of [
  [null,0,100,[100,100,null],[0,1]],
  [mixed,0,120,[150,120,150],[1],20],
  [mixed,0,150,[150,150,150],[1],50],
  [mixed,0,160,[160,160,150],[0,1],60],
  [mixed,1,150,mixed,[]],
  [mixed,0,90,mixed,[]],
  [[150,150,100],1,130,[150,150,130],[2],30],
  [[200,null,null],1,120,[200,null,120],[2]],
  [[200,null,0],1,0,[200,null,0],[]],
  [null,0,0,[0,0,null],[0,1]],
  [[0,0,null],0,1,[1,1,null],[0,1],1],
]) test('stage record ' + JSON.stringify({old,pilot,score}), () => {
  let writes = 0;
  let value = old && JSON.stringify(old);
  const storage = {getItem: k => k === key ? value : null, setItem(k,v) {
    assert.equal(k,key); writes++; value = v;
  }};
  const result = load(storage).settle(1,pilot,score,true);
  assert.deepEqual(JSON.parse(value),expected);
  assert.deepEqual([...result.updated],flags);
  assert.equal(result.gain,gain);
  assert.deepEqual([...load(storage).settle(1,pilot,score,true).updated],[]);
  assert.equal(writes,flags.length ? 1 : 0);
});

test('eligibility and stage boundaries preserve legacy records', () => {
  const db = new Map([['honey-best','400']]);
  const api = load({getItem:k=>db.get(k) ?? null, setItem:(k,v)=>db.set(k,v)});
  assert.equal(api.settle(1,0,999,false).status,'NO RECORD');
  assert.equal(db.size,1);
  for (const stage of [1,2,3,4,5,'bonus-1','bonus-2']) {
    assert.deepEqual([...api.settle(stage,1,100,true).values],[100,null,100]);
  }
  assert.equal(db.get('honey-best'),'400');
  assert.equal(db.size,8);
});

test('blocked, corrupt and full storage never confirm a new record', () => {
  for (const getItem of [()=>{throw Error()}, ()=>'bad', ()=>'[1]', ()=>JSON.stringify(mixed)]) {
    const result = load({getItem,setItem(){throw Error()}}).settle(1,0,500,true);
    assert.equal(result.status,'NOT SAVED');
    assert.deepEqual([...result.updated],[]);
    assert.equal(result.gain,null);
    assert.notEqual(result.values[0],500);
  }
});

test('whole-run best is independent, only saved on improvement', () => {
  let previous = '200', writes = 0;
  const api = load({getItem:()=>previous, setItem(k,v){
    assert.equal(k,'honey-best'); previous = v; writes++;
  }});
  assert.equal(api.saveRun(120,String),'200');
  assert.equal(api.saveRun(300,String),'300');
  assert.equal(api.saveRun(300,String),'300');
  assert.equal(writes,1);
  assert.equal(load({getItem(){throw Error()}}).saveRun(500,String),'NOT SAVED');
});

test('debug seamless keeps stages, bonuses and all-clear separate from normal saves', () => {
  const normal = [['honey-best','987654'],[key,'[300,300,120]'],['hbg-personal-1','[]']];
  const db = new Map(normal);
  const prefix = 'hbg-debug-seamless-v1-';
  const storage = {getItem:k=>db.get(k) ?? null, setItem:(k,v)=>db.set(k,v)};
  const api = load(storage);
  const sections = [1,2,'bonus-1',3,4,'bonus-2',5,'run'];
  for (const section of sections) {
    const first = api.settlePlay(section,0,100,true,true);
    assert.deepEqual([...first.updated],[0,1]);
    assert.equal(first.gain,null);
  }
  assert.equal(db.size,normal.length+sections.length);
  const reload = load(storage);
  const play = (id,n)=>reload.settlePlay('run',id,n,true,true);
  assert.deepEqual([...play(1,200).updated],[0,2]);
  const personal = play(0,150);
  assert.equal(personal.gain,50);
  assert.deepEqual([...personal.updated],[1]);
  assert.deepEqual([...play(0,150).updated],[]);
  assert.deepEqual([...play(0,90).values],[200,150,200]);
  for (const [k,v] of normal) assert.equal(db.get(k),v);
  const saved = new Map(db);
  for (const [debug,seamless] of [[true,false],[false,true]]) {
    assert.equal(api.settlePlay(1,1,999,debug,seamless).status,'NO RECORD');
  }
  assert.equal(api.settlePlay('run',1,999,false,false).status,'NO RECORD');
  assert.deepEqual(db,saved);
  api.settlePlay(1,1,500,false,false);
  assert.equal(db.get(key),'[500,300,500]');
  for (const section of sections) assert.equal(db.get(prefix+section),saved.get(prefix+section));
});

test('debug storage failure does not fall back to normal saves', () => {
  const keys = [];
  const api = load({getItem:k=>{keys.push(k);return null},setItem:k=>{keys.push(k);throw Error()}});
  const failed = api.settlePlay('run',1,100,true,true);
  assert.equal(failed.status,'NOT SAVED');
  assert.deepEqual([...failed.updated],[]);
  assert.deepEqual(keys,['hbg-debug-seamless-v1-run','hbg-debug-seamless-v1-run']);
});
