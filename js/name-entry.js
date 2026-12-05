function createNameEntry(panel, audio, confirmName) {
  const grid = panel.querySelector('#entry-keys');
  const slots = [...panel.querySelectorAll('#entry-slots b')];
  const labels = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.@', 'DEL', 'END'];
  const buttons = [];
  let name = '', cell = 0, locked = true;
  const index = n => n < 38 ? n : n < 40 ? 38 : 39;
  function select(n, sound = false) {
    const old = index(cell);
    cell = n;
    const button = buttons[index(n)];
    buttons[old].classList.remove('chosen');
    button.classList.add('chosen');
    button.focus({ preventScroll: true });
    if (sound && old !== index(n)) audio.play(['menu-cursor']);
  }
  function draw() {
    slots.forEach((slot, i) => {
      slot.textContent = name[i] || '';
      slot.classList.toggle('current', i === name.length);
    });
    buttons[39].setAttribute('aria-disabled', String(!name.length));
  }
  function action(key) {
    if (locked) return;
    if (key === 'END') {
      if (!name.length) return;
      locked = true;
      panel.hidden = true;
      audio.play(['gem-pickup']);
      confirmName(name);
    } else if (key === 'DEL') {
      if (!name.length) return;
      name = name.slice(0, -1);
      audio.play(['menu-cancel']);
      draw();
    } else if (name.length < 3) {
      name += key;
      draw();
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) slots[name.length - 1].animate([{transform:'scale(1.16)'},{transform:'scale(1)'}], 150);
      audio.play(['menu-confirm']);
      if (name.length === 3) select(40);
    }
  }
  labels.forEach((label, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (i >= 38) b.className = 'wide';
    b.onclick = () => { select(i === 39 ? 40 : i); action(label); };
    b.tabIndex = -1;
    grid.append(b);
    buttons.push(b);
  });
  function move(dx, dy) {
    let col = cell % 7;
    const row = (Math.floor(cell / 7) + dy + 6) % 6;
    do { col = (col + dx + 7) % 7; } while (dx && index(row * 7 + col) === index(cell));
    select(row * 7 + col, true);
  }
  let releaseKey = '';
  window.addEventListener('keyup', e => {
    if (releaseKey && e.key === releaseKey) {
      releaseKey = '';
      e.preventDefault(); e.stopImmediatePropagation();
    }
  }, true);
  window.addEventListener('keydown', e => {
    if (e.repeat && e.key === releaseKey) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (locked || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.key.startsWith('Arrow')) {
      const dirs = { ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1] };
      if (dirs[e.key]) move(...dirs[e.key]);
    } else if (!e.repeat) {
      if (e.key === 'Backspace' || e.key === 'Delete') action('DEL');
      else if (e.key === 'Enter' || e.key === ' ') {
        releaseKey = e.key;
        action(labels[index(cell)]);
      }
      else if (/^[a-zA-Z0-9.@]$/.test(e.key)) action(e.key.toUpperCase());
    }
  }, true);
  return {
    open(previous) {
      name = /^[A-Z0-9.@]{1,3}$/.test(previous) ? previous : '';
      locked = false;
      panel.hidden = false;
      draw();
      select(name ? 40 : 0);
    },
    move, confirm() { action(labels[index(cell)]); }, del() { action('DEL'); }
  };
}
