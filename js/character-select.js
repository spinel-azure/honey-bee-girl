function createSisterPortrait(canvas) {
  const ctx = canvas.getContext('2d');
  const sheet = new Image();
  const poses = [];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wings = new Path2D();
  // Limit the quick changes to the wings outside the shoulders and waist.
  wings.moveTo(0,243); wings.lineTo(157,277); wings.lineTo(158,359);
  wings.lineTo(110,442); wings.lineTo(0,454); wings.closePath();
  wings.moveTo(357,287); wings.lineTo(512,234); wings.lineTo(512,455);
  wings.lineTo(389,448); wings.lineTo(331,365); wings.closePath();
  sheet.onload = () => {
    const offsets = [[0,0],[3,-6],[4,-11],[3,-8],[3,-2],[1,2]];
    offsets.forEach(([dx,dy],i) => {
      const cel = document.createElement('canvas');
      cel.width = cel.height = 512;
      const p = cel.getContext('2d');
      p.drawImage(sheet,i%3*512,Math.floor(i/3)*512,512,512,-dx,-dy,512,512);
      poses.push(cel);
    });
  };
  sheet.src = './assets/images/avif/honey_sister_02.avif';
  let lastTick = -1;
  return elapsed => {
    const tick = reduced.matches ? 0 : Math.floor(elapsed*30);
    if (!poses.length || tick === lastTick) return;
    lastTick = tick;
    const time = tick/30, phase = time*2*Math.PI/2.8;
    const wing = poses[Math.floor(time/.055)%6];
    ctx.clearRect(0,0,512,512);
    ctx.save();
    ctx.translate(0,Math.round(3*Math.sin(phase)));
    // Piecewise stretches meet at the same boundary to keep the portrait aligned.
    const head = 90 + 4*Math.sin(phase-.45);
    const chest = 345 + 3*Math.sin(phase-.65) + 1.5*Math.sin(2*phase-1.3);
    ctx.drawImage(poses[0],0,0,512,90,0,0,512,head);
    ctx.drawImage(poses[0],0,90,512,195,0,head,512,285-head);
    ctx.drawImage(poses[0],0,285,512,60,0,285,512,chest-285);
    ctx.drawImage(poses[0],0,345,512,167,0,chest,512,512-chest);
    ctx.clip(wings);
    ctx.clearRect(0,0,512,512);
    ctx.drawImage(wing,0,0);
    ctx.restore();
  };
}
function createCharacterSelect(root, portrait, audio, startGame, backToTitle, drawFlight, sisterAvailable) {
  const limit = 30;
  const drawSister = createSisterPortrait(root.querySelector('.sister-motion'));
  const cards = [...root.querySelectorAll('.girl-card')];
  const demo = new HoneyBeeGame.Game();
  const demoCanvas = root.querySelector('.flight-demo');
  const demoCtx = demoCanvas.getContext('2d');
  demoCtx.imageSmoothingEnabled = false;
  const modeLabel = root.querySelector('.demo-mode');
  let demoTime = 0;
  function advanceDemo(dt) {
    let left = Math.min(dt, .1);
    while (left > 0) {
      const step = Math.min(left, 1/60);
      const slow = Math.floor(demoTime / 2) % 2 === 1;
      demo.advanceAutoFire(step, slow);
      demo.advanceShots(step);
      demoTime += step;
      left -= step;
    }
    const label = Math.floor(demoTime / 2) % 2 ? 'SLOW' : 'FAST';
    if (modeLabel.textContent !== label) modeLabel.textContent = label;
    drawFlight(demoCtx, demo, demoTime);
  }
  const choices = root.querySelector('#select-choices');
  const [yes,no] = choices.querySelectorAll('button');
  const message = root.querySelector('#select-message');
  const clock = root.querySelector('.select-time span');
  const home = portrait.parentNode, afterPortrait = portrait.nextSibling;
  let selected = 0, confirming = false, remaining = 0, lastTap = -Infinity;
  for (const [index, levels] of HoneyBeeGame.PILOTS.map(p => p.stats).entries()) {
    const stats = document.createElement('span');
    stats.className = 'girl-stats';
    const description = levels.map((n,i) => ['POWER','SPEED','RANGE','LIFE'][i]+' '+n).join(', ');
    cards[index].setAttribute('aria-label', cards[index].getAttribute('aria-label')+', '+description);
    stats.setAttribute('aria-hidden','true');
    for (const level of levels) for (let n=0;n<5;n++) {
      const dot = document.createElement('i');
      if (n<level) dot.className = 'on';
      stats.append(dot);
    }
    cards[index].append(stats);
  }
  function refresh() {
    root.dataset.girl = String(selected);
    root.dataset.confirm = String(confirming);
    choices.hidden = !confirming;
    for (const card of cards) card.inert = confirming;
    message.textContent = confirming ? 'READY TO BUZZ?' : selected && !sisterAvailable() ? 'SISTER ART UNAVAILABLE' : 'SELECT ' + HoneyBeeGame.PILOTS[selected].name;
  }
  function select(i) {
    if (i !== selected) {
      selected = i;
      lastTap = -Infinity;
      audio.play(['menu-cursor']);
    }
    refresh();
    cards[i].focus({preventScroll:true});
  }
  function ask() {
    if (confirming || (selected && !sisterAvailable())) return;
    confirming = true;
    demo.reset(selected);
    cards[selected].querySelector('.girl-portrait').append(demoCanvas, modeLabel);
    demo.player.x = demoCtx.canvas.width / 2;
    demo.player.y = demoCtx.canvas.height - 56;
    demoTime = 0;
    advanceDemo(0);
    audio.play(['menu-confirm']);
    refresh();
    yes.focus();
  }
  function finish(next) {
    if (root.hidden) return;
    root.hidden = true;
    home.insertBefore(portrait, afterPortrait);
    audio.stopSelection();
    if (next === startGame) startGame(selected && sisterAvailable() ? 1 : 0);
    else backToTitle();
  }
  function cancel() {
    if (!confirming) return finish(backToTitle);
    audio.play(['menu-cancel']);
    confirming = false;
    lastTap = -Infinity;
    select(selected);
  }
  yes.onclick = () => finish(startGame);
  no.onclick = cancel;
  cards.forEach((card,i) => {
    let pointerType = '';
    card.onfocus = () => {
      if (!confirming && selected !== i) select(i);
    };
    card.onpointerdown = e => { pointerType = e.pointerType; };
    card.onclick = e => {
      if (confirming) return;
      select(i);
      const touch = (e.pointerType || pointerType) === 'touch' && e.detail !== 0;
      pointerType = '';
      if (!touch || performance.now()-lastTap < 650) ask();
      lastTap = performance.now();
    };
  });
  function move(direction) {
    if (confirming) {
      const target = direction < 0 ? yes : no;
      if (target !== document.activeElement) audio.play(['menu-cursor']);
      target.focus();
    } else select(direction < 0 ? 0 : 1);
  }
  function confirm() {
    if (!confirming) ask();
    else if (document.activeElement === no) cancel();
    else finish(startGame);
  }
  window.addEventListener('keydown', e => {
    if (root.hidden || e.ctrlKey || e.altKey || e.metaKey) return;
    const key = e.key.toLowerCase();
    if (!['arrowleft','arrowright','z','enter',' ','x','escape'].includes(key)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (key==='arrowleft' || key==='arrowright') move(key==='arrowleft' ? -1 : 1);
    else if (key==='x' || key==='escape') cancel();
    else confirm();
  });
  document.addEventListener('visibilitychange', () => {
    if (!root.hidden) audio.selectionVisibility(document.hidden);
  });
  return {
    open() {
      cards[1].setAttribute('aria-disabled', String(!sisterAvailable()));
      root.querySelector('.sister-unavailable').hidden = sisterAvailable();
      remaining = limit;
      selected = 0;
      confirming = false;
      lastTap = -Infinity;
      clock.textContent = limit;
      root.hidden = false;
      cards[0].querySelector('.girl-portrait').append(portrait);
      select(0);
      audio.play(['menu-confirm']);
      audio.startSelection();
    },
    tick(dt) {
      remaining = Math.max(0,remaining-dt);
      drawSister(limit - remaining);
      if (confirming) advanceDemo(dt);
      const value = String(Math.ceil(remaining));
      if (clock.textContent !== value) clock.textContent = value;
      if (remaining === 0) finish(startGame);
    },
    pad(horizontal, pad) {
      if (pad.secondary) cancel();
      else if (pad.confirm) confirm();
      else if (horizontal) move(horizontal);
    }
  };
}
