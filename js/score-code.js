const HbgScoreCode = (() => {
  const names = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.@';
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const offsets = [0, 38, 1482];
  const epoch = Date.UTC(2026, 0, 1) - 9 * 3600000;
  const limit = 100000000n * 56354n * 2n * 4096n * 86400n;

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

  function crc6(payload) {
    let crc = 0;
    for (let i = 71; i >= 0; i--) {
      const feedback = (crc >> 5) ^ Number((payload >> BigInt(i)) & 1n);
      crc = ((crc << 1) & 63) ^ (feedback ? 3 : 0);
    }
    return crc;
  }

  function encode({ score, name, characterId, timestamp }) {
    if (!Number.isInteger(score) || score < 0 || score >= 100000000) throw Error('スコアが対応範囲外です。');
    if (characterId !== 0 && characterId !== 1) throw Error('キャラクターが無効です。');
    const elapsed = Math.floor((timestamp - epoch) / 1000);
    if (!Number.isSafeInteger(timestamp) || elapsed < 0 || elapsed >= 4096 * 86400) throw Error('記録日時が対応範囲外です。');
    let p = BigInt(score) * 56354n + BigInt(nameId(name));
    p = (p * 2n + BigInt(characterId)) * 4096n + BigInt(Math.floor(elapsed / 86400));
    p = p * 86400n + BigInt(elapsed % 86400);
    let v = p * 64n + BigInt(crc6(p));
    let code = '';
    for (let i = 0; i < 13; i++, v >>= 6n) code = alphabet[Number(v & 63n)] + code;
    return code;
  }

  function decode(code) {
    if (typeof code !== 'string' || code.length !== 13 || /[^A-Za-z0-9_-]/.test(code)) throw Error('コードは半角13文字で入力してください。');
    let v = 0n;
    for (const c of code) v = v * 64n + BigInt(alphabet.indexOf(c));
    let p = v >> 6n;
    if (p >= limit || crc6(p) !== Number(v & 63n)) throw Error('無効なコードです。文字と大文字・小文字を確認してください。');
    const seconds = Number(p % 86400n);
    p /= 86400n;
    const day = Number(p % 4096n);
    p /= 4096n;
    const characterId = Number(p % 2n);
    p /= 2n;
    const name = nameFromId(Number(p % 56354n));
    const timestamp = epoch + (day * 86400 + seconds) * 1000;
    const jst = new Date(timestamp + 9 * 3600000).toISOString().slice(0, 19).replace('T', ' ');
    return { code, score: Number(p / 56354n), name, characterId, timestamp, jst };
  }
  return { encode, decode, nameId, nameFromId };
})();
if (typeof module !== 'undefined') module.exports = HbgScoreCode;
