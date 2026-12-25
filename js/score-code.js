const HbgScoreCode = (() => {
  const names = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.@';
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const offsets = [0, 38, 1482];
  const epoch = Date.UTC(2026, 0, 1) - 9 * 3600000;
  // Keep the entire 1.1 range intact. Allocate only unused 72-bit payloads.
  const seconds = 4096n * 86400n;
  const minutes = seconds / 60n;
  const players = 56354n * 2n;
  const legacyLimit = 100000000n * players * seconds;
  const preciseSpan = 4000000n * players * seconds;
  const stageSpan = preciseSpan + 100000000n * players * minutes;
  // ID 3 is a completed run in the previous demo. Never relabel existing records.
  const stages = ['STAGE 1', 'STAGE 2', 'BONUS CLEAR', 'STAGE 3', 'STAGE 4', '2ND CLEAR', 'STAGE 5', 'ALL CLEAR'];
  const oldLimit = legacyLimit + 3n * stageSpan;
  const minuteSpan = 20000000n * players * minutes;
  const lateSpan = minuteSpan + 80000000n * players * (minutes / 15n);
  const limit = oldLimit + 3n * lateSpan;
  if (limit > 1n << 72n) throw Error('Score code capacity exceeded');
  // Use an extra character for new records only. Preserve all 13-character codes.
  const finalSpan = 100000000n * players * minutes;
  const finalLimit = limit + 2n * finalSpan;
  if (finalLimit > 1n << 78n) throw Error('Score code capacity exceeded');
  const precise = score => score < 20000000 && score % 5 === 0;
  const stageLabel = stage => stages[stage - 1] ?? '---';

  function nameId(name) {
    if (typeof name !== 'string' || !name.length || name.length > 3 || /[^A-Za-z0-9.@]/.test(name)) {
      throw Error('名前は半角英数字・ピリオド・@の1～3文字で入力してください。');
    }
    let value = 0;
    for (const char of name.toUpperCase()) value = value * 38 + names.indexOf(char);
    return value + offsets[name.length - 1];
  }

  function nameFromId(id) {
    const length = id >= 1482 ? 3 : id >= 38 ? 2 : 1;
    let value = id - offsets[length - 1];
    let name = '';
    for (let i = 0; i < length; i++) {
      name = names[value % 38] + name;
      value = Math.floor(value / 38);
    }
    return name;
  }

  function crc6(payload, bits) {
    let crc = 0;
    for (let i = bits - 1; i >= 0; i--) {
      const feedback = (crc >> 5) ^ Number((payload >> BigInt(i)) & 1n);
      crc = ((crc << 1) & 63) ^ (feedback ? 3 : 0);
    }
    return crc;
  }

  function encode({ score, name, characterId, timestamp, stage }) {
    if (!Number.isInteger(score) || score < 0 || score >= 100000000) throw Error('スコアが対応範囲外です。');
    if (characterId !== 0 && characterId !== 1) throw Error('キャラクターが無効です。');
    const elapsed = Math.floor((timestamp - epoch) / 1000);
    if (!Number.isSafeInteger(timestamp) || elapsed < 0 || elapsed >= 4096 * 86400) throw Error('記録日時が対応範囲外です。');
    const player = BigInt(nameId(name) * 2 + characterId);
    let p;
    if (stage === undefined) {
      p = (BigInt(score) * players + player) * seconds + BigInt(elapsed);
    } else if (stage === 7 || stage === 8) {
      p = limit + BigInt(stage - 7) * finalSpan + (BigInt(score) * players + player) * minutes + BigInt(Math.floor(elapsed / 60));
    } else if (Number.isInteger(stage) && stage >= 4 && stage <= 6) {
      // Reserve the remaining 13-character space for the longer course, keeping scores exact.
      const base = oldLimit + BigInt(stage - 4) * lateSpan;
      p = score < 20000000
        ? base + (BigInt(score) * players + player) * minutes + BigInt(Math.floor(elapsed / 60))
        : base + minuteSpan + (BigInt(score - 20000000) * players + player) * (minutes / 15n) + BigInt(Math.floor(elapsed / 900));
    } else {
      if (!Number.isInteger(stage) || stage < 1 || stage > stages.length) throw Error('到達ステージが無効です。');
      const base = legacyLimit + BigInt(stage - 1) * stageSpan;
      // Current awards are multiples of five. Keep other eight-digit scores exact too.
      p = precise(score)
        ? base + (BigInt(score / 5) * players + player) * seconds + BigInt(elapsed)
        : base + preciseSpan + (BigInt(score) * players + player) * minutes + BigInt(Math.floor(elapsed / 60));
    }
    const length = p >= limit ? 14 : 13;
    let v = p * 64n + BigInt(crc6(p, (length - 1) * 6));
    let code = '';
    for (let i = 0; i < length; i++, v >>= 6n) code = alphabet[Number(v & 63n)] + code;
    return code;
  }

  function decode(code) {
    if (typeof code !== 'string' || ![13, 14].includes(code.length) || /[^A-Za-z0-9_-]/.test(code)) throw Error('コードは半角13文字または14文字で入力してください。');
    let v = 0n;
    for (const c of code) v = v * 64n + BigInt(alphabet.indexOf(c));
    let p = v >> 6n;
    const final = code.length === 14;
    if ((final ? p < limit || p >= finalLimit : p >= limit) || crc6(p, (code.length - 1) * 6) !== Number(v & 63n)) throw Error('無効なコードです。文字と大文字・小文字を確認してください。');
    let stage;
    const late = p >= oldLimit;
    if (final) {
      p -= limit;
      stage = Number(p / finalSpan) + 7;
      p %= finalSpan;
    } else if (late) {
      p -= oldLimit;
      stage = Number(p / lateSpan) + 4;
      p %= lateSpan;
    } else if (p >= legacyLimit) {
      p -= legacyLimit;
      stage = Number(p / stageSpan) + 1;
      p %= stageSpan;
    }
    const quarter = !final && late && p >= minuteSpan;
    const coarse = !late && stage !== undefined && p >= preciseSpan;
    if (quarter) p -= minuteSpan;
    if (coarse) p -= preciseSpan;
    const ticks = quarter ? minutes / 15n : late || coarse ? minutes : seconds;
    const timestamp = epoch + Number(p % ticks) * (quarter ? 900000 : late || coarse ? 60000 : 1000);
    p /= ticks;
    const characterId = Number(p % 2n);
    const name = nameFromId(Number((p % players) / 2n));
    const score = Number(p / players) * (stage && !late && !coarse ? 5 : 1) + (quarter ? 20000000 : 0);
    if (coarse && precise(score)) throw Error('無効なコードです。');
    const jst = new Date(timestamp + 9 * 3600000).toISOString().slice(0, late || coarse ? 16 : 19).replace('T', ' ');
    const record = { code, score, name, characterId, timestamp, jst };
    if (stage !== undefined) record.stage = stage;
    return record;
  }
  return { encode, decode, nameId, nameFromId, stageLabel };
})();
if (typeof module !== 'undefined') module.exports = HbgScoreCode;
