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
  const optionBee = { x: 48, y: 48, size: 76, time: 0 };
  let code = '', result = '', resultAt = 0, art;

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

  const buttons = [...board.querySelectorAll('button')];
  function pad(input) {
    if (!dialog.open || result) return;
    let index = Math.max(0, buttons.indexOf(document.activeElement));
    if (input.secondary) {
      if (code.length) activate(9);
      else dialog.close();
      return;
    }
    if (input.pause) return activate(11);
    if (input.confirm) {
      activate(index);
      if (index === 9 || index === 11 || code.length < 4) return;
      index = 11;
    } else if (input.horizontalPress) {
      index = index - index % 3 + (index % 3 + input.horizontalPress + 3) % 3;
    } else if (input.menuStep) index = (index + 3 * input.menuStep + 12) % 12;
    else return;
    buttons[index].focus({preventScroll:true});
  }
  board.addEventListener('focusin', event => {
    for (const key of buttons) key.classList.toggle('gamepad-focus', key === event.target);
  });

  function reset() {
    code = result = '';
    pressed.fill(-Infinity);
    status.textContent = '0 / 4';
    board.style.transform = '';
  }

  trigger.addEventListener('click', () => {
    reset();
    dialog.showModal();
    buttons[0].focus({preventScroll:true});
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
    board.classList.add('has-hive-art');
  }).catch(() => { /* Keep the text keypad available if the image cannot be decoded. */ });

  function frame(now) {
    if (!dialog.open) {
      const sprite = bumble();
      if (trigger.hidden || !sprite) return;
      mascot.clearRect(0, 0, 96, 96);
      optionBee.time = reduceMotion.matches ? 0 : now / 1000;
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
      ctx.font = '16px "THS VRAM", monospace';
      ctx.fillStyle = '#ffdb75';
      ctx.fillText('ENTER 4-DIGIT CODE', 270, 173, 224);
      for (let i = 0; i < 4; i++) {
        const x = 170 + i * 54;
        ctx.strokeStyle = '#dc9b34';
        ctx.strokeRect(x + .5, 184.5, 38, 28);
        if (i < code.length) {
          ctx.fillStyle = '#ffdb75';
          ctx.fillRect(x + 13, 192, 13, 13);
        }
      }
    }
  }

  return { frame, pad };
}
