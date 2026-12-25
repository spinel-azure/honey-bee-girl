async function mountHoneyBeeGirl() {
  const { Game, HORNET_QUEEN, isBossEnraged } = HoneyBeeGame;
  const { createRenderer } = HoneyBeeRenderer;
  const gamepad = createHoneyBeeGamepad();
  const audio = createHoneyBeeAudio();
  const splash = document.getElementById('studio-splash');
  const splashDone = (async () => {
    try {
      if (typeof playStudioSplash === 'function') {
        await playStudioSplash(splash, {
          assetRoot: './assets/splash/',
          volume: audio.settings.se.enabled ? audio.settings.se.level / 10 : 0,
          confirm: () => gamepad.poll(document.hasFocus()).confirm,
        });
      }
    } finally {
      splash.hidden = true;
      document.getElementById('game').inert = false;
      gamepad.suspend();
    }
  })().catch(error => console.warn('Studio splash skipped', error));
  const STEP = 1 / HoneyBeeGame.TICKS_PER_SECOND;
  const FRONT_STEPS = 18;
  const HAND_OUT_STEPS = 12;
  const WAVE_STEPS = FRONT_STEPS + HAND_OUT_STEPS;
  const TURN_STEPS = 48;
  const GO_STEPS = 30;
  const INTRO_STEPS = WAVE_STEPS + TURN_STEPS + GO_STEPS;
  // Nine greeting poses precede the Sky Dash flight loop.
  const SISTER_POSE_END_MS = [120,190,270,330,380,560,720,860,980];
  const SISTER_TURN_STEPS = Math.ceil(.980 / STEP);
  const byId = id => document.getElementById(id);
  const canvas = byId('field');
  const backdrop = byId('backdrop');
  const title = byId('title');
  const titleHoney = byId('title-honey');
  const overlay = byId('overlay');
  const hud = byId('hud');
  const bossHud = byId('boss-hud');
  const bossName = byId('boss-name');
  const controls = byId('controls');
  const eventLayers = [byId('queen-event'), backdrop, hud, controls, canvas];
  const queenEntrance = createQueenEvent(...eventLayers);
  const queenDefeat = createQueenEvent(...eventLayers, true);
  function syncDialogue(scene, time) {
    if (scene.speech) audio.syncVoice(scene.speech.name, time - scene.speech.start);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.stopVoice();
  });
  const aceBackdrop = byId("ace-event-backdrop");
  const aceLayers = [eventLayers[0], aceBackdrop, hud, controls, canvas];
  const aceEntrance = createQueenEvent(...aceLayers, false, true);
  const aceDefeat = createQueenEvent(...aceLayers, true, true);
  const weaverEntrance = createQueenEvent(...aceLayers, false, false, true);
  const weaverDefeat = createQueenEvent(...aceLayers, true, false, true);
  const blumeEntrance = createBlumeEvent(eventLayers[0], hud, controls, canvas, false);
  const blumeDefeat = createBlumeEvent(eventLayers[0], hud, controls, canvas, true);
  let queenEvent = queenEntrance;
  let queenEventTime = null;
  let queenEventReplay = false;
  const eventScenes = createEventScenes();
  const start = byId('start');
  const gamepadStatus = byId('gamepad-status');
  const primary = byId('primary-action');
  const resultArt = byId('result-art');
  const defeatCanvas = byId("defeat-scene");
  let defeatScene, defeatTime = 0, defeatSound = false;
  let lastDefeatPlayhead = null, stalledDefeatSeconds = 0;
  const shareForm = byId('share-form');
  const shareCode = byId('share-code');
  const shareStatus = byId('share-status');
  let runRecord;
  const shareRun = byId('share-run');
  const sectionScores = new Map();
  const allClear = () => runRecord?.stage === 8;
  let resultInputsAfter = 0;
  let transition = null;
  const nextCue = byId('next-cue');
  const actionKey = byId('action-key');
  const actionButton = byId('action');
  let previousName = '';
  try {
    const saved = localStorage.getItem('hbg-player-name') || '';
    if (/^[A-Z0-9.@]{1,3}$/.test(saved)) previousName = saved;
  } catch { /* Optional persistence. */ }
  const attract = HbgRanking.create(byId('ranking-screen'), audio);

  function resetCode() {
    byId('share-output').hidden = true;
    shareCode.value = '';
    shareStatus.textContent = '';
  }
  const entry = createNameEntry(byId('name-entry'), audio, name => {
    if (screen !== 'entry' || !runRecord || debugRun) return;
    previousName = name;
    try { localStorage.setItem('hbg-player-name', name); } catch { /* Session only. */ }
    const record = { ...runRecord, name };
    try {
      shareCode.value = HbgScoreCode.encode(record);
      byId('share-output').hidden = false;
      byId('share-record').textContent = name + '  /  ' + HbgScoreCode.decode(shareCode.value).jst + ' JST';
      shareStatus.textContent = '';
    } catch (error) {
      resetCode();
      byId('share-record').textContent = name;
      shareStatus.textContent = error.message;
    }
    if (!HbgRanking.save({ ...record, code: shareCode.value }, !allClear())) shareStatus.textContent += ' 自己記録を保存できませんでした。';
    resultInputsAfter = performance.now() + 300;
    showResult();
  });
  byId('share-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(shareCode.value);
      shareStatus.textContent = 'コピーしました。';
    } catch {
      shareCode.focus();
      shareCode.select();
      shareStatus.textContent = document.execCommand?.('copy') ? 'コピーしました。' : '選択したコードをコピーしてください。';
    }
  });
  const backTitle = byId('back-title');
  const nextStage = byId('next-stage');
  const resultSelect = byId('result-select');
  const scoreValue = byId('score');
  const killCombo = byId('kill-combo');
  const hitCombo = byId('hit-combo');
  const speedValue = byId('speed');
  const bombCount = byId('bomb-count');
  const life = byId('life');
  const lifeCount = byId('life-count');
  const bossHp = byId('boss-hp');
  const params = new URLSearchParams(location.search);
  const useSkyFlight = params.get('playerArt') !== 'pixel';
  const benchmarkGems = params.has('gemDebug') && params.get('gemHold') !== '0';
  let game = new Game();
  let skyPilot = null;
  const playerSample = { drawMs: null };
  const hiveTrigger = byId('hive-trigger');
  const hiveDialog = byId('hive-access');
  const stageSelect = byId('stage-select');
  const stageButtons = [...stageSelect.querySelectorAll('[data-stage]')];
  const stageStatus = byId('stage-status');
  const stageCursor = byId('stage-cursor');
  const cursorPaint = stageCursor.getContext('2d');
  const cursorBumble = { x: 32, y: 32, size: 55, time: 0 };
  let highlightedStage, stageRequest;
  const debugFps = byId('debug-fps');
  let debugRun = false;
  let seamless = false;
  let pendingStage = null;
  let checkpoint = null;
  const debugActions = byId('debug-actions');
  const stageChoices = byId('stage-choices');
  const seamlessButton = byId('seamless');
  const chooseStage = byId('choose-stage');
  const stageBack = byId('stage-back');
  const fpsCheck = byId('fps-check');
  const gemShadowTest = byId('gem-shadow-test');
  const gemTestLabels = ['GEM TEST: OFF', 'GEM TEST: SHADOW OFF', 'GEM TEST: SHADOW ON'];
  let gemTestMode = 0;
  gemShadowTest.addEventListener('click', () => {
    gemTestMode = (gemTestMode + 1) % gemTestLabels.length;
    gemShadowTest.querySelector('span').textContent = gemTestLabels[gemTestMode];
  });
  const powerStats = byId('power-stats');
  let powerArtReady = false;
  let shownPowerAttack, shownPowerItems;
  const honeycomb = createHoneycombIndicator([...hud.querySelectorAll('.honeycomb-cell')]);
  let fpsVisible = true;
  const healthBars = loadHudImages(['player_frame', 'player_fill', 'boss_frame', 'boss_fill']);
  const honeycombArt = loadHudImages(['player_frame_v1.2', 'honeycomb_off', 'honeycomb_on', 'honeycomb_flash']);

  fpsCheck.addEventListener('click', () => {
    fpsVisible = !fpsVisible;
    fpsCheck.setAttribute('aria-pressed', String(fpsVisible));
    fpsCheck.querySelector('span').textContent = fpsVisible ? 'ON' : 'OFF';
    debugFps.hidden = !fpsVisible;
  });
  function loadHudImages(names) {
    return Promise.all(names.map(name => {
      const image = new Image();
      image.src = './assets/images/hp-bars/' + name + '.png';
      return image.decode();
    })).then(() => true, () => false);
  }
  const flightMeter = createFlightMeter(debugFps);
  function pilotArt() {
    return skyPilot ? 'SKY DASH' : useSkyFlight ? 'PIXEL / FALLBACK' : 'PIXEL';
  }
  const hive = createHiveAccess({
    dialog: hiveDialog, trigger: hiveTrigger, bumble: () => bumble, tone: audio.hiveTone,
    onAccess() {
      debugRun = true;
      canvas.parentElement.classList.add('is-debug-run');
      title.hidden = overlay.hidden = hiveTrigger.hidden = true;
      showDebugMenu(false);
    },
  });

  let screen = 'title';
  let runBestText = '---';
  let stageStart = 0, stageResult = null;
  let seamlessResult = null;
  function settleBest(section, score) {
    return HbgStageBest.settlePlay(section, game.characterId, score, debugRun, seamless);
  }
  const stageBoard = byId('stage-best');
  const report = byId('result-debug');
  function showReport(text) {
    report.querySelector('div').textContent = text;
    report.hidden = false;
  }
  let render;
  let accumulator = 0;
  let last = 0;
  let shownBoss = null;
  let introSteps = 0;

  const padded = value => String(value).padStart(8, '0');

  function setText(element, value) {
    const text = String(value);
    if (element.textContent !== text) element.textContent = text;
  }

  function setHealth(element, fraction) {
    const value = String(fraction);
    if (element.style.getPropertyValue('--health') !== value) element.style.setProperty('--health', value);
  }

  function showCombo(element, chain, label) {
    const visible = chain.count > 0 && game.elapsed <= chain.expires && !game.victory && !game.outcome;
    if (element.hidden === visible) element.hidden = !visible;
    if (visible && element.dataset.count !== String(chain.count)) {
      element.dataset.count = String(chain.count);
      setText(element, chain.count + ' ' + label + '  +' + chain.points.toLocaleString('en-US') + 'pts');
    }
  }

  const touchButtons = controls.querySelector('.touch-controls');
  function paint(slow) {
    const ready = introSteps > GO_STEPS;
    const sister = game.characterId === 1;
    const introAge = (sister ? SISTER_TURN_STEPS + GO_STEPS : INTRO_STEPS) - introSteps;
    const introMs = introAge * STEP * 1000;
    const waving = introAge < WAVE_STEPS;
    const audience = game.audienceTime != null;
    if (hud.hidden !== audience) hud.hidden = audience;
    touchButtons.style.visibility = audience || game.capture ? 'hidden' : '';
    audio.throneVolume(game.throneVolume ?? 1);
    const greenhousePlay = screen === 'play' && game.stage === 4 && !game.outcome;
    audio.blumeWings(screen === 'play' && !game.outcome && (game.stage === 4 || game.blumeRematch)
      && game.boss?.kind === HORNET_QUEEN);
    const wingTime = game.blumeExit ? game.escapeTime - 1.4 : game.escapeTime;
    audio.escapeWings(greenhousePlay && game.defeatedQueen && wingTime >= 0 ? wingTime : null, !!game.blumeExit);
    render.battle(game, {
      bumble,
      slow, debugRun, gemShadows: !debugRun || gemTestMode !== 1, skyPilot, playerSample: debugRun ? playerSample : null,
      animationTime: (game.web?.time ?? game.elapsed) + (sister ? Math.max(0, introAge - SISTER_TURN_STEPS) : introAge) * STEP,
      introText: ready ? 'READY' : introSteps > 0 ? 'GO!' : '',
      turnFrame: ready ? (sister ? SISTER_POSE_END_MS.findIndex(end => introMs < end) : waving ? Number(introAge >= FRONT_STEPS) : 2 + Math.floor((introAge - WAVE_STEPS) / (TURN_STEPS / 4))) : -1,
      turnRemaining: ready ? Math.min(1, sister ? (980 - introMs) / 600 : (introSteps - GO_STEPS) / (HAND_OUT_STEPS + TURN_STEPS)) : 0,
    });
    setText(scoreValue, padded(game.score));
    showCombo(killCombo, game.killChain, 'KILL');
    showCombo(hitCombo, game.hitChain, 'HIT');
    setText(bombCount, game.bombs);
    byId('bomb').disabled = game.bossProtection > 0 || Boolean(game.capture);
    actionButton.hidden = !game.bridgePasses.some(pass => pass.state === 'warning');
    if (!actionButton.hidden) setText(actionKey, gamepad.connected ? 'X / □' : 'C KEY');
    setText(speedValue, slow ? 'MOVE:SLOW' : 'MOVE:FAST');
    setText(lifeCount, 'HP ' + game.hp + ' / ' + game.pilot.maxHp);
    setHealth(life, game.hp / game.pilot.maxHp);
    powerStats.hidden = !debugRun || screen !== 'play' || Boolean(introSteps) || game.victory || Boolean(game.outcome);
    if (game.powerEnabled) {
      const nowMs = game.elapsed * 1000;
      if (honeycomb.level !== game.powerLevel) honeycomb.setLevel(game.powerLevel, { flash: true, nowMs });
      life.parentElement.classList.toggle('full-power', game.powerLevel === 4);
      honeycomb.update(nowMs);
      if (!powerStats.hidden) {
        const attack = game.attackProfile(slow);
        const items = game.powerHoneys.length;
        if (shownPowerAttack !== attack || shownPowerItems !== items) {
          shownPowerAttack = attack;
          shownPowerItems = items;
          setText(powerStats, 'POWER ' + game.powerLevel + ' / 4  ' + game.pilot.name + ' ' + (slow ? 'SLOW' : 'FAST')
            + '\n' + (attack.width ? 'LASER ' + attack.width + 'px' : 'SHOT x' + attack.count)
            + ' / DPS ' + attack.dps.toFixed(2)
            + '\nCELLS ' + (game.powerLevel - 1) + '/3 / ITEMS ' + items);
        }
      }
    }
    const activeBoss = queenEventTime === null && game.boss && game.boss.hp > 0 ? game.boss : null;
    if ((activeBoss?.kind ?? null) !== shownBoss) {
      shownBoss = activeBoss?.kind ?? null;
      bossHud.setAttribute('aria-hidden', String(!activeBoss));
      if (activeBoss) {
        const names = game.stage === 4 ? ['FLEISCHFRESSER', 'MANTIS BLUME'] : game.stage === 2 ? ['RIPPLE GUARD', 'DRAGONFLY ACE'] : ['FLOWER GUARD', 'VESPA CLARIS'];
        bossName.classList.toggle('silkwood', game.stage >= 3);
        bossName.textContent = 'BOSS:' + (game.stage === 5 ? game.bossName : (game.stage === 3 ? ['ARACHNE GUARDIAN', 'SILK WEAVER'] : names)[shownBoss === HORNET_QUEEN ? 1 : 0]);
      }
      else setHealth(bossHp, 0);
    }
    bossHud.classList.toggle('is-enraged', Boolean(activeBoss && isBossEnraged(activeBoss)));
    const timer = byId('boss-chance-time');
    timer.hidden = !activeBoss || game.bossChanceTicks === null;
    if (!timer.hidden) setText(timer, 'TIME BONUS ' + game.bossChanceSecondsLeft.toFixed(1));
    if (activeBoss) {
      render.portrait(game.boss.kind, game.boss.age, game.blumeRematch ? 4 : game.stage, game.bossHitAge(), game.slot);
      setHealth(bossHp, Math.max(0, game.boss.hp / game.boss.maxHp));
    }
  }

  function showPanel(kind, heading, message, action) {
    nextCue.hidden = kind !== 'intermission';
    primary.hidden = !action;
    powerStats.hidden = true;
    report.hidden = true;
    report.open = false;
    HbgStageBest.render(stageBoard, kind === 'intermission' || kind === 'clear' ? stageResult : null);
    HbgStageBest.render(byId('seamless-best'), kind === 'clear' ? seamlessResult : null);
    overlay.dataset.screen = kind;
    shareRun.hidden = true;
    shareForm.hidden = debugRun || !runRecord || !['clear', 'over'].includes(kind);
    hiveTrigger.hidden = kind !== 'options';
    resultSelect.hidden = !(debugRun && !seamless && kind === 'clear');
    nextStage.hidden = !(kind === 'clear' && debugRun && game.stage === 1);
    resultArt.hidden = true;
    screen = kind;
    overlay.hidden = false;
    controls.hidden = true;
    title.inert = true;
    byId('overlay-heading').textContent = heading;
    byId('overlay-text').textContent = message;
    primary.textContent = action;
    backTitle.hidden = !action || kind === 'help' || kind === 'options';
    byId('game-options').hidden = kind !== 'options';
    byId('overlay-text').hidden = kind === 'options';
    (action ? primary : overlay).focus({preventScroll:true});
  }

  function showTitle(focus = start) {
    audio.throneVolume(1);
    transition = null;
    primary.hidden = false;
    nextCue.hidden = true;
    audio.play(['menu-cancel']);
    audio.stopJingle();
    audio.blumeWings(false);
    audio.escapeWings(null);
    audio.stopVoice();
    if (queenEventTime !== null) {
      queenEvent.close();
      audio.cancelQueenIntro();
    }
    queenEventTime = null;
    screen = 'title';
    bonusSelected = violetPreview = false;
    stageSelect.hidden = true;
    stageRequest = null;
    game = new Game();
    runRecord = null;
    shareRun.hidden = true;
    sectionScores.clear();
    debugRun = false;
    seamless = false;
    pendingStage = checkpoint = null;
    canvas.parentElement.classList.remove('is-debug-run');
    powerStats.hidden = true;
    skyPilot = null;
    debugFps.hidden = true;
    flightMeter.reset();
    hiveTrigger.hidden = true;
    input.reset();
    overlay.hidden = hud.hidden = controls.hidden = canvas.hidden = backdrop.hidden = true;
    extraScreen.hidden = true;
    title.hidden = title.inert = false;
    focus.focus();
  }

  function play(retry, characterId = game.characterId, carryPower = 1, previous = null) {
    if (!render) return;
    if (!previous) audio.play(['menu-confirm']);
    input.reset();
    if (retry) {
      audio.stopVoice();
      primary.hidden = false;
      nextCue.hidden = true;
      runRecord = null;
      shareRun.hidden = true;
      shareForm.hidden = true;
      if (queenEventTime !== null) queenEvent.close();
      queenEventTime = null;
      if (!debugRun && !previous && game.stage !== 1) game = new Game();
      game.reset(characterId);
      stageResult = seamlessResult = null;
      stageStart = previous ? previous.score : game.score;
      if (game.stage === 5) game.showAudience = eventScenes.shouldPlay(5, 'hornet-queen', 'before');
      if (previous) {
        game.score = previous.score;
        game.hp = previous.hp;
        game.bombs = previous.bombs;
      } else {
        sectionScores.clear();
      }
      skyPilot = useSkyFlight ? render.skyFlights[characterId] : null;
      if (debugRun) flightMeter.reset();
      game.powerEnabled = powerArtReady;
      game.setPowerLevel(game.stage === 5 && !previous ? HIVE_ROUTE.startPower : carryPower);
      honeycomb.setLevel(1);
      if (game.powerLevel > 1) honeycomb.setLevel(game.powerLevel);
      introSteps = characterId === 1 ? SISTER_TURN_STEPS + GO_STEPS : INTRO_STEPS;
    }
    screen = queenEventTime === null ? 'play' : 'queen-event';
    audio.startMusic(retry, game.stage);
    if (game.web?.wind && game.web.time < 13.53) {
      audio.play(['web-wind'], Math.max(0, game.web.time - 2.83));
    }
    accumulator = 0;
    last = performance.now();
    title.hidden = overlay.hidden = true;
    canvas.hidden = hud.hidden = controls.hidden = false;
    backdrop.hidden = game.stage !== 1;
    canvas.setAttribute('aria-label', ['花畑', '渓流', '絹糸の森', '廃温室', '女王の巣'][game.stage - 1] + 'の戦闘フィールド');
    if (queenEventTime === null) paint(false);
    else queenEvent.draw(queenEventTime);
    if (retry) bossHud.getAnimations().forEach(animation => animation.finish());
  }

  // Vespa replaces the Queen's dialogue but shares her combat type.
  function bossSceneId() {
    return game.stage === 4 ? 'blume' : game.stage === 3 ? 'weaver' : game.stage === 1 ? 'vespa' : HORNET_QUEEN;
  }

  function startBossEvent(defeated) {
    queenEvent = game.stage === 4 ? (defeated ? blumeDefeat : blumeEntrance)
      : game.stage === 3 ? (defeated ? weaverDefeat : weaverEntrance)
      : game.stage === 2 ? (defeated ? aceDefeat : aceEntrance) : (defeated ? queenDefeat : queenEntrance);
    queenEvent.load();
    if (game.stage === 2) render.renderStreamSnapshot(aceBackdrop, game);
    if (game.stage === 3) render.renderSilkwoodSnapshot(aceBackdrop, game);
    queenEventReplay = eventScenes.shouldPlay(game.stage, bossSceneId(), defeated ? 'after' : 'before');
    game.warning = 0;
    game.sounds.delete('boss-warning');
    input.reset();
    audio.blumeWings(false);
    screen = 'queen-event';
    queenEventTime = 0;
    accumulator = 0;
    if (defeated) {
      audio.silenceQueenBattle();
      if (!queenEventReplay) finishBossEvent({ skipped: true });
    } else audio.startQueenWarning();
  }

  function finishBossEvent({ skipped }) {
    if (queenEventTime === null) return;
    const defeated = queenEvent === queenDefeat || queenEvent === aceDefeat || queenEvent === weaverDefeat || queenEvent === blumeDefeat;
    audio.stopVoice();
    queenEvent.close();
    queenEventTime = null;
    accumulator = 0;
    screen = 'play';
    input.reset();
    // The pad is polled throughout dialogue. Keep movement and button edges
    // intact on entry instead of waiting for every control to return to neutral.
    if (defeated) gamepad.suspend();
    if (!skipped) eventScenes.complete(game.stage, bossSceneId(), defeated ? 'after' : 'before');
    if (defeated) {
      if (game.stage === 2) game.beginAceEscape({ voiced: !skipped });
      else game.beginQueenEscape({
        shatter: skipped && queenEvent === blumeDefeat,
        voiced: !skipped && Boolean(queenEvent.speech),
      });
    }
    else {
      if (!skipped) game.protectBossEntrance();
      audio.finishQueenIntro();
    }
  }

  function pause() {
    if (screen !== 'play' && screen !== 'queen-event') return;
    audio.stopVoice();
    audio.pauseMusic();
    if (game.web) audio.stopWebEffects();
    input.reset();
    if (queenEventTime === null) paint(false);
    showPanel('pause', 'PAUSE', 'P / Esc または RESUME で再開', 'RESUME');
  }

  function recordRun(cleared, timestamp = Date.now()) {
    runRecord = { score: game.score, characterId: game.characterId, timestamp, stage: cleared ? 8 : [0, 1, 2, 4, 5, 7][game.stage] };
    if (!cleared) HbgRanking.save({ ...runRecord, name: previousName || '---', code: '' });
    runBestText = HbgStageBest.saveRun(game.score, padded);
  }

  function finish() {
    if (game.outcome === 'clear') {
      if (stageResult) return;
      sectionScores.set('STAGE ' + game.stage, game.score - stageStart);
      stageResult = settleBest(game.stage, game.score - stageStart);
      if (debugRun && seamless && game.stage === 5) {
        seamlessResult = settleBest('run', game.score);
      }
    }
    powerStats.hidden = true;
    runRecord = null;
    resetCode();
    if (game.web) audio.stopWebEffects();
    if (game.outcome === 'clear') audio.pauseMusic();
    input.reset();
    paint(false);
    const clear = game.outcome === 'clear';
    if (!clear) {
      if (!debugRun) recordRun(false);
      screen = overlay.dataset.screen = 'defeat';
      defeatTime = 0;
      defeatSound = false;
      lastDefeatPlayhead = null;
      stalledDefeatSeconds = 0;
      defeatScene.reset();
      defeatScene.draw(0);
      byId('overlay-heading').textContent = 'GAME OVER';
      byId('defeat-pilot').textContent = game.pilot.name + ' / ' + (game.stage >= 3 ? 'STAGE ' + game.stage : HbgScoreCode.stageLabel(game.stage))
        + '\nSCORE ' + padded(game.score);
      shareRun.hidden = debugRun;
      resultArt.hidden = controls.hidden = true;
      overlay.hidden = false;
      overlay.focus({preventScroll:true});
      return;
    }
    audio.playResult(true);
    if (!debugRun && game.stage === 5) {
      resultArt.querySelector('img').src = './assets/images/avif/end_card.avif';
      controls.hidden = hud.hidden = true;
      recordRun(true);
      openScoreEntry();
      return;
    }
    showResult();
  }

  function showEnding() {
    screen = overlay.dataset.screen = 'art';
    controls.hidden = true;
    overlay.hidden = resultArt.hidden = false;
    byId('overlay-heading').textContent = 'THANK YOU FOR PLAYING';
    const illustration = resultArt.querySelector('img');
    resultArt.querySelector('span').textContent = 'TITLE';
    illustration.alt = 'THANK YOU FOR PLAYING! 女王の間で空の玉座を背に立つハニーとシスター';
    resultArt.focus();
  }

  resultArt.addEventListener('click', () => {
    if (screen === 'art') showTitle();
  });

  function showResult() {
    if (!debugRun && runRecord && !allClear()) {
      showPanel('over', 'GAME OVER', HbgScoreCode.stageLabel(runRecord.stage) + ' / ' + game.pilot.name
        + '\n\nSCORE  ' + padded(runRecord.score) + '\nBEST   ' + runBestText, 'RETRY');
      return;
    }
    if (!debugRun && allClear()) {
      showPanel('clear', 'ALL CLEAR!', '', 'NEXT');
      const scores = byId('overlay-text');
      for (const [label, value] of [...sectionScores, ['TOTAL', game.score], ['BEST', runBestText]]) {
        const name = document.createElement('span');
        const points = document.createElement('span');
        name.textContent = label;
        points.textContent = typeof value === 'number' ? padded(value) : value;
        scores.append(name, points);
      }
      backTitle.hidden = true;
      return;
    }
    const clear = game.outcome === 'clear';
    const bonus = clear ? 'HP × ' + game.hp + '   +' + game.clearBonus.life.toLocaleString('en-US')
      + '\nBOMB × ' + game.bombs + '   +' + game.clearBonus.bomb.toLocaleString('en-US') + '\n\n' : '';
    const chance = clear && game.bossChanceText ? game.bossChanceText + '\n' : '';
    const total = game.stage === 1 || seamlessResult ? '' : 'TOTAL SCORE  ' + padded(game.score);
    const message = (game.stage === 4 ? 'STAGE04 / VIOLET GREENHOUSE\nDIVE SUCCESS  ' +
      game.bridgePasses.filter(p => p.success).length + ' / ' + game.bridgePasses.length + '\n' : game.stage === 5 ? "STAGE05 / QUEEN'S HIVE\nTRUE QUEEN DEFEATED\n" : game.stage === 3 ? 'STAGE03 / SILKWOOD FOREST\n' : game.stage === 2 ? 'STAGE02 / FOREST STREAM\n' : '') + game.pilot.name + '\n' + chance + bonus.trimEnd() + (total ? '\n\n' + total : '');
    if (game.stage < 5 && (!debugRun || seamless)) {
      showPanel('intermission', 'STAGE CLEAR!', message, '');
      const destination = [null, 2, 'bonus', 4, 'violet'][game.stage];
      const label = destination === 'bonus' ? 'BONUS STAGE' : destination === 'violet' ? 'BONUS 2nd' : 'STAGE ' + destination;
      nextCue.textContent = 'NEXT  /  ' + label;
      const next = transition = { elapsed: 0, stalled: 0, position: null, ready: false, destination };
      const assets = typeof destination === 'number' ? loadStage(destination) : prepareBonus(game.characterId);
      assets.then(ok => { next.ready = true; next.loaded = ok; }, () => { next.ready = true; });
      return;
    }
    if ((seamless || !debugRun) && clear) showPanel('clear', 'ALL CLEAR!', message, 'RESTART');
    else showPanel(game.outcome, clear ? 'STAGE CLEAR!' : 'GAME OVER', message, 'RETRY');
    if (debugRun && clear) showReport(flightMeter.finish(game, pilotArt(), render.flightCacheBytes(game, skyPilot), gemTestMode));
  }

  function advanceIntermission(dt) {
    const next = transition;
    if (!next || document.hidden) return;
    if (!audio.clearJingleComplete(next, dt)) return;
    if (!next.ready) { nextCue.hidden = true; return; }
    transition = null;
    audio.stopJingle();
    if (!next.loaded) {
      closeSkyDash();
      showPanel('stage-clear', 'LOAD ERROR', '次のステージを読み込めませんでした。', 'RETRY');
    } else if (typeof next.destination === 'number') {
      launchStage(next.destination, game);
    } else {
      revealBonus();
    }
  }

  function advanceDefeat(t) {
    defeatTime = Math.min(DEFEAT_TIMING.ready, t);
    if (defeatTime < DEFEAT_TIMING.sound) audio.fadeDefeat(1 - defeatTime / DEFEAT_TIMING.sound);
    else if (!defeatSound) {
      defeatSound = true;
      audio.playResult(false);
    }
    defeatScene.draw(defeatTime);
    if (defeatTime >= DEFEAT_TIMING.impact) {
      primary.textContent = 'RETRY';
      backTitle.hidden = false;
      overlay.style.setProperty('--menu-opacity', Math.min(1,(defeatTime-DEFEAT_TIMING.impact)/(DEFEAT_TIMING.ready-DEFEAT_TIMING.impact)));
      overlay.dataset.screen = 'defeat-menu';
    }
    if (defeatTime === DEFEAT_TIMING.ready) {
      screen = overlay.dataset.screen = 'defeat-ready';
      resultInputsAfter = performance.now() + 180;
      primary.focus({preventScroll:true});
    }
  }
  overlay.addEventListener('click', event => {
    if (screen !== 'defeat') return;
    event.stopImmediatePropagation();
    advanceDefeat(DEFEAT_TIMING.ready);
  }, true);
  window.addEventListener('keydown', event => {
    if (screen === 'defeat' && event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) advanceDefeat(DEFEAT_TIMING.ready);
    } else if (screen === 'defeat-ready' || screen === 'over') {
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        selectMenuButton(event.key === 'ArrowUp' ? -1 : 1);
      } else if (event.key === 'Enter' && event.repeat) event.preventDefault();
    }
  });
  function useBomb() {
    if (screen === 'play' && introSteps === 0) game.bomb();
  }

  function useAction() {
    if (screen === 'play' && !introSteps) game.dive();
  }

  const input = bindHoneyBeeInput({
    canvas,
    field: byId('game'),
    slowButton: byId('slow'),
    bombButton: byId('bomb'),
    actionButton,
    pauseButton: byId('pause'),
    canPlay: () => screen === 'play',
    getPilot: () => game.pilot,
    onHorizontal: dir => game.escapeInput(dir),
    getCapture: () => game.capture,
    onMove: (dx, dy, touch) => {
      if (game.outcome) return;
      if (touch && introSteps === 0) game.dragMove(dx, dy);
      else game.move(dx, dy);
    },
    onAutoPause() {
      gamepad.suspend();
      pause();
    },
    onPauseKey() {
      if (screen === 'play' || screen === 'queen-event') pause();
      else if (screen === 'pause') play(false);
      else if (screen === 'extra') showTitle(extraButton);
      else if (screen === 'help') showTitle(byId('help'));
      else if (screen === 'options') showTitle(byId('options'));
    },
    onBomb: useBomb,
    onAction: useAction,
  });

  let bonusSelected = false;
  let violetPreview = false;
  const skyRoot = byId('sky-dash');
  let skyScreen;
  const picker = createCharacterSelect(byId('character-select'), titleHoney, audio,
    id => bonusSelected && debugRun ? openSkyDash(id) : play(true, id),
    () => debugRun ? showDebugMenu(!seamless, highlightedStage) : showTitle(),
    (ctx, demo, time) => render.flightDemo(ctx, demo, time), () => render.sisterAvailable);
  function closeSkyDash() {
    skyScreen?.dispose();
    skyScreen = null;
    skyRoot.hidden = true;
    gamepad.suspend();
  }
  function openScoreEntry() {
    if (debugRun || !runRecord) return;
    screen = 'entry';
    overlay.hidden = true;
    gamepad.suspend();
    entry.open(previousName);
  }
  shareRun.addEventListener('click', () => {
    if (screen === 'defeat-ready' && performance.now() >= resultInputsAfter) openScoreEntry();
  });
  function finishSkyDash(result) {
    if (screen !== 'bonus' || (debugRun && !seamless)) return;
    sectionScores.set('BONUS 1ST', result.score);
    // Sky Dash returns a delta. Violet returns the cumulative score.
    advanceFromBonus(3, {
      characterId: game.characterId, powerLevel: game.powerLevel,
      score: game.score + result.score, hp: result.hp, bombs: result.bombs,
    });
  }
  function leaveSkyDash() {
    closeSkyDash();
    if (!debugRun || seamless) return showTitle();
    showDebugMenu(true, stageButtons.find(button => button.dataset.stage === (violetPreview ? 'violet' : 'bonus')));
  }

  async function loadSkyDash() {
    if (location.protocol !== 'file:') return import('./sky-dash-scene.mjs?v=20261223-2');
    if (!window.HBGSkyFile) {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = './js/sky-dash-file.js?v=20261223-2';
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
    }
    return window.HBGSkyFile;
  }

  function continueAfterViolet(carry) {
    if (screen !== 'bonus' || !skyScreen?.violet) return;
    if (debugRun && !seamless) {
      leaveSkyDash();
      stageStatus.textContent = '2nd  /  ' + padded(carry.score) + '   HP ' + carry.hp + '   BOMB ' + carry.bombs;
      return;
    }
    sectionScores.set('BONUS 2ND', carry.score - game.score);
    advanceFromBonus(5, carry);
  }

  function makeStage(stage) {
    if (stage === 5) return new HiveGame();
    return new Game({ stage, measureQueenDrop: benchmarkGems || gemTestMode !== 0, bridgeEnabled: render.hasStreamBridge() });
  }

  let stageProgress;
  async function stageAssets(...assets) {
    const progress = stageProgress = { done: 0, total: assets.length };
    try {
      return (await Promise.all(assets.map(async asset => {
        const ready = await asset;
        progress.done++;
        return ready;
      }))).every(Boolean);
    } finally {
      if (stageProgress === progress) stageProgress = null;
    }
  }

  async function loadStage(stage) {
    try {
      if (stage === 2) {
        return await stageAssets(render.loadStageTwo(), aceEntrance.load(), aceDefeat.load());
      }
      if (stage === 3) return await stageAssets(render.loadSilkwood(), weaverEntrance.load(), weaverDefeat.load());
      if (stage === 4) return await stageAssets(render.loadGreenhouse(), blumeEntrance.load(), blumeDefeat.load());
      if (stage === 5) return await render.loadHive(hive2D);
      return stage === 1;
    } catch (error) {
      console.warn('Stage load failed', stage, error);
      return false;
    }
  }

  function launchStage(stage, source) {
    const { characterId, score, hp, bombs, powerLevel } = source;
    const carry = { characterId, score, hp, bombs, powerLevel };
    checkpoint = seamless ? carry : null;
    game = makeStage(stage);
    debugFps.hidden = !debugRun || !fpsVisible;
    gamepad.suspend();
    play(true, characterId, powerLevel, debugRun && !seamless ? null : carry);
  }

  function advanceFromBonus(stage, carry) {
    closeSkyDash();
    pendingStage = { stage, carry };
    resumePendingStage();
  }
  async function resumePendingStage() {
    const pending = pendingStage;
    showPanel('bonus-loading', 'STAGE ' + pending.stage, '', '');
    const ready = await loadStage(pending.stage);
    if (pending !== pendingStage) return;
    if (!ready) {
      showPanel('stage-clear', 'LOAD ERROR', 'ステージ' + pending.stage + 'を読み込めませんでした。', 'RETRY');
      return;
    }
    pendingStage = null;
    launchStage(pending.stage, pending.carry);
  }

  async function prepareViolet(characterId) {
    if (typeof createVioletGreenhouse !== 'function') {
      await new Promise((resolve,reject) => {
        const script = document.createElement('script');
        script.src = './js/violet-greenhouse.js?v=1.3-1';
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
    }
    const maxHp = HoneyBeeGame.PILOTS[characterId].maxHp;
    const sky = location.protocol === 'file:' ? await loadSkyDash() : await import('./sky-dash.mjs?v=20261217-4');
    const source = debugRun && !seamless ? {characterId, score:0, hp:maxHp-2, bombs:2, powerLevel:1} : game;
    skyScreen = await mountViolet(skyRoot, {source,maxHp,audio,sky,drawHoneyGem:render.drawHoneyGem,
      onTally: !debugRun || seamless ? score => {
        HbgStageBest.render(byId('violet-best'), settleBest('bonus-2', score), false);
      } : null,
      preview:debugRun && !seamless, autoContinue:seamless || !debugRun, onExit:leaveSkyDash, onContinue:continueAfterViolet});
    return true;
  }

  async function prepareBonus(characterId) {
    const preview = debugRun && !seamless;
    if (preview ? violetPreview : game.stage === 4) return prepareViolet(characterId);
    const { mountSkyDash } = await loadSkyDash();
    skyScreen = mountSkyDash(skyRoot, { characterId, audio, drawHoneyGem: render.drawHoneyGem, onExit: leaveSkyDash,
      onFinish: preview ? null : finishSkyDash,
      onTally: (root, score) => {
        const board = document.createElement('span');
        board.className = 'stage-best';
        root.append(board);
        HbgStageBest.render(board, settleBest('bonus-1', score), false);
      },
      source: preview ? {hp:HoneyBeeGame.PILOTS[characterId].maxHp-2,bombs:2} : game,
      playerHp: HoneyBeeGame.PILOTS[characterId].maxHp });
    return preview || skyScreen.prepare();
  }

  function revealBonus() {
    audio.stopJingle();
    overlay.hidden = hud.hidden = canvas.hidden = backdrop.hidden = controls.hidden = true;
    screen = 'bonus';
    if (skyScreen.violet) debugFps.hidden = true;
    skyRoot.hidden = false;
    nextCue.hidden = true;
    primary.hidden = false;
    skyScreen.launch();
    gamepad.suspend();
  }

  async function openSkyDash(characterId) {
    if (primary.disabled) return;
    const owner = game;
    primary.disabled = true;
    try {
      if (debugRun && violetPreview) {
        showPanel('bonus-loading','VIOLET GREENHOUSE','','');
      }
      if (!await prepareBonus(characterId)) throw Error('Bonus unavailable');
      if (owner !== game) return closeSkyDash();
      revealBonus();
    } catch (error) {
      console.warn('Bonus stage load failed', error);
      if (owner !== game) return closeSkyDash();
      if (!debugRun || seamless) {
        closeSkyDash();
        showPanel('stage-clear', 'LOAD ERROR', 'ボーナスステージの読み込みに失敗しました。\nファイルを確認して再試行してください。', 'RETRY');
        return;
      }
      leaveSkyDash();
      stageStatus.textContent = 'BONUS STAGE LOAD ERROR';
    } finally {
      primary.disabled = false;
    }
  }

  // Preview owns its clock and media. Seeking never affects the current run or FIRST ONLY.
  function createThronePreview() {
    let preview, bgm, wing;
    function pause() {
      bgm?.pause();
      wing?.pause();
    }
    function sync(track, t, volume, paused) {
      if (paused || t < 0 || t >= track.duration || !volume) {
        track.pause();
        return;
      }
      track.volume = volume;
      if (Math.abs(track.currentTime - t) > .2) track.currentTime = t;
      if (track.paused) track.play().catch(() => {});
    }
    return {
      speech: HiveGame.queenSpeech, warningEnd: 0, end: HiveGame.audienceEnd + HoneyBeeGame.BOSS_EVENT_PROTECTION_SECONDS,
      async load() {
        preview = new HiveGame();
        preview.up = true;
        preview.travel = 7110;
        preview.enter('throne');
        bgm ??= new Audio('./assets/bgm/hornet_queen.mp3');
        wing ??= new Audio('./assets/stage05/wing.wav');
        return render.loadHive(hive2D);
      },
      draw(t, paused) {
        canvas.hidden = false;
        const fight = t - HiveGame.audienceEnd;
        if (fight >= 0) {
          if (!preview.boss) preview.engage(3);
          preview.boss.age = preview.age = fight;
          preview.bossProtection = Math.max(0, HoneyBeeGame.BOSS_EVENT_PROTECTION_SECONDS - fight);
        } else {
          if (preview.boss) {
            preview.boss = null;
            preview.enemies.length = 0;
            preview.slot = 0;
            preview.enter('throne');
          }
          preview.age = t;
        }
        preview.environmentTime = t;
        render.drawThronePreview(preview);
        const {bgm: music, se} = audio.settings;
        sync(bgm, t, music.enabled ? music.level/10 * preview.throneVolume : 0, paused);
        sync(wing, t - HiveGame.wingAt, se.enabled ? .55*Math.sqrt(se.level/10) : 0, paused);
      },
      pause,
      close() { pause(); canvas.hidden = true; }
    };
  }

  const bossEventButton = byId('boss-event');
  const viewer = createBossViewer({
    playSound: audio.play, syncDialogue, stopVoice: audio.stopVoice,
    scenes: [queenEntrance, queenDefeat, aceEntrance, aceDefeat, weaverEntrance, weaverDefeat,
      blumeEntrance, blumeDefeat, createThronePreview()],
    async prepare(stage, active) {
      if (stage === 3) {
        if (!await render.loadSilkwood() || !active()) return false;
        render.renderSilkwoodSnapshot(aceBackdrop, { environmentTime: 60, enemies: [] });
      } else if (stage === 2) {
        if (!await render.loadStageTwo() || !active()) return false;
        render.renderStreamSnapshot(aceBackdrop, { scroll: 0, environmentTime: 0 });
      } else if (stage === 1) backdrop.hidden = false;
      return true;
    },
    clear() {
      hud.hidden = controls.hidden = canvas.hidden = backdrop.hidden = aceBackdrop.hidden = true;
    },
    exit() {
      screen = 'stage-select';
      stageSelect.hidden = false;
      debugFps.hidden = !fpsVisible;
      bossEventButton.focus();
      gamepad.suspend();
    },
  });
  bossEventButton.onclick = () => {
    if (!debugRun || stageRequest || screen !== 'stage-select') return;
    screen = 'boss-viewer';
    stageSelect.hidden = debugFps.hidden = true;
    viewer.open();
    gamepad.suspend();
  };

  function showDebugMenu(selecting, focus) {
    seamless = bonusSelected = violetPreview = false;
    screen = 'stage-select';
    title.hidden = overlay.hidden = true;
    stageStatus.textContent = '';
    stageSelect.hidden = false;
    debugFps.hidden = !fpsVisible;
    byId('stage-select-title').textContent = selecting ? 'SELECT STAGE' : 'DEBUG MODE';
    debugActions.hidden = selecting;
    stageChoices.hidden = !selecting;
    stageBack.textContent = selecting ? 'BACK' : 'TITLE';
    if (selecting) {
      for (const button of [fpsCheck, gemShadowTest, bossEventButton, stageBack]) {
        stageSelect.insertBefore(button, stageStatus);
      }
      focus ??= stageButtons.find(button => button.dataset.stage === params.get('stage')) || stageButtons[0];
    } else {
      debugActions.append(bossEventButton, fpsCheck, gemShadowTest, stageBack);
      focus ??= seamlessButton;
    }
    focus.focus({preventScroll: true});
    gamepad.suspend();
  }

  function backFromDebug() {
    if (stageRequest) return;
    if (debugActions.hidden) showDebugMenu(false, chooseStage);
    else showTitle();
  }
  chooseStage.onclick = () => {
    audio.play(['menu-confirm']);
    showDebugMenu(true);
  };
  seamlessButton.onclick = () => {
    audio.play(['menu-confirm']);
    seamless = true;
    checkpoint = null;
    bonusSelected = violetPreview = false;
    game = makeStage(1);
    stageSelect.hidden = true;
    start.click();
  };

  function moveStage(step) {
    if (stageRequest) return;
    const choices = [...stageSelect.querySelectorAll('button:enabled')].filter(b => !b.closest('[hidden]'));
    const focused = document.activeElement;
    const from = choices.indexOf(choices.includes(focused) ? focused : highlightedStage);
    const next = choices[Math.max(0, Math.min(choices.length - 1, from + step))];
    if (next === focused) return;
    audio.play(['menu-cursor']);
    next.focus();
  }
  for (const button of stageSelect.querySelectorAll('button')) {
    button.addEventListener('focus', () => {
      highlightedStage?.removeAttribute('aria-current');
      highlightedStage = button;
      button.setAttribute('aria-current', 'true');
      button.append(stageCursor);
    });
  }
  for (const button of stageButtons) {
    button.addEventListener('click', async () => {
      if (screen !== 'stage-select' || stageRequest) return;
      button.focus();
      audio.play(['menu-confirm']);
      violetPreview = button.dataset.stage === 'violet';
      bonusSelected = violetPreview || button.dataset.stage === 'bonus';
      if (bonusSelected) {
        stageSelect.hidden = true;
        start.click();
        return;
      }
      const stage = Number(button.dataset.stage);
      const request = stageRequest = Symbol();
      stageStatus.textContent = '';
      const ready = await loadStage(stage);
      if (stageRequest !== request) return;
      stageRequest = null;
      stageStatus.textContent = ready ? '' : 'ステージ' + stage + 'を読み込めませんでした。';
      if (!ready) return;
      game = makeStage(stage);
      stageSelect.hidden = true;
      start.click();
    });
  }
  stageBack.addEventListener('click', backFromDebug);
  stageSelect.addEventListener('keydown', event => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      moveStage(event.key === 'ArrowUp' ? -1 : 1);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      backFromDebug();
    } else if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
    }
  });
  start.addEventListener('click', () => {
    screen = 'select';
    hiveTrigger.hidden = true;
    title.hidden = overlay.hidden = true;
    picker.open();
  });
  const extraButton = byId('extra');
  const extraScreen = byId('extra-screen');
  const mvButton = byId('bumble-mv');
  const playerDialog = byId('mv-player');
  const video = byId('mv-video');
  const mvError = byId('mv-error');

  extraButton.addEventListener('click', () => {
    audio.play(['menu-confirm']);
    screen = 'extra';
    title.hidden = true;
    extraScreen.hidden = false;
    mvButton.focus();
  });
  byId('extra-back').addEventListener('click', () => showTitle(extraButton));
  function navigateMenu(event) {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      selectMenuButton(event.key === 'ArrowUp' ? -1 : 1);
    }
  }
  extraScreen.addEventListener('keydown', navigateMenu);
  window.addEventListener('keydown', event => {
    if (screen === 'title' && !loadingGame && !attract.active) navigateMenu(event);
  });

  function playMovie() {
    video.play().catch(error => {
      // Browsers may require a direct tap after a gamepad selection.
      if (playerDialog.open && error.name !== 'AbortError' && error.name !== 'NotAllowedError') mvError.hidden = false;
    });
  }
  mvButton.addEventListener('click', () => {
    screen = 'movie';
    audio.pauseMusic();
    mvError.hidden = true;
    playerDialog.showModal();
    video.src = './assets/extra/bumble_mv.mp4';
    video.focus();
    playMovie();
  });
  video.addEventListener('error', () => {
    if (playerDialog.open) mvError.hidden = false;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playerDialog.open) video.pause();
  });
  function closeMovie() {
    if (document.fullscreenElement === video) document.exitFullscreen().catch(() => {});
    playerDialog.close();
  }
  byId('mv-close').addEventListener('click', closeMovie);
  video.addEventListener('ended', closeMovie);
  playerDialog.addEventListener('close', () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
    screen = 'extra';
    mvButton.focus();
    gamepad.suspend();
  });

  for (const menu of [title, overlay, extraScreen]) {
    menu.addEventListener('pointerover', event => {
      const button = event.target.closest('button:enabled');
      if (event.pointerType === 'mouse' && button && !button.contains(event.relatedTarget)) {
        audio.play(['menu-cursor']);
      }
    });
  }
  window.addEventListener('keyup', event => {
    if (event.key === 'Tab' && screen !== 'play' && document.activeElement.matches('button')) audio.play(['menu-cursor']);
  });
  for (const button of [byId('help'), byId('options')]) {
    button.addEventListener('click', () => audio.play(['menu-confirm']));
  }
  byId('help').addEventListener('click', () => showPanel(
    'help', 'HOW TO PLAY',
    'PC　方向キー / WASD で移動\nShift で低速、X でボム、C でACTION、P / Esc でポーズ\n\nゲームパッド（スマホもUSB・Bluetooth対応）\n接続後、画面をタップしてパッドのボタンを押す\n左スティック / 十字キーで移動\nLB / L1 で低速、B / ○ でボム、X / □ でACTION\nMenu / OPTIONS でポーズ、A / × で決定\n\nスマートフォン　指を動かした分だけ自機が移動します。\n指を止めると自機も停止します。\nSLOW で速度切替、BOMB でボム\n\nショットは自動で発射します。\nDIVE UNDER! が出たら、QTEバーがなくなる前にACTIONで橋や鉄骨の下を潜ろう！',
    'BACK',
  ));
  for (const row of byId('game-options').querySelectorAll('.option-row')) {
    const channel = row.dataset.channel;
    function refresh() {
      const { enabled, level } = audio.settings[channel];
      row.querySelector('.toggle').textContent = channel.toUpperCase() + (enabled ? ' ON' : ' OFF');
      row.querySelector('.toggle').setAttribute('aria-pressed', String(enabled));
      row.querySelector('output').textContent = level;
    }
    row.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      audio.adjust(channel, Number(button.dataset.delta || 0));
      refresh();
      audio.play(['menu-confirm']);
    });
    refresh();
  }
  const eventOption = byId('event-scene-option');
  const eventMode = eventOption.querySelector('span');
  eventMode.textContent = eventScenes.mode;
  eventOption.addEventListener('click', () => {
    eventScenes.cycle();
    eventMode.textContent = eventScenes.mode;
    audio.play(['menu-confirm']);
  });
  const hiveBackground = byId('hive-background');
  const backgroundKey = 'hbg-stage5-background';
  let hive2D = false;
  try { hive2D = localStorage.getItem(backgroundKey) === '2D'; } catch { /* Session only. */ }
  function refreshBackground() {
    hiveBackground.querySelector('span').textContent = hive2D ? '2D' : '3D';
  }
  refreshBackground();
  hiveBackground.addEventListener('click', () => {
    hive2D = !hive2D;
    refreshBackground();
    try { localStorage.setItem(backgroundKey, hive2D ? '2D' : '3D'); } catch { /* Session only. */ }
    audio.play(['menu-confirm']);
  });
  const touchLayout = byId('touch-layout');
  const TOUCH_SIDE_KEY = 'hbg-touch-side';
  function setTouchSide(side) {
    controls.dataset.touchSide = side;
    touchLayout.textContent = 'スマホ操作ボタン：' + (side === 'left' ? '左側' : '右側');
  }
  try {
    setTouchSide(localStorage.getItem(TOUCH_SIDE_KEY) === 'left' ? 'left' : 'right');
  } catch { setTouchSide('right'); }
  touchLayout.addEventListener('click', () => {
    const side = controls.dataset.touchSide === 'left' ? 'right' : 'left';
    setTouchSide(side);
    try { localStorage.setItem(TOUCH_SIDE_KEY, side); } catch { /* Session only. */ }
    audio.play(['menu-confirm']);
  });
  byId('options').addEventListener('click', () => {
    showPanel('options', 'OPTION', '', 'BACK');
    byId('game-options').querySelector('button').focus();
  });
  async function enterNextStage(stage) {
    const source = game;
    const button = screen === 'clear' ? nextStage : primary;
    if (button.disabled) return;
    button.disabled = true;
    const loaded = await loadStage(stage);
    button.disabled = false;
    if (source !== game || !['clear','stage-clear'].includes(screen)) return;
    if (!loaded) {
      byId('overlay-text').textContent = 'STAGE ' + stage + ' LOAD ERROR';
      button.focus();
      return;
    }
    launchStage(stage, source);
  }
  resultSelect.addEventListener('click', () => {
    if (!debugRun || seamless || screen !== 'clear' || performance.now() < resultInputsAfter) return;
    audio.stopJingle();
    audio.pauseMusic();
    input.reset();
    hud.hidden = controls.hidden = canvas.hidden = backdrop.hidden = true;
    showDebugMenu(true, stageButtons.find(button => button.dataset.stage === String(game.stage)));
  });
  nextStage.addEventListener('click', () => {
    if (debugRun && !seamless && screen === 'clear' && game.stage === 1) enterNextStage(2);
  });
  backTitle.addEventListener('click', () => {
    if (performance.now() >= resultInputsAfter) showTitle();
  });
  primary.addEventListener('click', () => {
    if (performance.now() < resultInputsAfter) return;
    if (screen === 'help') showTitle(byId('help'));
    else if (screen === 'options' || screen === 'stage-error') showTitle(byId('options'));
    else if (screen === 'stage-clear') {
      if (pendingStage) resumePendingStage();
      else if (game.stage === 1 || game.stage === 3) enterNextStage(game.stage + 1);
      else openSkyDash(game.characterId);
    }
    else if (screen === 'clear' && !debugRun && allClear()) showEnding();
    else if ((seamless || !debugRun) && screen === 'clear') {
      const id = game.characterId;
      checkpoint = null;
      game = makeStage(1);
      play(true, id);
    } else if (seamless && checkpoint && screen === 'defeat-ready') {
      launchStage(game.stage, checkpoint);
    } else play(screen !== 'pause');
  });

  function selectMenuButton(step = 0) {
    const menu = screen === 'title' ? title : screen === 'extra' ? extraScreen : overlay;
    const buttons = [...menu.querySelectorAll('button:not(:disabled)')].filter(button => button.getClientRects().length);
    if (buttons.length === 0) return;
    const current = Math.max(0, buttons.indexOf(document.activeElement));
    const button = buttons[(current + step + buttons.length) % buttons.length];
    if (step && button !== document.activeElement) audio.play(['menu-cursor']);
    button.classList.add('gamepad-focus');
    button.focus();
    return button;
  }

  overlay.addEventListener('pointermove', event => {
    if (screen !== 'defeat-ready' || event.pointerType !== 'mouse' || !(event.movementX || event.movementY)) return;
    event.target.closest('button')?.focus({preventScroll:true});
  });

  let previousHorizontal = 0;
  function handleGamepad(pad, delta) {
    if (screen === 'movie') {
      if (pad.secondary) closeMovie();
      else if (pad.confirm || pad.pause) {
        if (video.paused) playMovie();
        else video.pause();
      }
      return;
    }
    if (screen === 'extra' && pad.secondary) {
      showTitle(extraButton);
      return;
    }
    const horizontal = Math.abs(pad.dx) > .6 ? Math.sign(pad.dx) : 0;
    const stepX = horizontal !== previousHorizontal ? horizontal : 0;
    previousHorizontal = horizontal;
    if (screen === 'boss-viewer') {
      viewer.frame(document.hidden ? 0 : Math.min(delta, .1), pad, stepX);
      return;
    }
    if (screen === 'stage-select') {
      if (pad.secondary) backFromDebug();
      else if (pad.confirm) (stageSelect.contains(document.activeElement) ? document.activeElement : highlightedStage)?.click();
      else if (pad.menuStep) moveStage(pad.menuStep);
      return;
    }
    if (screen === 'select') {
      picker.pad(stepX, pad);
      return;
    }
    if (screen === 'defeat') {
      if (pad.confirm) advanceDefeat(DEFEAT_TIMING.ready);
      return;
    }
    if (screen === 'entry') {
      if (pad.confirm) entry.confirm();
      else if (pad.secondary) entry.del();
      else if (stepX || pad.menuStep) entry.move(stepX, stepX ? 0 : pad.menuStep);
      return;
    }
    if (screen === 'title' && (pad.dx || pad.dy || pad.slow || pad.pause || pad.secondary || pad.confirm)) {
      if (attract.active) { leaveRanking(); gamepad.suspend(); return; }
      attract.reset();
    }
    if (screen === 'play' || screen === 'queen-event') {
      if (pad.pause) {
        pause();
        selectMenuButton();
      } else if (pad.secondary) {
        useBomb();
      }
      if (pad.action) useAction();
      return;
    }
    if (screen === 'pause' && pad.pause) play(false);
    else if (pad.secondary && screen === 'help') showTitle(byId('help'));
    else if (pad.secondary && screen === 'options') showTitle(byId('options'));
    else if (pad.confirm) {
      selectMenuButton()?.click();
      if (!hiveDialog.open && screen !== 'play' && screen !== 'entry' && screen !== 'stage-select') selectMenuButton();
    } else if (pad.menuStep) selectMenuButton(pad.menuStep);
  }

  function leaveRanking() {
    attract.exit();
    title.inert = false;
    start.focus({preventScroll:true});
  }
  let swallowClick = false, swallowedKey = '';
  for (const type of ['keydown','keyup','pointerdown','click','pointermove','wheel']) {
    window.addEventListener(type, e => {
      if (screen !== 'title') return;
      if (attract.active && e.target === byId('ranking-sound')) return;
      if (type === 'pointerdown' || type === 'keydown') swallowClick = false;
      if (type === 'keyup' && e.key === swallowedKey) {
        swallowedKey = ''; e.preventDefault(); e.stopImmediatePropagation(); return;
      }
      if ((type === 'click' && swallowClick) || (type === 'keydown' && e.repeat && e.key === swallowedKey)) {
        e.preventDefault(); e.stopImmediatePropagation(); return;
      }
      if (attract.active) {
        if (type === 'pointermove' || type === 'keyup' || type === 'wheel') return;
        leaveRanking();
        swallowClick = type === 'pointerdown';
        if (type === 'keydown') swallowedKey = e.key;
        e.preventDefault(); e.stopImmediatePropagation();
      } else attract.reset();
    }, true);
  }
  document.addEventListener('visibilitychange', () => { last = performance.now(); flightMeter.interrupt(); });

  const loadingIcon = byId('title-loading');
  const loadingPaint = loadingIcon.querySelector('canvas').getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const loadStartedAt = performance.now();
  const assetCount = 22 + Number(useSkyFlight); // Count the two flight sheets as one group.
  let loadedAssets = 0;
  let loadingFrame;
  let bumble;
  const loadingBumble = { x: 54, y: 54, size: 65, time: 0 };
  let loadingGame = true;
  if (typeof HoneyBeeBumble !== 'undefined') {
    HoneyBeeBumble.load().then(sprite => {
      bumble = sprite;
      stageCursor.classList.toggle('is-animated', sprite.animated);
    }).catch(() => {});
  }
  function countAsset() {
    loadedAssets += 1;
    loadingIcon.setAttribute('aria-valuenow', String(Math.round(100 * loadedAssets / assetCount)));
  }
  const stageGauge = loadingIcon.cloneNode(true);
  stageGauge.id = 'stage-loading';
  stageGauge.hidden = true;
  stageGauge.setAttribute('aria-label', 'ステージの読み込み');
  byId('game').append(stageGauge);
  const stagePaint = stageGauge.querySelector('canvas').getContext('2d');

  function drawStageLoading(now) {
    const visible = screen === 'bonus-loading'
      || (screen === 'intermission' && nextCue.hidden && !transition?.ready)
      || (screen === 'stage-select' && !!stageRequest)
      || (screen === 'boss-viewer' && viewer.loading)
      || (screen === 'bonus' && !!skyScreen?.loading);
    if (stageGauge.hidden === visible) stageGauge.hidden = !visible;
    if (!visible || document.hidden) return;
    const ratio = stageProgress?.done ? stageProgress.done / stageProgress.total : null;
    if (ratio == null) stageGauge.removeAttribute('aria-valuenow');
    else stageGauge.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
    paintGauge(stagePaint, now, ratio);
  }

  function drawLoading(now) {
    if (!loadingPaint || !splash.hidden || title.hidden || document.hidden) return;
    paintGauge(loadingPaint, now, loadedAssets / assetCount);
  }
  function paintGauge(ctx, now, ratio) {
    ctx.clearRect(0, 0, 108, 108);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#734456';
    ctx.beginPath();
    ctx.arc(54, 54, 47, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = '#ffca52';
    ctx.beginPath();
    const angle = ratio == null && !reducedMotion.matches ? now / 180 : -Math.PI / 2;
    ctx.arc(54, 54, 47, angle, angle + 2 * Math.PI * (ratio ?? .3));
    ctx.stroke();
    loadingBumble.time = reducedMotion.matches ? 0 : (now - loadStartedAt) / 1000;
    bumble?.draw(ctx, loadingBumble);
  }
  function frame(now) {
    if (loadingGame) {
      drawLoading(now);
      loadingFrame = requestAnimationFrame(frame);
      return;
    }
    const delta = Math.max(0, (now - last) / 1000);
    last = now;
    drawStageLoading(now);
    const inConsole = hiveDialog.open;
    if (inConsole) hive.pad(gamepad.poll(document.hasFocus()));
    hive.frame(now);
    if (inConsole) {
      if (!hiveDialog.open) gamepad.suspend();
      requestAnimationFrame(frame);
      return;
    }
    if (screen === 'stage-select' && cursorPaint && !document.hidden) {
      cursorPaint.clearRect(0, 0, 64, 64);
      cursorBumble.time = reducedMotion.matches ? 0 : now / 1000;
      if (bumble?.animated) bumble.draw(cursorPaint, cursorBumble);
    }
    if (debugRun && !document.hidden) {
      const inBattle = screen === 'play' || screen === 'pause' || screen === 'queen-event';
      const art = introSteps ? 'PIXEL / INTRO' : pilotArt();
      flightMeter.sample(now, delta, inBattle ? game : null, art,
        inBattle ? render.flightCacheBytes(game, skyPilot) : 0,
        screen === 'play' ? playerSample.drawMs : null, screen === 'play' && !introSteps,
        screen === 'play' ? playerSample.bridge : null, gemTestMode !== 0);
    }
    const wasPlaying = screen === 'play';
    const pad = gamepad.poll(document.hasFocus(), screen === 'bonus' && skyScreen?.violet);
    if (gamepadStatus.hidden === gamepad.connected) gamepadStatus.hidden = !gamepad.connected;
    if (screen === 'intermission') {
      advanceIntermission(Math.min(delta, .25));
      requestAnimationFrame(frame);
      return;
    }
    if (screen === 'bonus') {
      skyScreen?.frame(document.hidden ? 0 : delta, pad, gamepad.connected);
      requestAnimationFrame(frame);
      return;
    }
    handleGamepad(pad, delta);
    if (screen === 'play' && pad.horizontalPress) game.escapeInput(pad.horizontalPress);
    attract.tick(Math.min(delta,.25),screen === 'title',title);
    if (screen === 'title') title.inert = attract.active;
    if (screen === 'play') {
      // Catch up after short stalls without simulating a long backlog.
      if (wasPlaying) accumulator += Math.min(delta, .1);
      const movement = input.read();
      if (!movement.dx && !movement.dy) {
        movement.dx = pad.dx;
        movement.dy = pad.dy;
      }
      movement.slow ||= pad.slow;
      while (accumulator >= STEP && !game.outcome) {
        if (introSteps > 0) {
          introSteps--;
          game.moveWithInput(STEP, movement);
        } else {
          const speaking = game.audienceTime != null;
          game.update(STEP, movement);
          if (speaking && game.audienceComplete) eventScenes.complete(5, 'hornet-queen', 'before');
          const defeated = (game.defeatedQueen && game.escapeTime === null) || (game.defeatedAce && game.aceRetreatTime === null);
          const warning = game.sounds.has('boss-warning') && game.boss?.kind === HORNET_QUEEN;
          if (game.stage !== 5 && !game.outcome && (defeated || warning)) {
            startBossEvent(defeated);
            break;
          }
        }
        accumulator -= STEP;
      }

      if (game.stage === 5 && game.phase === 'awakening' && game.sounds.has('boss-defeat')) audio.playFinalBattle();
      else if (game.sounds.has('boss-warning') && game.boss?.kind !== HORNET_QUEEN) audio.playBossTrack();
      else if (game.stage !== 5 && game.sounds.has('boss-defeat') && !game.victory) audio.playRoadTrack(game.stage);
      audio.play(game.sounds, 0, game.web?.soundX);
      game.sounds.clear();
      if (game.audienceTime != null && !document.hidden) {
        const {name, delay} = HiveGame.queenSpeech;
        audio.syncVoice(name, game.audienceTime - delay);
      }
      if ((game.clarisTime != null || game.aceExit || game.weaverExit || game.blumeExit) && !document.hidden) {
        if (game.outcome) audio.stopVoice();
        else if (game.blumeExit) audio.syncVoice('blume_voice_03', game.escapeTime);
        else if (game.weaverExit) audio.syncVoice('weaver_voice_03', game.escapeTime);
        else if (game.aceExit) audio.syncVoice('ace_voice_03', game.aceRetreatTime);
        else audio.syncVoice('claris_cry', game.clarisTime);
      }
      if (game.outcome) finish();
      else {
        paint(movement.slow);
        if (queenEventTime !== null) queenEvent.draw(queenEventTime);
      }
    } else if (screen === 'queen-event' && !document.hidden) {
      const previousTime = queenEventTime;
      queenEventTime += Math.min(delta, .1);
      if (queenEventReplay) syncDialogue(queenEvent, queenEventTime);
      if (queenEventReplay && queenEvent.cues) {
        for (const [offset, sound] of queenEvent.cues) {
          const at = queenEvent.warningEnd + offset;
          if (previousTime < at && queenEventTime >= at) audio.play([sound]);
        }
      }
      if (queenEvent === blumeEntrance || queenEvent === queenEntrance || queenEvent === aceEntrance || queenEvent === weaverEntrance) audio.advanceQueenIntro(queenEventTime);
      const end = queenEventReplay ? queenEvent.end : queenEvent.warningEnd;
      if (queenEventTime >= end) {
        finishBossEvent({ skipped: !queenEventReplay });
        paint(false);
      } else queenEvent.draw(queenEventTime);
    } else if (screen === 'defeat' && !document.hidden) {
      const position = defeatSound ? audio.resultPlayhead : null;
      stalledDefeatSeconds = position === lastDefeatPlayhead ? stalledDefeatSeconds + delta : 0;
      lastDefeatPlayhead = position;
      // Follow the playing jingle through the drop; let muted or stalled audio finish visually.
      const next = position !== null && stalledDefeatSeconds < 1 && defeatTime < DEFEAT_TIMING.impact
        ? Math.max(defeatTime, DEFEAT_TIMING.sound + position)
        : defeatTime + delta;
      advanceDefeat(next);
    } else if (screen === 'select') {
      render.title(now / 1000);
      picker.tick(document.hidden ? 0 : delta);
    } else if (screen === 'title' && !attract.active) {
      render.title(now / 1000);
    }
    requestAnimationFrame(frame);
  }

  loadingFrame = requestAnimationFrame(frame);
  try {
    render = await createRenderer({ field: canvas, backdrop, titleHoney, bossPortrait: byId('boss-portrait'),
      honeyPortrait: byId('honey-portrait'), onAsset: countAsset,
      bridgeEnabled: params.get('bridge') !== 'off', bridgeGuide: params.has('bridgeGuide') });
    const [defeat, barsReady, cellsReady, pickupReady] = await Promise.all([
      createGameOverScene(defeatCanvas, countAsset),
      healthBars.finally(countAsset),
      honeycombArt.finally(countAsset),
      render.loadPowerHoney().finally(countAsset),
      useSkyFlight && render.loadSkyPilots().finally(countAsset),
      byId('select-background').decode().finally(countAsset),
    ]);
    defeatScene = defeat;
    hud.classList.toggle('has-debug-hp-bars', barsReady);
    hud.classList.toggle('has-debug-honeycombs', barsReady && cellsReady);
    powerArtReady = pickupReady;
    render.title(0);
    await splashDone;
    last = performance.now();
    start.disabled = hiveTrigger.disabled = false;
    start.textContent = 'GAME START';
  } finally {
    loadingGame = false;
    loadingIcon.hidden = true;
    cancelAnimationFrame(loadingFrame);
  }
  requestAnimationFrame(frame);
}

