function createHoneyBeeAudio() {
  const stageTrack = './assets/bgm/garden_dash.mp3';
  const streamTrack = './assets/bgm/forest_stream_adventure.mp3';
  const bonusTrack = './assets/bgm/bonus_stage.mp3';
  const hiveTrack = './assets/bgm/into_the_hive.wav';
  const bossTrack = './assets/bgm/hornet_queen.mp3';
  const finalTrack = './assets/bgm/final_battle_v1.mp3';
  let finalURL, loadingFinal = false;
  // Warm just the compressed MP3 during Stage 5. Keep using the unlocked music element.
  function preloadFinalTrack() {
    if (finalURL || loadingFinal || location.protocol === 'file:') return;
    loadingFinal = true;
    fetch(finalTrack).then(response => {
      if (!response.ok) throw new Error('Final battle music unavailable');
      return response.blob();
    }).then(blob => {
      finalURL = URL.createObjectURL(blob);
    }).catch(() => {
      // The normal media URL can still be streamed at the transition.
    }).finally(() => { loadingFinal = false; });
  }
  const music = new Audio(stageTrack);
  music.addEventListener('error', () => {
    const src = music.getAttribute('src');
    if (src === finalTrack || (finalURL && src === finalURL)) switchBattleTrack(bossTrack);
  });
  music.loop = true;
  const clearTrack = './assets/bgm/stage_clear_01.mp3';
  const overTrack = './assets/bgm/game_over.mp3';
  let resultWanted = false;
  let rankingWanted = false;
  let bonusOutro = null;
  function cancelBonusOutro() {
    if (!bonusOutro) return;
    music.removeEventListener('ended', bonusOutro);
    music.removeEventListener('error', bonusOutro);
    bonusOutro = null;
    musicWanted = false;
    music.pause();
  }
  function stopJingle() {
    cancelBonusOutro();
    if (!resultWanted) return;
    resultWanted = false;
    music.pause();
  }
  const settings = { bgm: { enabled: true, level: 1 }, se: { enabled: true, level: 2 } };
  try {
    const stored = JSON.parse(localStorage.getItem('honey-audio'));
    for (const channel of Object.keys(settings)) {
      const value = stored?.[channel];
      if (typeof value?.enabled === 'boolean') settings[channel].enabled = value.enabled;
      if (Number.isInteger(value?.level) && value.level >= 0 && value.level <= 10) settings[channel].level = value.level;
    }
  } catch { /* Use session settings when storage is unavailable. */ }
  let musicWanted = false;
  let context;
  let musicGain;
  let queenIntro = false;
  let introTime = 0;
  let silentAlarm = false;
  let dialogueSilent = false;
  let alarmSource = null;

  let lastGem = -Infinity;
  let gemStep = 0;
  const clips = new Map();
  const voices = new Map();
  const potCues = {
    'pot-peek': [[0,205,79,.60,.24], [.11,414,158,.46,.13,'triangle'], [.22,188,440,.28,.14]],
    'pot-lock': [[0,590,1150,.14,.17], [.12,790,1530,.17,.14]],
    'pot-launch': [[0,123,767,.4,.145,'sawtooth'], [.12,440,95,.33,.19,'triangle']],
    'pot-return': [[0,620,103,.47,.15,'triangle'], [.19,216,65,.24,.13]],
  };

  function potSound(name) {
    if (context?.state !== 'running') return;
    const now = context.currentTime;
    for (const [delay, start, end, duration, volume, type = 'sine'] of potCues[name]) {
      const osc = context.createOscillator(), gain = context.createGain(), t = now + delay;
      osc.type = type;
      osc.frequency.setValueAtTime(start, t);
      osc.frequency.exponentialRampToValueAtTime(end, t + duration);
      gain.gain.setValueAtTime(.0001, t);
      gain.gain.exponentialRampToValueAtTime(volume * Math.sqrt(settings.se.level / 10), t + .016);
      gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
      osc.connect(gain).connect(context.destination);
      osc.start(t);
      osc.stop(t + duration);
    }
  }

  function vineSound(name) {
    if (context?.state !== 'running') return;
    const tap = Number(name.split('-')[2]);
    const [start, end, duration, type, volume] = tap
      ? [370+68*tap, 460+75*tap, .12, 'triangle', .15]
      : {
          'vine-lock': [1050, 720, .17, 'sine', .16],
          'vine-launch': [160, 730, .36, 'sawtooth', .13],
          'vine-bite': [380, 40, .21, 'sawtooth', .24],
          'vine-chew': [110, 210, .16, 'triangle', .36],
          'vine-spit': [890, 98, .39, 'triangle', .19],
          'vine-escape': [510, 1800, .32, 'triangle', .28],
        }[name];
    const osc = context.createOscillator(), gain = context.createGain(), t = context.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(start, t);
    osc.frequency.exponentialRampToValueAtTime(end, t+duration);
    gain.gain.setValueAtTime(volume * Math.sqrt(settings.se.level/10), t);
    gain.gain.exponentialRampToValueAtTime(.0001, t+duration);
    osc.connect(gain).connect(context.destination);
    osc.start(t);
    osc.stop(t+duration);
  }

  function prepareSounds() {
    if (location.protocol === 'file:' || !window.AudioContext) return;
    if (!context) {
      try { context = new AudioContext(); } catch { return; }
      if (context.createMediaElementSource) {
        musicGain = context.createGain();
        context.createMediaElementSource(music).connect(musicGain);
        musicGain.connect(context.destination);
      }
      setMusicLevel();
      // Start the output path within the gesture, before the WAV downloads finish.
      const prime = context.createBufferSource();
      prime.buffer = context.createBuffer(1, 1, context.sampleRate);
      prime.connect(context.destination);
      prime.onended = () => prime.disconnect();
      prime.start();
      for (const [name, sound] of effects) {
        if (name === 'hover' || name === 'Blume_Escape') continue;
        fetch(sound.src).then(response => {
          if (!response.ok) throw new Error(response.statusText);
          return response.arrayBuffer();
        }).then(data => context.decodeAudioData(data)).then(buffer => {
          const gain = context.createGain();
          gain.connect(context.destination);
          clips.set(name, { buffer, gain });
          applyVolumes();
        }).catch(() => {}); // Retain media-element playback if decoding fails.
      }
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  }
  function isBonusTrack() {
    const src = music.getAttribute('src');
    return src === bonusTrack || src === hiveTrack;
  }
  function resumeMusic() {
    if (music.ended && isBonusTrack()) return;
    if (!dialogueSilent && (musicWanted || (resultWanted && !music.ended)) && settings.bgm.enabled && music.paused) music.play().catch(() => {});
  }
  function activateAudio() {
    try {
      if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
    } catch { /* Some embedded browsers restrict audio session control. */ }
    prepareSounds();
    resumeMusic();
  }
  for (const event of ['pointerup', 'touchend', 'keydown']) {
    window.addEventListener(event, activateAudio, { capture: true, passive: true });
  }
  const volumes = {
    'web-snap': 1, 'web-land': 1,
    'web-run0': 1, 'web-run1': 1, 'web-run2': 1,
    'web-wind': 1, 'web-dive': 1, 'web-bonus': 1,
    'web-bite': .72,
    'web-descend': .72,
    'web-escape': .72,
    'web-fang': .72,
    'web-glint': .72,
    'web-lunge': .72,
    'web-return': .72,
    'web-snare': .72,
    'web-tap1': .72,
    'web-tap2': .72,
    'web-tap3': .72,
    'web-tap4': .72,
    'web-tap5': .72,
    'web-tap6': .72,
    'web-tap7': .72,
    'web-tap8': .72,
    'web-tick': .27,
    'web-timeout': .72,
    'menu-cursor': .55,
    'menu-confirm': .62,
    'menu-cancel': .54,
    'player-shot': .16,
    'player-hit': .45,
    'enemy-defeat': .33,
    'boss-defeat': .56,
    'queen-escape': .42,
    'boss-shot': .31,
    'plant-jump': .90,
    'plant-slam': .81,
    'glass-rain': .91,
    'glass-shot': .94,
    'glass-floor': .88,
    'queen-crack-1': .82,
    'queen-crack-2': .88,
    'queen-crack-3': .98,
    'queen-shatter': .89,
    'hive-wing': .55,
    'Blume_Slash': .50,
    'Blume_Glint': .23,
    'Mantis_Blume_Shatter': .62,
    'hover': .42,
    'Blume_Escape': .48,
    'boss-hit': .36,
    'boss-warning': .52,
    claris_voice_01: .95,
    claris_voice_02: .95,
    claris_cry: .95,
    ace_voice_01: .95,
    ace_voice_02: .95,
    ace_voice_03: .95,
    weaver_voice_01: 1,
    weaver_voice_02: .82,
    weaver_voice_03: .88,
    hornet_queen_voice_01: 1,
    blume_voice_01: .98,
    blume_voice_02: .93,
    blume_voice_03: .95,
    'blume-gust': .95,
    'silk-pluck': .9,
    'silk-break': .9,
    'hp-recovery': .46,
    'special-bonus': .53,
    'gem-pickup': .42,
    'power-up': .55,
    'full-power': .56,
    'rank-tick': .20,
    'rank-buzz': .17,
    'rank-pop': .25,
    'rank-third': .28,
    'rank-second': .29,
    'rank-first': .32,
  };
  const effects = new Map(Object.entries(volumes).map(([name, volume]) => {
    const src = name === 'hornet_queen_voice_01' ? './assets/voice/hornet_queen/' + name + '.mp3'
      : name.startsWith('blume_voice_') ? './assets/voice/mantis_blume/' + name + '.mp3'
      : name.startsWith('weaver_voice_') ? './assets/voice/silk_weaver/' + name + '.mp3'
      : name.startsWith('ace_voice_') ? './assets/voice/dragonfly_ace/' + name + '.mp3'
      : name.startsWith('claris_') ? './assets/voice/vespa_claris/' + name + '.mp3'
      : name === 'hive-wing' ? './assets/stage05/wing.wav' : './assets/se/' + name + '.wav';
    const sound = new Audio(src);
    sound.preload = 'auto';
    sound.volume = volume;
    return [name, sound];
  }));

  // One transport for both the game and the event viewer. The scene clock
  // drives seeks, pause/resume and recovery from a stalled frame.
  let voice;
  function stopVoice() {
    if (!voice) return;
    if (voice.source) {
      voice.source.stop();
      voice.source.disconnect();
    } else voice.media.pause();
    voice = null;
  }
  function syncVoice(name, position) {
    if (!name || position < 0 || !settings.se.enabled || !settings.se.level) return stopVoice();
    const clip = clips.get(name);
    const media = effects.get(name);
    const duration = clip ? clip.buffer.duration : media.duration;
    if (position >= duration) return stopVoice();
    if (voice?.name === name) {
      const elapsed = voice.source ? context.currentTime - voice.origin : media.currentTime;
      if (Math.abs(elapsed - position) < .11) return;
    }
    stopVoice();
    if (clip && context.state === 'running') {
      const source = context.createBufferSource();
      source.buffer = clip.buffer;
      source.connect(clip.gain);
      source.start(0, position);
      voice = { name, source, origin: context.currentTime - position };
    } else if (media.readyState >= 1) {
      media.currentTime = position;
      voice = { name, media };
      media.play().catch(() => {});
    }
  }

  const wings = effects.get('hover');
  wings.loop = true;
  let buzzing = false;
  function blumeWings(active) {
    active = Boolean(active && musicWanted);
    if (active === buzzing) return;
    buzzing = active;
    if (active) wings.play().catch(() => {});
    else wings.pause();
  }
  const alarm = effects.get('boss-warning');
  const roadTrack = stage => stage === 4 ? './assets/bgm/midnight_greenhouse.mp3' : stage === 5 ? bossTrack : stage === 3 ? './assets/bgm/silkwood_forest.mp3' : stage === 2 ? streamTrack : stageTrack;
  function switchBattleTrack(track) {
    if (music.getAttribute("src") !== track) music.src = track;
    setMusicLevel();
    resumeMusic();
  }
  function finishQueenIntro() {
    if (!queenIntro || !musicWanted) return;
    pauseIntroAlarm();
    dialogueSilent = false;
    queenIntro = false;
    switchBattleTrack(bossTrack);
  }

  function pauseIntroAlarm() {
    if (alarmSource) {

      alarmSource.onended = null;
      alarmSource.stop();
      alarmSource.disconnect();
      alarmSource = null;
    }
    alarm.pause();
  }
  function playIntroAlarm() {
    if (silentAlarm || introTime >= 2.19) return;
    const clip = clips.get('boss-warning');
    if (clip && context.state === 'running') {
      alarmSource = context.createBufferSource();
      alarmSource.buffer = clip.buffer;
      alarmSource.connect(clip.gain);
      alarmSource.onended = () => {
        alarmSource.disconnect();
        alarmSource = null;

      };

      alarmSource.start(0, introTime);
    } else {
      alarm.currentTime = introTime;
      alarm.play().catch(() => { silentAlarm = true; });
    }
  }
  let defeatFade = 1, throneLevel = 1;
  function setMusicLevel() {
    const fade = queenIntro ? Math.max(0, 1 - introTime / 1.9) : 1;
    const level = settings.bgm.level / 10 * fade * defeatFade * throneLevel;
    if (musicGain) musicGain.gain.value = level;
    music.volume = musicGain ? 1 : level;
  }
  function applyVolumes() {
    setMusicLevel();
    music.muted = !settings.bgm.enabled || settings.bgm.level === 0;
    for (const [name, sound] of effects) {
      const level = volumes[name] * Math.sqrt(settings.se.level / 10);
      sound.volume = level;
      sound.muted = !settings.se.enabled || settings.se.level === 0;
      const clip = clips.get(name);
      if (clip) clip.gain.gain.value = settings.se.enabled ? level : 0;
    }
  }
  let fileHiveContext;
  const hiveNotes = {
    digit: [920], delete: [510], confirm: [720, 920], granted: [660, 880, 1100, 1320], denied: [155, 120],
  };
  applyVolumes();
  return {
    hiveTone(name) {
      if (!settings.se.enabled || !settings.se.level) return;
      prepareSounds();
      let output = context;
      if (!output && location.protocol === 'file:' && window.AudioContext) {
        try { output = fileHiveContext ??= new AudioContext(); } catch { return; }
        if (output.state !== 'running') output.resume().catch(() => {});
      }
      if (!output) return;
      const step = name === 'denied' ? .095 : .065;
      const start = output.currentTime + (name === 'granted' || name === 'denied' ? .135 : 0);
      for (const [i, frequency] of hiveNotes[name].entries()) {
        const oscillator = output.createOscillator();
        const gain = output.createGain();
        const time = start + step * i;
        oscillator.type = name === 'denied' ? 'sawtooth' : 'triangle';
        oscillator.frequency.value = frequency;
        oscillator.connect(gain);
        gain.connect(output.destination);
        gain.gain.setValueAtTime(.13 * Math.sqrt(settings.se.level / 10), time);
        gain.gain.exponentialRampToValueAtTime(.001, time + step);
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
        oscillator.start(time);
        oscillator.stop(time + step);
      }
    },
    // Short noise transient for the silk breaking. Respect the SE setting on file: too.
    settings, syncVoice, stopVoice,
    startSelection() {
      dialogueSilent = false;
      prepareSounds();
      musicWanted = true;
      music.loop = false;
      music.src = './assets/bgm/honey_select.mp3';
      const targetSeconds = 29;
      music.preservesPitch = true;
      music.onloadedmetadata = () => {
        if (Number.isFinite(music.duration) && music.duration > 0) {
          music.playbackRate = music.duration / targetSeconds;
        }
      };
      music.onended = () => { musicWanted = false; };
      setMusicLevel();
      resumeMusic();
    },
    selectionVisibility(hidden) {
      musicWanted = !hidden && !music.ended;
      if (hidden) music.pause();
      else resumeMusic();
    },
    stopSelection() {
      musicWanted = false;
      music.onloadedmetadata = null;
      music.onended = null;
      music.pause();
      music.playbackRate = 1;
    },
    async playRanking(elapsed) {
      if (!rankingWanted) {
        music.src = "./assets/bgm/ranking.mp3";
        music.loop = false;
        rankingWanted = true;
      }
      music.currentTime = elapsed;
      return music.play();
    },
    stopRanking() {
      if (!rankingWanted) return;
      rankingWanted = false;
      music.pause();
    },
    stopRankingEffects() {
      for (const [name, sound] of effects) {
        if (!name.startsWith('rank-')) continue;
        voices.get(name)?.source.stop();
        sound.pause();
      }
    },
    adjust(channel, delta) {
      const option = settings[channel];
      if (delta === 0) option.enabled = !option.enabled;
      else option.level = Math.max(0, Math.min(10, option.level + delta));
      applyVolumes();
      try { localStorage.setItem('honey-audio', JSON.stringify(settings)); } catch { /* Session only. */ }
    },
    throneVolume(level) {
      if (level === throneLevel) return;
      throneLevel = level;
      setMusicLevel();
    },
    fadeDefeat(level) {
      defeatFade = level;
      setMusicLevel();
    },
    startBonusMusic(phase = 'course') {
      stopJingle();
      prepareSounds();
      dialogueSilent = false;
      music.loop = false;
      music.src = phase === 'departure' ? hiveTrack : bonusTrack;
      musicWanted = true;
      defeatFade = 1;
      setMusicLevel();
      resumeMusic();
    },
    resumeBonusMusic() {
      if (music.ended || !isBonusTrack()) return;
      musicWanted = true;
      resumeMusic();
    },
    finishBonusMusic() {
      // The final notes continue over the tally. Never restart a finished track.
      if (bonusOutro) return;
      if (music.getAttribute('src') === bonusTrack && !music.ended && !music.paused && !music.error && !music.muted) {
        bonusOutro = () => this.playResult(true);
        music.addEventListener('ended', bonusOutro);
        music.addEventListener('error', bonusOutro);
      } else {
        this.playResult(true);
      }
    },
    playResult(clear) {
      cancelBonusOutro();
      defeatFade = 1;
      if (queenIntro) pauseIntroAlarm();
      dialogueSilent = false;
      queenIntro = false;
      // Reuse the stage's gesture-activated media element for automatic results.
      musicWanted = false;
      rankingWanted = false;
      resultWanted = true;
      music.loop = false;
      music.src = clear ? clearTrack : overTrack;
      setMusicLevel();
      resumeMusic();
    },
    get resultPlayhead() {
      return resultWanted && !music.paused && !music.muted && !music.error ? music.currentTime : null;
    },
    get resultEnded() { return resultWanted && music.ended; },
    clearJingleComplete(timer, dt) {
      timer.elapsed += dt;
      const position = this.resultPlayhead;
      timer.stalled = position === null || position === timer.position ? timer.stalled + dt : 0;
      timer.position = position;
      // Use the jingle length only for muted, blocked or stalled playback.
      return this.resultEnded || (timer.elapsed >= 6.814 && timer.stalled >= 1);
    },
    stopJingle,
    silenceQueenBattle() {
      dialogueSilent = true;
      music.pause();
    },
    finishQueenIntro,
    playBossTrack() { switchBattleTrack(bossTrack); },
    playFinalBattle() { switchBattleTrack(finalURL || finalTrack); },
    playRoadTrack(stage) { switchBattleTrack(roadTrack(stage)); },
    cancelQueenIntro() {
      pauseIntroAlarm();
      queenIntro = dialogueSilent = false;
      setMusicLevel();
    },
    startQueenWarning() {
      dialogueSilent = false;
      queenIntro = true;
      introTime = 0;
      silentAlarm = !settings.se.enabled || settings.se.level === 0;
      alarm.currentTime = 0;
      playIntroAlarm();
    },
    advanceQueenIntro(time) {
      introTime = time;
      setMusicLevel();
      if (!dialogueSilent && time >= 1.9) {
        dialogueSilent = true;
        music.pause();
      }
      if (time >= 2.19 && (alarmSource || !alarm.paused)) pauseIntroAlarm();
    },
    startMusic(restart, stage = 1) {
      prepareSounds();
      stopJingle();
      rankingWanted = false;
      music.loop = true;
      if (restart) {
        dialogueSilent = false;
        if (queenIntro) pauseIntroAlarm();
        queenIntro = false;
        alarm.pause();
        lastGem = -Infinity;
        setMusicLevel();
        if (stage === 5) preloadFinalTrack();
        const track = roadTrack(stage);
        if (music.getAttribute('src') !== track) music.src = track;
        else music.currentTime = 0;
      }
      musicWanted = true;
      resumeMusic();
      if (queenIntro) playIntroAlarm();
    },
    blumeWings,
    escapeWings(time, voiced = false) {
      const escape = effects.get('Blume_Escape');
      if (time == null || !musicWanted) {
        if (!escape.paused) escape.pause();
      } else if (escape.paused && time < 3.03) {
        escape.volume = (voiced ? .26 : volumes.Blume_Escape) * Math.sqrt(settings.se.level / 10);
        escape.currentTime = time;
        escape.play().catch(() => {});
      }
    },
    pauseMusic() {
      effects.get('Blume_Escape').pause();
      blumeWings(false);
      musicWanted = false;
      music.pause();
      if (queenIntro) pauseIntroAlarm();
    },
    resetGemPitch() { lastGem = -Infinity; },
    stopWebEffects() {
      for (const [name, sound] of effects) {
        if (!name.startsWith('web-')) continue;
        voices.get(name)?.source.stop();
        sound.pause();
      }
    },
    play(events, windOffset = 0, soundX) {
      if (!settings.se.enabled || settings.se.level === 0) return;
      for (const name of events) {
        if (name.startsWith('pot-')) {
          potSound(name);
          continue;
        }
        if (name.startsWith('vine-')) {
          vineSound(name);
          continue;
        }
        if (queenIntro && name === 'boss-warning') continue;
        const power = name === 'full-power' || name === 'power-up';
        const voiceKey = power ? 'power-up' : name;
        if (power) effects.get(name === 'power-up' ? 'full-power' : 'power-up').pause();
        let pitch = 1;
        if (name === 'gem-pickup') {
          const now = performance.now();
          if (now - lastGem < 45) continue;
          gemStep = now - lastGem < 400 ? Math.min(7, gemStep + 1) : 0;
          lastGem = now;
          pitch = 2 ** (gemStep / 12);
        }
        const clip = clips.get(name);
        if (clip && context.state === 'running') {
          const previous = voices.get(voiceKey);
          if (name === 'boss-hit' && previous && context.currentTime - previous.start < .075) continue;
          if (previous) previous.source.stop();
          const source = context.createBufferSource();
          source.buffer = clip.buffer;
          source.playbackRate.value = pitch;
          const x = soundX?.[name];
          if (x != null && context.createStereoPanner) {
            const pan = context.createStereoPanner();
            pan.pan.value = Math.max(-1, Math.min(1, (x - 270) / 295));
            source.connect(pan);
            pan.connect(clip.gain);
          } else source.connect(clip.gain);
          voices.set(voiceKey, { source, start: context.currentTime });
          source.onended = () => {
            source.disconnect();
            if (voices.get(voiceKey)?.source === source) voices.delete(voiceKey);
          };
          source.start(0, name === 'web-wind' ? windOffset : 0);
          continue;
        }
        const effect = effects.get(name);
        if (name === 'gem-pickup') {
          effect.preservesPitch = false;
          effect.playbackRate = pitch;
        }
        if (name === 'boss-hit' && !effect.paused && effect.currentTime < .075) continue;
        effect.currentTime = name === 'web-wind' ? windOffset : 0;
        effect.play().catch(() => {
          // The browser can block audio until a user gesture.
        });
      }
    },
  };
}
