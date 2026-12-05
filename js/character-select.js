function createCharacterSelect(root, portrait, audio, startGame, backToTitle) {
  const limit = 30;
  const cards = [...root.querySelectorAll('.girl-card')];
  const choices = root.querySelector('#select-choices');
  const [yes,no] = choices.querySelectorAll('button');
  const message = root.querySelector('#select-message');
  const clock = root.querySelector('.select-time span');
  const home = portrait.parentNode, afterPortrait = portrait.nextSibling;
  let selected = 0, confirming = false, remaining = 0, lastTap = -Infinity;
  for (const [index, levels] of [[3,3,5,4],[5,5,2,3]].entries()) {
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
    message.textContent = confirming ? 'READY TO BUZZ?' : selected ? 'COMING SOON' : 'SELECT HONEY';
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
    if (selected || confirming) return;
    confirming = true;
    audio.play(['menu-confirm']);
    refresh();
    yes.focus();
  }
  function finish(next) {
    if (root.hidden) return;
    root.hidden = true;
    home.insertBefore(portrait, afterPortrait);
    audio.stopSelection();
    next();
  }
  function cancel() {
    if (!confirming) return finish(backToTitle);
    audio.play(['menu-cancel']);
    confirming = false;
    lastTap = -Infinity;
    select(0);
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
      remaining = limit;
      selected = 0;
      confirming = false;
      lastTap = -Infinity;
      clock.textContent = limit;
      root.hidden = false;
      cards[0].querySelector('.girl-portrait').append(portrait);
      select(0);
      audio.play(['menu-confirm']);
      audio.startSelection(limit);
    },
    tick(dt) {
      remaining = Math.max(0,remaining-dt);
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