function createFlightMeter(element) {
  const times = new Float64Array(240);
  const runTimes = [];
  const gemWindowTimes = [];
  let next = 0, count = 0, shownAt = 0;
  let recording = false, drawTotal = 0, drawCount = 0, peakBullets = 0, peakGems = 0;
  function interrupt() {
    recording = false;
    next = count = shownAt = 0;
    element.textContent = 'DEBUG / FPS --';
  }
  function reset() {
    interrupt();
    runTimes.length = 0;
    gemWindowTimes.length = 0;
    drawTotal = drawCount = peakBullets = peakGems = 0;
  }
  function frameStats(sorted) {
    const totalMs = sorted.reduce((sum, ms) => sum + ms, 0);
    return { totalMs, mean: totalMs / sorted.length, maximum: sorted[sorted.length - 1],
      p95: sorted[Math.ceil(sorted.length * .95) - 1] };
  }
  function sample(now, delta, game, art, bytes, drawMs, active, bridge, gemBenchmark) {
    if (active && recording && delta > 0) {
      runTimes.push(delta * 1000);
      if (gemBenchmark && game.gemHold > 0 && game.gems.length === 100) gemWindowTimes.push(delta * 1000);
      if (drawMs !== null) { drawTotal += drawMs; drawCount++; }
      peakBullets = Math.max(peakBullets, game.bullets.length);
      peakGems = Math.max(peakGems, game.gems.length);
    }
    recording = active;
    if (delta <= 0) return;
    times[next] = delta * 1000;
    next = (next + 1) % times.length;
    count = Math.min(times.length, count + 1);
    if (now - shownAt < 250) return;
    shownAt = now;
    const { mean, maximum, p95 } = frameStats(times.slice(0, count).sort());
    const fps = 'FPS ' + (1 / delta).toFixed(1) + ' / AVG ' + (1000 / mean).toFixed(1) + ' / MIN ' + (1000 / maximum).toFixed(1);
    // Keep the playfield visible below the boss bar in the greenhouse.
    if ((game?.stage === 4 || game?.blumeRematch) && game.boss) {
      element.textContent = fps;
      return;
    }
    element.textContent = game ? [
      'DEBUG / ' + game.pilot.name + ' / ' + art,
      fps,
      'FRAME AVG ' + mean.toFixed(1) + ' / MAX ' + maximum.toFixed(1) + ' / P95 ' + p95.toFixed(1) + ' ms',
      'PLAYER ' + (drawMs === null ? '--' : drawMs.toFixed(2) + ' ms') + ' / CACHE ' + (bytes / 1024).toFixed(1) + ' KiB',
      'BULLETS ' + game.bullets.length + ' / GEMS ' + game.gems.length,
      ...(bridge ? ['BRIDGE Y ' + bridge.y + ' / x' + bridge.scale.toFixed(3) + ' / ' + bridge.ms.toFixed(2) + ' ms'] : [])
    ].join('\n') : 'DEBUG / ' + fps;
  }
  function finish(game, art, bytes, gemTestMode) {
    if (!runTimes.length) return 'DEBUG REPORT：計測データなし';
    const { totalMs, mean, maximum, p95 } = frameStats(runTimes.sort((a, b) => a - b));
    const averageFps = 1000 / mean, minimumFps = 1000 / maximum;
    const averageDrawMs = drawCount ? drawTotal / drawCount : null;
    console.info('HBG debug clear', { character: game.pilot.name, art, frames: runTimes.length,
      seconds: totalMs / 1000, averageFps, minimumFps, averageFrameMs: mean, maxFrameMs: maximum,
      p95FrameMs: p95, averageDrawMs, peakBullets, peakGems, cacheBytes: bytes });
    return [
      'DEBUG REPORT / ' + art,
      (totalMs / 1000).toFixed(1) + ' s / ' + runTimes.length + ' FRAMES',
      'FPS AVG ' + averageFps.toFixed(1) + ' / MIN ' + minimumFps.toFixed(1),
      'FRAME AVG ' + mean.toFixed(1) + ' / MAX ' + maximum.toFixed(1) + ' / P95 ' + p95.toFixed(1) + ' ms',
      'PLAYER AVG ' + (averageDrawMs === null ? '--' : averageDrawMs.toFixed(3)) + ' ms / CACHE ' + (bytes / 1024).toFixed(1) + ' KiB',
      'PEAK BULLETS ' + peakBullets + ' / GEMS ' + peakGems,
      ...gemWindowReport(gemTestMode),
    ].join('\n');
  }
  function gemWindowReport(mode) {
    if (!mode) return [];
    const heading = '100 GEMS / SHADOW ' + (mode === 2 ? 'ON' : 'OFF');
    if (!gemWindowTimes.length) return [heading + ' / NO DATA'];
    const stats = frameStats(gemWindowTimes.sort((a, b) => a - b));
    console.info('HBG 100-gem benchmark', { shadow: mode === 2, frames: gemWindowTimes.length, ...stats });
    return [heading + ' / ' + gemWindowTimes.length + 'F',
      'P95 ' + stats.p95.toFixed(1) + ' / MAX ' + stats.maximum.toFixed(1) + ' ms'];
  }
  return { reset, interrupt, sample, finish };
}

mountHoneyBeeGirl().catch(showHoneyBeeLoadError);
