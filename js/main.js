async function mountHoneyBeeGirl() {
  const { Game, START_LIFE, HORNET_QUEEN } = HoneyBeeGame;
  const { createRenderer } = HoneyBeeRenderer;
  const gamepad = createHoneyBeeGamepad();
  const audio = createHoneyBeeAudio();
  const STEP = 1 / 60;
  const TURN_STEPS = 54;
  const GO_STEPS = 30;
  const INTRO_STEPS = TURN_STEPS + GO_STEPS;
  const BEST_KEY = 'honey-best';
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
  const start = byId('start');
  const gamepadStatus = byId('gamepad-status');
  const primary = byId('primary-action');
  const resultArt = byId('result-art');
  const backTitle = byId('back-title');
  const scoreValue = byId('score');
  const killCombo = byId('kill-combo');
  const hitCombo = byId('hit-combo');
  const speedValue = byId('speed');
  const bombCount = byId('bomb-count');
  const life = byId('life');
  const lifeCount = byId('life-count');
  const bossHp = byId('boss-hp');
  const game = new Game();

  let screen = 'title';
  let best = 0;
  let render;
  let accumulator = 0;
  let last = 0;
  let shownBoss = null;
  let introSteps = 0;

  try {
    const stored = Number(localStorage.getItem(BEST_KEY));
    if (Number.isSafeInteger(stored) && stored >= 0) best = stored;
  } catch {
    // Storage can be blocked in private or embedded browsers.
  }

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

  function paint(slow) {
    const ready = introSteps > GO_STEPS;
    render.battle(game, {
      slow,
      animationTime: game.elapsed + (INTRO_STEPS - introSteps) * STEP,
      introText: ready ? 'READY' : introSteps > 0 ? 'GO!' : '',
      turnFrame: ready ? Math.floor((INTRO_STEPS - introSteps) / (TURN_STEPS / 6)) : -1,
      turnRemaining: ready ? (introSteps - GO_STEPS) / TURN_STEPS : 0,
    });
    setText(scoreValue, padded(game.score));
    showCombo(killCombo, game.killChain, 'KILL');
    showCombo(hitCombo, game.hitChain, 'HIT');
    setText(bombCount, game.bombs);
    setText(speedValue, slow ? 'MOVE:SLOW' : 'MOVE:FAST');
    setText(lifeCount, 'HP ' + game.hp + ' / ' + START_LIFE);
    setHealth(life, game.hp / START_LIFE);
    const activeBoss = game.boss && game.boss.hp > 0 ? game.boss : null;
    if ((activeBoss?.kind ?? null) !== shownBoss) {
      shownBoss = activeBoss?.kind ?? null;
      bossHud.setAttribute('aria-hidden', String(!activeBoss));
      if (activeBoss) bossName.textContent = shownBoss === HORNET_QUEEN ? 'BOSS:HORNET QUEEN' : 'BOSS:FLOWER GUARD';
      else setHealth(bossHp, 0);
    }
    if (activeBoss) {
      render.portrait(game.boss.kind, game.boss.age);
      setHealth(bossHp, Math.max(0, game.boss.hp / game.boss.maxHp));
    }
  }

  function showPanel(kind, heading, message, action) {
    overlay.dataset.screen = kind;
    resultArt.hidden = true;
    screen = kind;
    overlay.hidden = false;
    controls.hidden = true;
    title.inert = true;
    byId('overlay-heading').textContent = heading;
    byId('overlay-text').textContent = message;
    primary.textContent = action;
    backTitle.hidden = kind === 'help' || kind === 'options';
    byId('sound-options').hidden = kind !== 'options';
    byId('overlay-text').hidden = kind === 'options';
    primary.focus();
  }

  function showTitle(focus = start) {
    audio.play(['menu-cancel']);
    audio.stopJingle();
    screen = 'title';
    input.reset();
    overlay.hidden = hud.hidden = controls.hidden = canvas.hidden = backdrop.hidden = true;
    title.hidden = title.inert = false;
    focus.focus();
  }

  function play(retry) {
    if (!render) return;
    audio.play(['menu-confirm']);
    input.reset();
    if (retry) {
      game.reset();
      introSteps = INTRO_STEPS;
    }
    screen = 'play';
    audio.startMusic(retry);
    accumulator = 0;
    last = performance.now();
    title.hidden = overlay.hidden = true;
    canvas.hidden = backdrop.hidden = hud.hidden = controls.hidden = false;
    paint(false);
    if (retry) bossHud.getAnimations().forEach(animation => animation.finish());
  }

  function pause() {
    if (screen !== 'play') return;
    audio.pauseMusic();
    input.reset();
    paint(false);
    showPanel('pause', 'PAUSE', 'P / Esc または RESUME で再開', 'RESUME');
  }

  function finish() {
    audio.pauseMusic();
    best = Math.max(best, game.score);
    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Keep the record for the current page even if it cannot be written.
    }
    input.reset();
    paint(false);
    const clear = game.outcome === 'clear';
    audio.playResult(clear);
    screen = overlay.dataset.screen = 'art';
    controls.hidden = true;
    overlay.hidden = resultArt.hidden = false;
    byId('overlay-heading').textContent = clear ? 'STAGE CLEAR!' : 'GAME OVER';
    const illustration = resultArt.querySelector('img');
    illustration.alt = clear ? 'ステージクリア！ ハニービー姉妹からのありがとう' : 'ゲームオーバー';
    illustration.src = './assets/images/avif/' + (clear ? 'demo_ending.avif' : 'gameover.avif');
    resultArt.focus();
  }

  resultArt.addEventListener('click', () => {
    const clear = game.outcome === 'clear';
    const bonus = clear ? 'HP × ' + game.hp + '   +' + game.clearBonus.life.toLocaleString('en-US')
      + '\nBOMB × ' + game.bombs + '   +' + game.clearBonus.bomb.toLocaleString('en-US') + '\n\n' : '';
    const message = bonus + 'SCORE  ' + padded(game.score) + '\nBEST   ' + padded(best);
    showPanel(game.outcome, clear ? 'STAGE CLEAR!' : 'GAME OVER', message, 'RETRY');
  });

  function useBomb() {
    if (screen === 'play' && introSteps === 0) game.bomb();
  }

  const input = bindHoneyBeeInput({
    canvas,
    field: byId('game'),
    slowButton: byId('slow'),
    bombButton: byId('bomb'),
    pauseButton: byId('pause'),
    canPlay: () => screen === 'play',
    onMove: (dx, dy, touch) => {
      if (game.victory || game.outcome) return;
      if (touch && introSteps === 0) game.dragMove(dx, dy);
      else game.move(dx, dy);
    },
    onAutoPause() {
      gamepad.suspend();
      pause();
    },
    onPauseKey() {
      if (screen === 'play') pause();
      else if (screen === 'pause') play(false);
      else if (screen === 'help') showTitle(byId('help'));
      else if (screen === 'options') showTitle(byId('options'));
    },
    onBomb: useBomb,
  });

  start.addEventListener('click', () => play(true));
  for (const menu of [title, overlay]) {
    menu.addEventListener('pointerover', event => {
      const button = event.target.closest('button:enabled');
      if (event.pointerType === 'mouse' && button && !button.contains(event.relatedTarget)) audio.play(['menu-cursor']);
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
    'PC　方向キー / WASD で移動\nShift で低速、X でボム、P / Esc でポーズ\n\nゲームパッド（スマホもUSB・Bluetooth対応）\n接続後、画面をタップしてパッドのボタンを押す\n左スティック / 十字キーで移動\nLB / L1 で低速、B / ○ でボム\nMenu / OPTIONS でポーズ、A / × で決定\n\nスマートフォン　指を動かした分だけ自機が移動します。\n指を止めると自機も停止します。\nSLOW で速度切替、BOMB でボム\n\nショットは自動で発射します。',
    'BACK',
  ));
  for (const row of byId('sound-options').querySelectorAll('.option-row')) {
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
  byId('options').addEventListener('click', () => {
    showPanel('options', 'OPTION', '', 'BACK');
    byId('sound-options').querySelector('button').focus();
  });
  backTitle.addEventListener('click', () => showTitle());
  primary.addEventListener('click', () => {
    if (screen === 'help') showTitle(byId('help'));
    else if (screen === 'options') showTitle(byId('options'));
    else play(screen !== 'pause');
  });

  function selectMenuButton(step = 0) {
    const menu = screen === 'title' ? title : overlay;
    const buttons = [...menu.querySelectorAll('button:not(:disabled)')].filter(button => button.getClientRects().length);
    if (buttons.length === 0) return;
    const current = Math.max(0, buttons.indexOf(document.activeElement));
    const button = buttons[(current + step + buttons.length) % buttons.length];
    if (step && button !== document.activeElement) audio.play(['menu-cursor']);
    button.classList.add('gamepad-focus');
    button.focus();
    return button;
  }

  function handleGamepad(pad) {
    if (screen === 'play') {
      if (pad.pause) {
        pause();
        selectMenuButton();
      } else if (pad.secondary) {
        useBomb();
      }
      return;
    }
    if (screen === 'pause' && pad.pause) play(false);
    else if (pad.secondary && screen === 'help') showTitle(byId('help'));
    else if (pad.secondary && screen === 'options') showTitle(byId('options'));
    else if (pad.confirm) {
      selectMenuButton()?.click();
      if (screen !== 'play') selectMenuButton();
    } else if (pad.menuStep) selectMenuButton(pad.menuStep);
  }

  function frame(now) {
    const delta = Math.max(0, (now - last) / 1000);
    last = now;
    const wasPlaying = screen === 'play';
    const pad = gamepad.poll(document.hasFocus());
    if (gamepadStatus.hidden === gamepad.connected) gamepadStatus.hidden = !gamepad.connected;
    handleGamepad(pad);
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
          game.update(STEP, movement);
        }
        accumulator -= STEP;
      }
      if (game.sounds.has('boss-warning') && game.boss?.kind === HORNET_QUEEN) audio.startQueenMusic();
      audio.advanceQueenIntro(delta);
      audio.play(game.sounds);
      game.sounds.clear();
      if (game.outcome) finish();
      else paint(movement.slow);
    } else if (screen === 'title') {
      render.title(now / 1000);
    }
    requestAnimationFrame(frame);
  }

  render = await createRenderer({ field: canvas, backdrop, titleHoney, bossPortrait: byId('boss-portrait'), honeyPortrait: byId('honey-portrait') });
  render.title(0);
  start.disabled = false;
  start.textContent = 'GAME START';
  requestAnimationFrame(frame);
}

mountHoneyBeeGirl().catch(showHoneyBeeLoadError);
