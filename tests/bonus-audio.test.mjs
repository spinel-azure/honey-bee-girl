import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/audio.js', import.meta.url), 'utf8');
function fixture() {
  const window = new EventTarget();
  let music;
  class Audio extends EventTarget {
    constructor(src) {
      super();
      this.src = src;
      this.paused = true;
      music ??= this;
    }
    getAttribute(key) { return this[key]; }
    pause() { this.paused = true; }
    async play() { this.paused = false; }
  }
  const audio = vm.runInNewContext(source + '\ncreateHoneyBeeAudio()', {
    Audio, window, location: {protocol:'file:'},
  });
  return { audio, music, window };
}

test('bonus plays once, resumes at the same position and hands off to the clear jingle on ended', () => {
  const { audio, music } = fixture();
  audio.startBonusMusic();
  const level = music.volume;
  assert.equal(music.loop, false);
  music.currentTime = 28;
  audio.pauseMusic();
  assert.equal(music.paused, true);
  audio.resumeBonusMusic();
  assert.equal(music.currentTime, 28);
  assert.equal(music.paused, false);
  music.currentTime = 36.8;
  audio.finishBonusMusic();
  assert.equal(music.volume, level);
  assert.match(music.src, /bonus_stage\.mp3$/);
  music.dispatchEvent(new Event('ended'));
  assert.match(music.src, /stage_clear_01\.mp3$/);
  assert.equal(music.paused, false);
});

test('a completed bonus track stays stopped until clear, and leaving cancels a pending handoff', () => {
  const { audio, music, window } = fixture();
  audio.startBonusMusic();
  music.paused = music.ended = true;
  window.dispatchEvent(new Event('keydown'));
  assert.equal(music.paused, true);
  audio.finishBonusMusic();
  assert.match(music.src, /stage_clear_01\.mp3$/);
  music.ended = false;
  audio.startBonusMusic();
  audio.finishBonusMusic();
  audio.stopJingle();
  music.dispatchEvent(new Event('ended'));
  assert.match(music.src, /bonus_stage\.mp3$/);
  assert.equal(music.paused, true);
});
