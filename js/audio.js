function createHoneyBeeAudio() {
  const music = new Audio('./assets/bgm/garden_dash.mp3');
  music.loop = true;
  const clearMusic = new Audio('./assets/bgm/stage_clear_01.mp3');
  const settings = { bgm: { enabled: true, level: 1 }, se: { enabled: true, level: 2 } };
  try {
    const stored = JSON.parse(localStorage.getItem('honey-audio'));
    for (const channel of Object.keys(settings)) {
      const value = stored?.[channel];
      if (typeof value?.enabled === 'boolean') settings[channel].enabled = value.enabled;
      if (Number.isInteger(value?.level) && value.level >= 1 && value.level <= 10) settings[channel].level = value.level;
    }
  } catch { /* Use session settings when storage is unavailable. */ }
  let musicWanted = false;
  function resumeMusic() {
    if (musicWanted && settings.bgm.enabled && music.paused) music.play().catch(() => {});
  }
  // A controller-only launch may need a subsequent browser activation.
  window.addEventListener('pointerup', resumeMusic);
  window.addEventListener('keydown', resumeMusic);
  const volumes = {
    'menu-cursor': .55,
    'menu-confirm': .62,
    'menu-cancel': .54,
    'player-shot': .16,
    'player-hit': .45,
    'enemy-defeat': .33,
    'boss-defeat': .56,
    'boss-shot': .31,
    'boss-hit': .36,
  };
  const effects = new Map(Object.entries(volumes).map(([name, volume]) => {
    const sound = new Audio('./assets/se/' + name + '.wav');
    sound.preload = 'auto';
    sound.volume = volume;
    return [name, sound];
  }));

  function applyVolumes() {
    music.volume = clearMusic.volume = settings.bgm.level / 10;
    music.muted = clearMusic.muted = !settings.bgm.enabled;
    for (const [name, sound] of effects) {
      sound.volume = volumes[name] * settings.se.level / 10;
      sound.muted = !settings.se.enabled;
    }
  }
  applyVolumes();
  return {
    settings,
    adjust(channel, delta) {
      const option = settings[channel];
      if (delta === 0) option.enabled = !option.enabled;
      else option.level = Math.max(1, Math.min(10, option.level + delta));
      applyVolumes();
      try { localStorage.setItem('honey-audio', JSON.stringify(settings)); } catch { /* Session only. */ }
    },
    playClear() {
      clearMusic.currentTime = 0;
      if (settings.bgm.enabled) clearMusic.play().catch(() => {});
    },
    stopClear() { clearMusic.pause(); },
    startMusic(restart) {
      clearMusic.pause();
      if (restart) music.currentTime = 0;
      musicWanted = true;
      resumeMusic();
    },
    pauseMusic() {
      musicWanted = false;
      music.pause();
    },
    play(events) {
      if (!settings.se.enabled) return;
      for (const name of events) {
        const effect = effects.get(name);
        if (name === 'boss-hit' && !effect.paused && effect.currentTime < .075) continue;
        effect.currentTime = 0;
        effect.play().catch(() => {
          // The browser can block audio until a user gesture.
        });
      }
    },
  };
}
