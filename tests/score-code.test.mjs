import test from 'node:test';
import assert from 'node:assert/strict';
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
test('every one-character substitution fails for each reference vector', () => {
  for (const [code] of vectors) {
    for (let i = 0; i < 13; i++) {
      for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_') {
        if (c !== code[i]) assert.throws(() => codec.decode(code.slice(0, i) + c + code.slice(i + 1)));
      }
    }
  }
});
