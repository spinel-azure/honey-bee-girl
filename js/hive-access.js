function createHiveAccess({ dialog, trigger, bumble, tone, onAccess }) {
  const canvas = dialog.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const mascot = trigger.querySelector('canvas').getContext('2d');
  const board = dialog.querySelector('.hive-board');
  const status = dialog.querySelector('[role="status"]');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const keys = '123456789←0✓';
  const regions = Array.from(keys, (_, i) => [168 + i % 3 * 68, 246 + Math.floor(i / 3) * 52, 68, 52]);
  const durations = { denied: 800, granted: 1200 };
  const pressed = new Float64Array(12).fill(-Infinity);
  const displayBee = { x: 270, y: 54, size: 93, time: 0 };
  const optionBee = { x: 48, y: 48, size: 76, time: 0 };
  let code = '', result = '', resultAt = 0, antennaAt = -Infinity, art;

  function activate(index) {
    if (!dialog.open || result) return;
    const now = performance.now();
    const key = keys[index];
    pressed[index] = now;
    if (key === '←') {
      code = code.slice(0, -1);
      tone('delete');
    } else if (key === '✓') {
      tone('confirm');
      if (code.length !== 4) return;
      result = code === '8282' ? 'granted' : 'denied';
      resultAt = now;
      tone(result);
    } else {
      if (code.length < 4) code += key;
      antennaAt = now;
      tone('digit');
    }
    status.textContent = result ? 'ACCESS ' + result.toUpperCase() : code.length + ' / 4';
  }

  regions.forEach(([x, y, w, h], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = keys[index];
    if (index === 9) button.setAttribute('aria-label', '最後の数字を削除');
    if (index === 11) button.setAttribute('aria-label', '決定');
    Object.assign(button.style, { left: x / 5.4 + '%', top: y / 5.4 + '%',
      width: w / 5.4 + '%', height: h / 5.4 + '%' });
    button.addEventListener('click', () => activate(index));
    board.append(button);
  });

  function reset() {
    code = result = '';
    antennaAt = -Infinity;
    pressed.fill(-Infinity);
    status.textContent = '0 / 4';
    board.style.transform = '';
  }

  trigger.addEventListener('click', () => {
    reset();
    dialog.showModal();
  });
  dialog.addEventListener('cancel', e => {
    e.preventDefault();
    if (!result) dialog.close();
  });
  dialog.querySelector('.hive-back').addEventListener('click', () => {
    if (!result) dialog.close();
  });
  dialog.addEventListener('close', () => { reset(); if (!trigger.hidden) trigger.focus(); });
  dialog.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const index = e.key === 'Enter' ? 11 : e.key === 'Backspace' || e.key === 'Delete'
      ? 9 : /^[0-9]$/.test(e.key) ? keys.indexOf(e.key) : -1;
    if (index < 0 && !(e.repeat && e.key === ' ')) return;
    e.preventDefault();
    if (!e.repeat && index >= 0) activate(index);
  });

  const image = new Image();
  image.src = './assets/images/avif/hbg_access_console.avif';
  image.decode().then(() => {
    art = document.createElement('canvas');
    art.width = art.height = 540;
    const paint = art.getContext('2d');
    paint.imageSmoothingEnabled = false;
    paint.drawImage(image, 0, 0, 540, 540);
    // Replace the illustrated mascot above the header with the shared animated sprite.
    paint.fillStyle = '#fff';
    paint.fillRect(206, 0, 128, 98);
    paint.fillStyle = '#532408';
    paint.fillRect(206, 88, 128, 14);
    paint.fillStyle = '#ffbc25';
    paint.fillRect(206, 91, 128, 8);
    board.classList.add('has-hive-art');
  }).catch(() => { /* Keep the text keypad available if the image cannot be decoded. */ });

  function frame(now) {
    const sprite = bumble();
    const time = reduceMotion.matches ? 0 : now / 1000;
    if (!dialog.open) {
      if (trigger.hidden || !sprite) return;
      mascot.clearRect(0, 0, 96, 96);
      optionBee.time = time;
      sprite.draw(mascot, optionBee);
      return;
    }

    const age = now - resultAt;
    if (result && age >= durations[result]) {
      const granted = result === 'granted';
      if (granted) {
        dialog.close();
        onAccess();
        return;
      }
      reset();
    }
    const shake = result === 'denied' && age < 300 && !reduceMotion.matches
      ? Math.round(4 * (1 - age / 300) * Math.sin(age * .105)) : 0;
    board.style.transform = shake ? 'translateX(' + shake / 5.4 + '%)' : '';
    ctx.clearRect(0, 0, 540, 540);
    ctx.imageSmoothingEnabled = false;
    if (art) ctx.drawImage(art, 0, 0);
    regions.forEach(([x, y, w, h], i) => {
      if (now - pressed[i] >= 100) return;
      if (!art) return;
      ctx.fillStyle = '#4b210a';
      ctx.fillRect(x, y, w, h);
      ctx.filter = 'brightness(85%)';
      ctx.drawImage(art, x, y, w, h - 3, x, y + 3, w, h - 3);
      ctx.filter = 'none';
    });
    ctx.fillStyle = '#321208';
    ctx.fillRect(153, 163, 234, 54);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '24px "THS VRAM", monospace';
    if (result) {
      ctx.fillStyle = result === 'granted' ? '#66ff88' : '#ff4455';
      ctx.fillText('ACCESS ' + result.toUpperCase(), 270, 191, 229);
    } else {
      for (let i = 0; i < 4; i++) {
        const x = 170 + i * 54;
        ctx.strokeStyle = '#dc9b34';
        ctx.strokeRect(x + .5, 171.5, 38, 38);
        if (i < code.length) {
          ctx.fillStyle = '#ffdb75';
          ctx.fillRect(x + 13, 185, 13, 13);
        }
      }
    }
    const reaction = (now - antennaAt) / 200;
    const excited = result === 'granted';
    displayBee.time = reduceMotion.matches ? 0 : excited ? age / 1000 : time;
    displayBee.flapHz = excited ? 12 : 7;
    displayBee.antennaHz = excited ? 4 : 2;
    displayBee.hoverAmplitude = excited ? .05 : .02;
    displayBee.antennaKick = reaction < 1 && !reduceMotion.matches ? .23 * Math.sin(Math.PI * reaction) : 0;
    sprite?.draw(ctx, displayBee);
  }

  return { frame };
}
