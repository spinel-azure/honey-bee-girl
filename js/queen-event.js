function createQueenEvent(canvas, backdrop, hud, controls, field, defeated = false, ace = false) {
  const ctx = canvas.getContext('2d');
  const warningEnd = defeated ? 0 : 2.19;
  const portraitAt = warningEnd + .42;
  const bandAt = portraitAt + 1.03;
  const nameAt = bandAt + .38;
  const lines = ace ? (defeated ? ['くぅ～！キミ、なかなかやるね！', '次はボクが勝つからね！']
    : ['やあ！女王サマに言われてね。', '悪いケド、ここから先は行かせないよ！']) : defeated ? ['くっ…！小娘…！覚えておれ…！', ''] : ['生意気な小娘…！妾がひねりつぶして', 'くれようぞ…！'];
  let next = nameAt + .2;
  const letters = Array.from(lines.join(''), char => {
    const time = next;
    next += char === '！' ? .24 : char === '…' ? .17 : .072;
    return time;
  });
  const end = letters[letters.length - 1] + 3;
  let portrait, fallback;
  if (!ace && location.protocol !== 'file:') {
    import('./queen-event-portrait.mjs').then(async module => {
      portrait = await module.createQueenEventPortrait(defeated);
    }).catch(loadFallback);
  } else if (!ace) loadFallback();
  function loadFallback() {
    fallback = new Image();
    fallback.src = defeated ? './assets/images/avif/queen_portrait_02.avif' : './assets/images/avif/queen_portrait_01.avif';
  }
  function load() {
    if (!ace || fallback) return;
    fallback = new Image();
    fallback.src = './assets/images/avif/ace_blink_0' + (defeated ? 2 : 1) + '.avif';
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
      ctx.restore();
      return;
    }
    if (time < portraitAt) return;
    backdrop.style.filter = 'blur(' + (5*ease((time-portraitAt)/.84)) + 'px)';
    ctx.save();
    ctx.globalAlpha = ease((time-portraitAt-.10)/.85);
    if (ace) drawAce(time - portraitAt);
    else if (portrait) portrait.draw(ctx,time-portraitAt,0,0,960);
    else if (fallback?.naturalWidth) ctx.drawImage(fallback,0,0,543,965,0,0,540,960);
    ctx.restore();
    if (time < bandAt) return;
    const top = 960-230*ease((time-bandAt)/.38);
    ctx.fillStyle = 'rgba(0,0,0,.75)';
    ctx.fillRect(0,top,540,230);
    if (time < nameAt) return;
    ctx.fillStyle = '#fff';
    ctx.font = '28px DotGothic16';
    ctx.fillText(ace ? 'ドラゴンフライエース' : 'ホーネットクイーン',24,top+59);
    let count = 0;
    while (count < letters.length && letters[count] <= time) count++;
    ctx.font = '27px DotGothic16';
    ctx.fillText(lines[0].slice(0,count),24,top+119);
    ctx.fillText(lines[1].slice(0,Math.max(0,count-lines[0].length)),24,top+166,492);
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
