// Share the battle scenes, but keep the preview clock and completion state separate.
function createBossViewer({ scenes, prepare, clear, exit, snap, playSound, syncDialogue, stopVoice }) {
  const root = document.getElementById('boss-viewer');
  const library = root.querySelector('#boss-library');
  const player = root.querySelector('#event-player');
  const status = library.querySelector('[role=status]');
  const choices = [...library.querySelectorAll('[data-scene]')];
  const pause = player.querySelector('#event-pause');
  const replay = player.querySelector('#event-replay');
  const seek = player.querySelector('#event-seek');
  let selected = 0, scene, request, time, duration, paused;

  function menu() {
    request = null;
    stopVoice();
    scene?.close();
    scene = null;
    clear();
    status.textContent = '';
    player.hidden = true;
    root.hidden = library.hidden = false;
    choices[selected].focus();
  }
  function back() {
    if (scene || request) return menu();
    root.hidden = true;
    exit();
  }
  function setPaused(value) {
    paused = value;
    if (value) { stopVoice(); scene?.pause?.(); }
    pause.textContent = paused ? 'PLAY' : 'PAUSE';
  }
  function draw(position) {
    time = Math.min(position, duration);
    if (time === duration) setPaused(true);
    seek.value = time;
    // The battle-only warning precedes the dialogue and requires a live field.
    if (!paused) syncDialogue(scene, scene.warningEnd + time);
    scene.draw(scene.warningEnd + time, paused);
  }
  function restart() {
    setPaused(false);
    draw(0);
  }
  function toggle() {
    if (time === duration) restart();
    else setPaused(!paused);
  }
  choices.forEach((button, index) => button.addEventListener('click', async () => {
    if (request) return;
    const token = request = Symbol();
    selected = index;
    status.textContent = '';
    const target = scenes[index];
    const ready = await target.load();
    if (request !== token) return;
    const staged = ready && await prepare(1 + Math.floor(index / 2), () => request === token);
    if (request !== token) return;
    request = null;
    if (!staged) {
      status.textContent = 'イベントを読み込めませんでした';
      return;
    }
    scene = target;
    duration = scene.end - scene.warningEnd;
    seek.max = duration;
    library.hidden = true;
    player.hidden = false;
    restart();
    pause.focus();
  }));
  root.querySelector('#library-back').onclick = back;
  player.querySelector('#event-back').onclick = back;
  replay.onclick = restart;
  pause.onclick = toggle;
  seek.oninput = () => {
    setPaused(true);
    draw(seek.valueAsNumber);
  };

  function move(x, y) {
    const buttons = [...(scene ? player : library).querySelectorAll('button')];
    const i = buttons.indexOf(document.activeElement);
    let next = i + (x || y);
    if (!scene && y) {
      next = i + y * 2;
      if (i === choices.length && y < 0) next = i - 1;
    }
    if (!scene && x && (i >= choices.length - 1 || (i % 2 === 0 ? x < 0 : x > 0))) return;
    buttons[Math.min(buttons.length - 1, Math.max(0, next))].focus();
  }
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') back();
    else if (e.target === seek) return;
    else if (e.key === 'ArrowLeft') move(-1, 0);
    else if (e.key === 'ArrowRight') move(1, 0);
    else if (e.key === 'ArrowUp') move(0, -1);
    else if (e.key === 'ArrowDown') move(0, 1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  return {
    open: menu,
    get loading() { return !!request; },
    frame(dt, pad, stepX) {
      if (pad.secondary) return back();
      if (pad.confirm && root.contains(document.activeElement)) document.activeElement.click();
      else if (stepX || pad.menuStep) move(stepX, pad.menuStep);
      if (scene && document.hidden) scene.pause?.();
      if (scene && !paused && dt) {
        for (const [at, name] of scene.cues || []) {
          if (time < at && time + dt >= at) playSound([name]);
        }
        if (scene.snapAt != null && time < scene.snapAt && time + dt >= scene.snapAt) snap();
        draw(time + dt);
      }
    },
  };
}
