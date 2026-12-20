// All boss portraits share the same 540 x 960 dialogue layout.
function drawBossDialogue(ctx, elapsed, speaker, lines, count) {
  if (elapsed < 0) return;
  const u = Math.min(1, elapsed / .38);
  const top = 960 - 230 * u * u * (3 - 2 * u);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.75)';
  ctx.fillRect(0, top, 540, 230);
  if (u === 1) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff';
    ctx.font = '28px DotGothic16';
    ctx.fillText(speaker, 24, top + 59);
    ctx.font = '27px DotGothic16';
    for (let i = 0; i < lines.length && count > 0; i++) {
      ctx.fillText(lines[i].slice(0, count), 24, top + (lines.length === 3 ? 100 + i*38 : 119 + i*47), 492);
      count -= lines[i].length;
    }
  }
  ctx.restore();
}

function createQueenEvent(canvas, backdrop, hud, controls, field, defeated = false, ace = false, weaver = false) {
  const ctx = canvas.getContext('2d');
  const warningEnd = defeated ? 0 : 2.19;
  const portraitAt = warningEnd + .42;
  const bandAt = portraitAt + 1.03;
  const nameAt = bandAt + .38;
  const silkPages = defeated ? [
    ['なっ……！', 'わ、わたくしの大事な糸が……！'],
    ['ゆ、許せませんわ……！', '次は覚悟しておきなさいなっ！'],
  ] : [
    ['あら……可愛らしい子。', 'でも、ごめんなさいね。', 'ここは通せませんの。'],
    ['この糸で、ぐるぐる巻きにして', '差し上げますわ……！', 'うふふっ……!'],
  ];
  const lines = weaver ? silkPages.flat() : ace ? (defeated ? ['くぅ～！キミ、なかなかやるね！', '次はボクが勝つからね！']
    : ['やあ！女王サマに言われてね。', '悪いケド、ここから先は行かせないよ！'])
    : defeated ? ['うぅ～っ！ 覚えてらっしゃい！', 'この借りは必ず返しますわッ！']
      : ['おーっほっほっほ！', '偉大なるお母様の名にかけて、', '叩き潰して差し上げますわ！'];
  const text = lines.join('');
  const laughBeats = weaver || ace || defeated ? [] : [.15, .20, .10, .16, .11, .16, .11, .23, .38];
  let next = nameAt + .2;
  const pageBreak = silkPages[0].join('').length;
  const letters = Array.from(text, (char, i) => {
    if (weaver && i === pageBreak) next += 1.75;
    const time = next;
    next += laughBeats[i] ?? (char === '！' ? .24 : char === '、' ? .16 : .072);
    return time;
  });
  const finalLetter = letters[letters.length - 1];
  const end = finalLetter + 3;
  const snapAt = portraitAt + 1.12;
  let fallback, loading, brush, motion;
  function load() {
    if (loading) return loading;
    const image = new Image();
    image.src = './assets/images/avif/' + (weaver ? 'weaver_blink_0' + (defeated ? 2 : 1) : ace ? 'ace_blink_0' + (defeated ? 2 : 1)
      : defeated ? 'vespa_defeated' : 'vespa_intro') + '.avif' + (weaver && defeated ? '?v=20261218-2' : '');
    loading = image.decode().then(async () => {
      fallback = image;
      if (weaver) {
        let entrance = null;
        if (defeated) {
          entrance = new Image();
          entrance.src = './assets/images/avif/weaver_blink_01.avif';
          await entrance.decode();
        }
        motion = createWeaverMotion(image, entrance);
      }
      if (ace || weaver) return true;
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
  if (!ace && !weaver) load();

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
  function drawWeaver(time) {
    if (!fallback) return;
    const t = time - portraitAt;
    const pull = time - finalLetter - .35;
    const pose = defeated || pull < 0 ? 0 : pull < .16 ? 1 : 2;
    // The three eye poses also move the hand. Mask the eyes so blinking never pulls the thread.
    let eye = 0;
    // Finish the previous blink well before the tug, then hold the gaze.
    if (!reduceMotion.matches && (defeated || pull < -.65 || pull > .95)) {
      for (const start of [1.35, 3.85, 4.13, 6.6, finalLetter - portraitAt + 1.55]) {
        const d = t - start;
        if (d >= 0 && d < .21) eye = d < .055 || d >= .155 ? 1 : 2;
      }
    }
    if (defeated) motion(ctx, eye, t, time - snapAt, reduceMotion.matches);
    else motion(ctx, pose, eye, t, reduceMotion.matches);
    if (!defeated && pull > .16 && pull < .68) {
      const f = (pull - .16) / .52;
      ctx.save();
      ctx.shadowColor = '#faacff';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#fff';
      ctx.globalAlpha *= Math.sin(f * Math.PI);
      ctx.beginPath();
      ctx.arc(130 + 316*f, 395 - 75*f - 116*f*f, 4, 0, Math.PI*2);
      ctx.fill();
      ctx.restore();
    }
    if (!defeated) return;
    const d = time - snapAt;
    if (d < 0 || d > .4 || reduceMotion.matches) return;
    ctx.save();
    ctx.globalAlpha *= 1 - ease(d/.4);
    ctx.fillStyle = '#fff8ca';
    ctx.shadowBlur = 8;
    ctx.shadowColor = '#ff96fa';
    for (let i=0; i<14; i++) {
      const r = 4 + d * (105 + i%3*90);
      ctx.fillRect(293 + r*Math.cos(i*2.4), 288 + r*Math.sin(i*2.4), 4, 4);
    }
    ctx.restore();
  }
  function ease(value) {
    const t = Math.min(1, Math.max(0, value));
    return t*t*(3-2*t);
  }
  function draw(time) {
    canvas.hidden = false;
    const dialogue = time >= warningEnd;
    hud.hidden = controls.hidden = field.hidden = dialogue;
    if (ace || weaver) backdrop.hidden = !dialogue;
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
    if (weaver) drawWeaver(time);
    else if (ace) drawAce(time - portraitAt);
    else drawVespa(time, count);
    ctx.restore();
    const second = weaver && count > pageBreak;
    const page = weaver ? silkPages[Number(second)] : lines;
    if (second) count -= pageBreak;
    const speaker = weaver ? 'シルク・ウィーバー' : ace ? 'ドラゴンフライエース' : 'ヴェスパ・クラリス';
    drawBossDialogue(ctx, time-bandAt, speaker, page, count);
  }
  return {
    end, warningEnd, draw, load, snapAt: weaver && defeated ? snapAt : null,
    close() {
      canvas.hidden = true;
      if (ace || weaver) backdrop.hidden = true;
      backdrop.style.filter = '';
      hud.hidden = controls.hidden = field.hidden = false;
    },
  };
}
