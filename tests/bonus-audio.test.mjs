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

test('auto advance waits through the bonus outro and active jingle but also works muted', () => {
  const {audio, music} = fixture();
  const timer = {elapsed:0, stalled:0, position:null};
  audio.startBonusMusic();
  audio.finishBonusMusic();
  for (let i=0;i<6;i++) assert.equal(audio.clearJingleComplete(timer,.25), false);
  music.dispatchEvent(new Event('ended'));
  for (let i=0;i<26;i++) {
    music.currentTime = i*.25;
    assert.equal(audio.clearJingleComplete(timer,.25), false);
  }
  music.ended = true;
  assert.equal(audio.clearJingleComplete(timer,.01), true);
  music.ended = false;
  music.muted = true;
  const muted = {elapsed:0, stalled:0, position:null};
  for (let i=0;i<27;i++) assert.equal(audio.clearJingleComplete(muted,.25),false);
  assert.equal(audio.clearJingleComplete(muted,.1),true);
});

test('Stage 5 switches at awakening, resumes in place and retries from the original song', () => {
  const { audio, music } = fixture();
  audio.startMusic(true, 5);
  assert.match(music.src, /hornet_queen\.mp3$/);
  audio.playFinalBattle();
  assert.match(music.src, /final_battle_v1\.mp3$/);
  assert.equal(music.loop, true);
  music.currentTime = 8.25;
  audio.pauseMusic();
  assert.equal(music.paused, true);
  audio.startMusic(false, 5);
  assert.equal(music.paused, false);
  assert.equal(music.currentTime, 8.25);
  assert.match(music.src, /final_battle_v1\.mp3$/);
  audio.startMusic(true, 5);
  assert.match(music.src, /hornet_queen\.mp3$/);
  audio.playFinalBattle();
  music.dispatchEvent(new Event('error'));
  assert.match(music.src, /hornet_queen\.mp3$/);
  audio.playResult(true);
  assert.match(music.src, /stage_clear_01\.mp3$/);
});
