import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import codec from '../js/score-code.js';

const vectors = [
  ['1Y6TWh_HDhgB8', 98765432, 'RUR', 0, '2026-12-05 08:53:21'],
  ['AAAAAAAAAAAAA', 0, 'A', 0, '2026-01-01 00:00:00'],
  ['2Dn1I85f____T', 99999999, '@@@', 1, '2037-03-19 23:59:59'],
  ['GrHSRq7zVZsA7', 12345678, 'A.0', 1, '2026-12-05 00:00:00'],
];
test('Ver.1.1 reference vectors encode and decode exactly', () => {
  for (const [code, score, name, characterId, jst] of vectors) {
    const timestamp = Date.parse(jst.replace(' ', 'T') + '+09:00');
    const record = { score, name, characterId, timestamp };
    assert.equal(codec.encode(record), code);
    assert.deepEqual(codec.decode(code), { ...record, code, jst });
  }
});
test('all 56,354 names retain their width, alphabet and offsets', () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.@';
  let id = 0;
  for (const length of [1, 2, 3]) {
    for (let n = 0; n < 38 ** length; n++, id++) {
      let name = '';
      for (let j = length - 1; j >= 0; j--) name += chars[Math.floor(n / 38 ** j) % 38];
      assert.equal(codec.nameId(name), id);
      assert.equal(codec.nameFromId(id), name);
    }
  }
  assert.equal(id, 56354);
  for (const name of ['007', '@hp', 'a.0', 'aa', '..']) {
    assert.equal(codec.nameFromId(codec.nameId(name)), name.toUpperCase());
  }
  for (const name of ['', ' ', 'ABCD', 'A-B', 'A B', 'ABC!', 'Ａ', 'ß', 'a\n']) assert.throws(() => codec.nameId(name));
});
test('JST rollover, leap day, and out-of-range inputs', () => {
  const record = codec.decode(vectors[0][0]);
  const encode = changes => codec.encode({ ...record, ...changes });
  for (const [utc, expected] of [
    ['2028-02-28T14:59:59.999Z', '2028-02-28 23:59:59'],
    ['2028-02-28T15:00:00Z', '2028-02-29 00:00:00'],
  ]) assert.equal(codec.decode(encode({ timestamp: Date.parse(utc) })).jst, expected);
  for (const timestamp of [Date.parse('2025-12-31T14:59:59Z'), Date.parse('2037-03-19T15:00:00Z'), NaN]) assert.throws(() => encode({ timestamp }));
  for (const score of [-1, 100000000, 2.5, '42']) assert.throws(() => encode({ score }));
  assert.throws(() => encode({ characterId: 2 }));
  for (const code of ['_____________', 'AAAAAAAAAAAA', 'AAAAAAAAAAAA=', 'AAAAAAAAAAAAAA']) assert.throws(() => codec.decode(code));
});
const sample = {name:'ABC', characterId:1, score:1438505, timestamp:Date.parse('2026-12-16T11:24:37Z')};
test('stage-aware 13-character codes preserve all score digits and both pilots', () => {
  for (const stage of [1,2,3]) for (const characterId of [0,1]) {
    for (const score of [0,5,1438505,19999995,19999999,20000000,99999999]) {
      for (const timestamp of [Date.parse('2025-12-31T15:00:00Z'),sample.timestamp,Date.parse('2037-03-19T14:59:59Z')]) {
        const record = {...sample, stage, characterId, score, timestamp, name: characterId ? '@@@' : 'A'};
        const code = codec.encode(record);
        assert.match(code,/^[A-Za-z0-9_-]{13}$/);
        const decoded = codec.decode(code);
        const tick = score < 20000000 && score % 5 === 0 ? 1000 : 60000;
        assert.deepEqual(decoded,{...record, timestamp:Math.floor(timestamp/tick)*tick, code, jst:decoded.jst});
        assert.equal(codec.encode(decoded), code);
      }
    }
  }
  for (const stage of [null,0,9,-1,1.5,'2']) assert.throws(()=>codec.encode({...sample,stage}));
});
test('old and new records coexist without guessing a stage for old scores', () => {
  const ranking=JSON.parse(readFileSync(new URL('../ranking.json',import.meta.url),'utf8'));
  const added=[1,2,3].map(stage=>codec.encode({...sample,stage}));
  const mixed=[...ranking.codes,...added].map(codec.decode);
  assert.equal(new Set(added).size,3);
  for (const row of mixed) assert.equal(codec.encode(row),row.code);
  assert.equal(codec.stageLabel(codec.decode(vectors[0][0]).stage),'---');
  assert.deepEqual(mixed.slice(-3).map(r=>codec.stageLabel(r.stage)),['STAGE 1','STAGE 2','BONUS CLEAR']);
});
test('every one-character substitution fails for both code generations', () => {
  for (const code of [...vectors.map(v=>v[0]), ...[1,2,3].map(stage=>codec.encode({...sample,stage}))]) {
    for (let i = 0; i < 13; i++) {
      for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_') {
        if (c !== code[i]) assert.throws(() => codec.decode(code.slice(0, i) + c + code.slice(i + 1)));
      }
    }
  }
});

test('Demo 1.2 preserves old clears and records both new stages and 2nd clear', () => {
  assert.equal(codec.stageLabel(3), 'BONUS CLEAR');
  for (const [stage, label] of [[4,'STAGE 3'], [5,'STAGE 4'], [6,'2ND CLEAR']]) {
    for (const score of [0, 1174076, 19999999, 20000000, 99999999]) {
      const timestamp = Date.UTC(2026,11,22,18,59,59);
      const code = codec.encode({...sample, name:'@@@', characterId:1, stage, score, timestamp});
      assert.equal(code.length, 13);
      const decoded = codec.decode(code);
      assert.equal(codec.stageLabel(decoded.stage), label);
      assert.equal(decoded.score, score);
      assert.equal(decoded.name, '@@@');
      assert.equal(decoded.characterId, 1);
      const step = score < 20000000 ? 60000 : 900000;
      assert.equal(decoded.timestamp, Math.floor(timestamp / step) * step);
    }
  }
});

test('1.3 distinguishes Stage 5 from both old and new clears at full score precision', () => {
  for (const [stage,label] of [[7,'STAGE 5'],[8,'ALL CLEAR']]) {
    for (const characterId of [0,1]) for (const score of [0,19999999,20000000,99999999]) {
      const record = {...sample, stage, characterId, score, name:characterId ? '@@@' : 'A'};
      const code = codec.encode(record);
      assert.equal(code.length,14);
      const decoded = codec.decode(code);
      assert.equal(codec.stageLabel(decoded.stage),label);
      assert.deepEqual(decoded,{...record, code, timestamp:Math.floor(record.timestamp/60000)*60000, jst:decoded.jst});
      assert.equal(codec.encode(decoded),code);
      assert.throws(()=>codec.decode((code[0]==='A'?'B':'A')+code.slice(1)));
    }
  }
  assert.throws(()=>codec.decode('A'+codec.encode({...sample,stage:6})));
});
