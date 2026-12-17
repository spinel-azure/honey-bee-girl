function createQueenEvent(canvas, backdrop, hud, controls, field, defeated = false, ace = false) {
  const ctx = canvas.getContext('2d');
  const warningEnd = defeated ? 0 : 2.19;
  const portraitAt = warningEnd + .42;
  const bandAt = portraitAt + 1.03;
  const nameAt = bandAt + .38;
  const lines = ace ? (defeated ? ['くぅ～！キミ、なかなかやるね！', '次はボクが勝つからね！']
    : ['やあ！女王サマに言われてね。', '悪いケド、ここから先は行かせないよ！'])
    : defeated ? ['うぅ～っ！ 覚えてらっしゃい！', 'この借りは必ず返しますわッ！']
      : ['おーっほっほっほ！', '偉大なるお母様の名にかけて、', '叩き潰して差し上げますわ！'];
  const text = lines.join('');
  const laughBeats = ace || defeated ? [] : [.15, .20, .10, .16, .11, .16, .11, .23, .38];
  let next = nameAt + .2;
  const letters = Array.from(text, (char, i) => {
    const time = next;
    next += laughBeats[i] ?? (char === '！' ? .24 : char === '、' ? .16 : .072);
    return time;
  });
  const end = letters[letters.length - 1] + 3;
  let fallback, loading, brush, motion;
  function load() {
    if (loading) return loading;
    const image = new Image();
    image.src = './assets/images/avif/' + (ace ? 'ace_blink_0' + (defeated ? 2 : 1)
      : defeated ? 'vespa_defeated' : 'vespa_intro') + '.avif';
    loading = image.decode().then(async () => {
      fallback = image;
      if (ace) return true;
      const frame = document.createElement('canvas');
      frame.width = 540;
      frame.height = 960;
      brush = frame.getContext('2d');
      brush.imageSmoothingEnabled = false;
      drawCell(0, 0, 0, 540, 960);
      if (location.protocol !== 'file:') {
        try {
          const { createVespaMotion } = await import('./queen-event-portrait.mjs?v=20261216-3');
          motion = createVespaMotion(brush, defeated);
        } catch (error) { console.warn('Vespa body motion unavailable', error); }
      }
      return true;
    }).catch(error => {
      console.warn('Boss portrait unavailable', error);
      loading = null;
      return false;
    });
    return loading;
  }
  if (!ace) load();

  function drawCell(index, x, y, w, h) {
    const sx = fallback.naturalWidth / 1620, sy = fallback.naturalHeight / 960;
    brush.drawImage(fallback, (540 * index + x) * sx, y * sy, w * sx, h * sy, x, y, w, h);
  }
  function drawVespa(time, count) {
    if (!brush) return;
    const t = time - portraitAt;
    const still = reduceMotion.matches;
    const closed = !still && [.85, 2.1, 2.38, 4.45].some(start => {
      const dt = t % 6.1 - start;
      return dt >= 0 && dt < .12;
    });
    const i = count - 1;
    const laugh = i >= 0 && i < laughBeats.length;
    let mouth = defeated ? 0 : 1;
    if (!still && laugh) {
      mouth = [0, 2, 1, 0, 1, 0, 1, 0, 1][i];
    } else if (!still && i >= 0 && time - letters[i] < .14 && !/[っッ！、 ]/.test(text[i])) {
      mouth = defeated ? Number(i % 3 !== 2) : [2, 0, 1][i % 3];
    }
    if (!still) motion?.(t, laugh && mouth === 0 ? Math.sin(Math.PI * (time - letters[i]) / laughBeats[i]) : 0);
    if (defeated) {
      drawCell(closed ? 2 : 0, 216, 204, 166, 79);
      drawCell(mouth, 283, 286, 55, 65);
    } else {
      drawCell(closed ? 1 : 0, 203, 172, 173, 66);
      drawCell(mouth, 286, 238, 67, 77);
    }
    ctx.drawImage(brush.canvas, 0, 0);
  }
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  function drawAce(time) {
    if (!fallback?.naturalWidth) return;
    const cycle = time % 6.1;
    let pose = 0;
    if (!reduceMotion.matches) {
      for (const start of [.85, 2.1, 2.34, 4.45]) {
        const blink = cycle - start;
        if (blink >= 0 && blink < .19) pose = blink >= .045 && blink < .11 ? 2 : 1;
      }
    }
    const x = pose * 941;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(fallback, x, 0, 941, 1672, 0, 0, 540, 960);
    if (reduceMotion.matches) return;
    const scaleX = 540 / 941, scaleY = 960 / 1672;
    // Reproject two strips inside the chest, with the outer edges held in place.
    const left = defeated ? 450 : 495, width = 156, top = 640, middle = 745, bottom = 858;
    const shift = Math.round(2.2 * Math.sin(time * Math.PI * 2 / 1.8));
    ctx.drawImage(fallback, x + left, top, width, middle - top, left * scaleX, top * scaleY, width * scaleX, (middle - top) * scaleY + shift);
    ctx.drawImage(fallback, x + left, middle, width, bottom - middle, left * scaleX, middle * scaleY + shift, width * scaleX, (bottom - middle) * scaleY - shift);
  }
  function ease(value) {
    const t = Math.min(1, Math.max(0, value));
    return t*t*(3-2*t);
  }
  function draw(time) {
    canvas.hidden = false;
    const dialogue = time >= warningEnd;
    hud.hidden = controls.hidden = field.hidden = dialogue;
    if (ace) backdrop.hidden = !dialogue;
    ctx.clearRect(0,0,540,960);
    if (!dialogue) {
      ctx.save();
      ctx.globalAlpha = .68+.32*Math.cos(time*2*Math.PI*1.8);
      ctx.font = '58px "THS VRAM", monospace';
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#401426';
      ctx.fillStyle = '#ffdc81';
      ctx.strokeText('WARNING!',270,421);
      ctx.fillText('WARNING!',270,421);
      ctx.globalAlpha = 1;
      ctx.font = '26px "THS VRAM", monospace';
      ctx.strokeText('HONEY CHANCE!',270,338);
      ctx.fillText('HONEY CHANCE!',270,338);
      if (ace) {
        ctx.font = '28px DotGothic16';
        ctx.fillStyle = '#fff4d0';
        ctx.strokeText('ボクと競争だ！',270,482);
        ctx.fillText('ボクと競争だ！',270,482);
      }
      ctx.restore();
      return;
    }
    if (time < portraitAt) return;
    backdrop.style.filter = 'blur(' + (5*ease((time-portraitAt)/.84)) + 'px)';
    ctx.save();
    ctx.globalAlpha = ease((time-portraitAt-.10)/.85);
    let count = 0;
    while (count < letters.length && letters[count] <= time) count++;
    if (ace) drawAce(time - portraitAt);
    else drawVespa(time, count);
    ctx.restore();
    if (time < bandAt) return;
    const top = 960-230*ease((time-bandAt)/.38);
    ctx.fillStyle = 'rgba(0,0,0,.75)';
    ctx.fillRect(0,top,540,230);
    if (time < nameAt) return;
    ctx.fillStyle = '#fff';
    ctx.font = '28px DotGothic16';
    ctx.fillText(ace ? 'ドラゴンフライエース' : 'ヴェスパ・クラリス',24,top+59);
    ctx.font = '27px DotGothic16';
    for (let row = 0; row < lines.length && count > 0; row++) {
      ctx.fillText(lines[row].slice(0, count), 24, top + (lines.length === 3 ? 100 + row * 38 : 119 + row * 47), 492);
      count -= lines[row].length;
    }
  }
  return {
    end, warningEnd, draw, load,
    close() {
      canvas.hidden = true;
      if (ace) backdrop.hidden = true;
      backdrop.style.filter = '';
      hud.hidden = controls.hidden = field.hidden = false;
    },
  };
}
