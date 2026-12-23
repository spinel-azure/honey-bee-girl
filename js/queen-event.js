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

// Phrase starts/ends in the two Claris recordings. Mouth cells sampled at 30 fps
// from the approved performance, indexed by time so a seek restores the pose.
const clarisSpeech = [{
  name: 'claris_voice_01', start: 4.2, end: 11.6,
  cues: [
    ['おーっ', .04, .63], ['ほっ', .68, .94], ['ほっ', .94, 1.18], ['ほ', 1.18, 1.36], ['！', 1.42, 1.69],
    ['偉大なる', 2.19, 2.72], ['お母様', 2.72, 3.35], ['の名に', 3.35, 3.76], ['かけて、', 3.76, 4.31],
    ['叩き', 4.55, 4.97], ['潰して', 4.97, 5.45], ['差し上げ', 5.45, 5.99], ['ますわ！', 5.99, 6.44],
  ],
  mouth: '1100000000000022111100000111000011100001111000011111111111111111112000222000220000220220212200021202222222220222222222222122221111111111200221202211111222200212222200222200022222221122222200021111111',
}, {
  name: 'claris_voice_02', start: 2, end: 7.8,
  cues: [
    ['うぅ～っ！ ', .15, 1.13], ['覚えて', 1.54, 2.03], ['らっしゃい！', 2.03, 2.69],
    ['この', 3.12, 3.36], ['借りは', 3.36, 3.72], ['必ず', 3.85, 4.34],
    ['返し', 4.34, 4.65], ['ますわッ！', 4.65, 5.17],
  ],
  mouth: '000000001111111111111111111111100000011110000001111100011110111110000011000111000000000000000011100000011100011100001111011001100001111100011110001111111000000000000',
}];

const aceSpeech = [{
  name: 'ace_voice_01', start: 4.2, end: 10.7,
  cues: [
    ['やあ！', 0.11, 0.53],
    ['女王サマ', 0.92, 1.56],
    ['に言われて', 1.56, 2.11],
    ['ね。', 2.11, 2.33],
    ['悪いケド、', 2.94, 3.69],
    ['ここから', 3.9, 4.47],
    ['先は', 4.47, 4.98],
    ['行かせないよ！', 4.98, 5.62],
  ],
  mouth: '000024444443322000000000000022344111344101444332222221143320111344432200000000000000000024434114333111324411100000000244311442014333101430013444332310143111334441144443200000000',
}, {
  name: 'ace_voice_02', start: 2, end: 8.6,
  cues: [
    ['くぅ～！', 0.13, 1.08],
    ['キミ、', 1.8, 2.36],
    ['なかなか', 2.48, 3.06],
    ['やるね！', 3.06, 3.67],
    ['次は', 4.18, 4.67],
    ['ボクが', 4.67, 5.12],
    ['勝つからね！', 5.12, 5.76],
  ],
  mouth: '0000002222111334444444344444433320000000000000000000002231122222343233200022221144301144341114444444111444433220000000000000002344111434432024441034234302442001433211144433200000000000',
}];

const weaverSpeech = [{
  name: 'weaver_voice_01', start: 4.2, end: 490 / 30,
  cues: [
    ['あら……', 0.19, 0.84],
    ['可愛らしい', 1.19, 2.08],
    ['子。', 2.08, 2.4],
    ['でも、', 3.21, 3.74],
    ['ごめん', 3.91, 4.39],
    ['なさいね。', 4.39, 4.85],
    ['ここは', 5.32, 5.83],
    ['通せ', 5.83, 6.23],
    ['ませんの。', 6.23, 6.77],
    ['この', 7.34, 7.77],
    ['糸で、', 7.77, 8.16],
    ['ぐるぐる', 8.38, 9.12],
    ['巻きにして', 9.12, 9.78],
    ['差し上げ', 10.16, 10.67],
    ['ますわ……！', 10.67, 11.21],
    ['うふふっ……!', 11.47, 12.04],
  ],
  mouth: '0000003333311233322222000000000000002344113333311233211332332000102322220000000000000000000000002444441144444300000002444111444441103344433113300000000000000002444101444444103444431014443300343344113333000000000000000000244444114442011332233323200000023344411144211433311432001444112220003333300000000000044442114441114441100113333333200000000034300003440012200000',
}, {
  name: 'weaver_voice_02', start: 2, end: 10.3,
  cues: [
    ['なっ……！', 0.13, 0.54],
    ['わ、', 1.04, 1.26],
    ['わたくしの', 1.66, 2.56],
    ['大事な', 2.56, 3.03],
    ['糸が……！', 3.03, 3.63],
    ['ゆ、', 4.17, 4.49],
    ['許せ', 4.55, 4.94],
    ['ませんわ……！', 4.94, 5.6],
    ['次は', 6.15, 6.54],
    ['覚悟して', 6.54, 7.14],
    ['おきなさいなっ！', 7.14, 7.78],
  ],
  mouth: '000034443411023432000000000000033300000000000002223200000332231110343211223111432443311123344441134431133203000000000000000000020000002022333344420144411034444113443320000000000000000003311144441003444114344410044411444430144444111320000',
}];

function createQueenEvent(canvas, backdrop, hud, controls, field, defeated = false, ace = false, weaver = false) {
  const ctx = canvas.getContext('2d');
  const warningEnd = defeated ? 0 : 2.19;
  const portraitAt = warningEnd + .42;
  const bandAt = portraitAt + 1.03;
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
  const speech = (weaver ? weaverSpeech : ace ? aceSpeech : clarisSpeech)[Number(defeated)];
  const pageBreak = silkPages[0].join('').length;
  const letters = speech.cues.flatMap(([phrase, start, stop]) =>
    Array.from(phrase, (_, i) => speech.start + start + (stop - start) * i / phrase.length)
  );
  const end = speech.end;
  const snapAt = 1.98;
  const pluckAt = speech.start + 8.2;
  const cues = weaver ? (defeated ? [[snapAt, 'silk-break']] : [[pluckAt - warningEnd, 'silk-pluck']]) : null;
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
          const { createVespaMotion } = await import('./queen-event-portrait.mjs?v=20261222-9');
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
  function drawVespa(time) {
    if (!brush) return;
    const t = time - portraitAt;
    const still = reduceMotion.matches;
    const closed = !still && [.85, 2.1, 2.38, 4.45].some(start => {
      const dt = t % 6.1 - start;
      return dt >= 0 && dt < .12;
    });
    const elapsed = time - speech.start;
    const cell = speech.mouth[Math.round(elapsed * 30)];
    const mouth = still || cell == null ? (defeated ? 0 : 1) : Number(cell);
    const laugh = !defeated && elapsed > 0 && elapsed < 1.58
      ? Math.max(0, Math.sin((elapsed - .67) * 26)) * .8 : 0;
    if (!still) motion?.(t, laugh);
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
  // The Ace sheet contains blink poses only. Use the original smile for
  // open vowels and draw the extra mouth shapes in sheet coordinates.
  function drawAceMouth(elapsed, scaleX, scaleY) {
    const cell = speech.mouth[Math.round(elapsed * 30)] ?? '0';
    const h = [0, .25, .42, .69, 1][cell];
    if (defeated ? !h : h === 1) return;
    ctx.save();
    ctx.scale(scaleX, scaleY);
    if (!defeated) {
      ctx.fillStyle = '#ffd7bb';
      ctx.beginPath();
      ctx.moveTo(448, 472);
      ctx.lineTo(537, 453);
      ctx.quadraticCurveTo(539, 528, 495, 528);
      ctx.quadraticCurveTo(460, 522, 448, 472);
      ctx.fill();
      ctx.translate(492, 468);
      ctx.rotate(-.235);
      if (!h) {
        ctx.strokeStyle = '#662629';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-35, 2);
        ctx.quadraticCurveTo(0, 22, 35, 2);
        ctx.stroke();
      } else {
        ctx.scale(.83 + .17 * h, h);
        ctx.rotate(.235);
        ctx.drawImage(fallback, 449, 454, 88, 75, -43, -14, 88, 75);
      }
    } else {
      ctx.translate(502, 490);
      ctx.rotate(-.2);
      ctx.fillStyle = '#ffd0b2';
      ctx.fillRect(-31, -9, 62, 17);
      ctx.scale(.78 + .22 * h, .15 + .85 * h);
      ctx.beginPath();
      ctx.moveTo(-32, -1);
      ctx.quadraticCurveTo(-2, -22, 31, -2);
      ctx.bezierCurveTo(26, 39, -20, 43, -32, -1);
      ctx.closePath();
      ctx.fillStyle = '#481d28';
      ctx.fill();
      ctx.strokeStyle = '#36121c';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.clip();
      ctx.fillStyle = '#f18b80';
      ctx.beginPath();
      ctx.ellipse(2, 29, 23, 17, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#fffafa';
      ctx.beginPath();
      ctx.moveTo(-26, -12);
      ctx.lineTo(-22, -1);
      ctx.quadraticCurveTo(0, -6, 23, -1);
      ctx.lineTo(25, -15);
      ctx.fill();
    }
    ctx.restore();
  }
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
    drawAceMouth(time + portraitAt - speech.start, scaleX, scaleY);
    // Reproject two strips inside the chest, with the outer edges held in place.
    const left = defeated ? 450 : 495, width = 156, top = 640, middle = 745, bottom = 858;
    const shift = Math.round(2.2 * Math.sin(time * Math.PI * 2 / 1.8));
    ctx.drawImage(fallback, x + left, top, width, middle - top, left * scaleX, top * scaleY, width * scaleX, (middle - top) * scaleY + shift);
    ctx.drawImage(fallback, x + left, middle, width, bottom - middle, left * scaleX, middle * scaleY + shift, width * scaleX, (bottom - middle) * scaleY - shift);
  }
  function drawWeaverMouth(elapsed) {
    const cell = speech.mouth[Math.round(elapsed * 30)] ?? '0';
    const h = [0, .21, .42, .69, 1][cell];
    if (!h && (!defeated || elapsed <= .55)) return;
    ctx.save();
    ctx.translate(defeated ? 313.7 : 302, defeated ? 216 : 235.5);
    ctx.rotate(defeated ? -.43 : -.19);
    if (defeated) {
      const grad = ctx.createRadialGradient(0, 0, 9, 0, 0, 14);
      grad.addColorStop(0, '#ffd9cd');
      grad.addColorStop(1, '#ffd9cd00');
      ctx.fillStyle = grad;
      ctx.fillRect(-15, -15, 30, 30);
      ctx.scale(.58 + .13 * h, 1);
    }
    ctx.beginPath();
    if (h) {
      ctx.moveTo(-19, -1);
      ctx.quadraticCurveTo(2, defeated ? -12 : -3, 18, -2);
      ctx.bezierCurveTo(11, 3 + h * 21, -8, 5 + h * 19, -19, -1);
      ctx.fillStyle = '#57202f';
      ctx.fill();
      ctx.strokeStyle = '#a23c48';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.clip();
      ctx.fillStyle = '#f38d8b';
      ctx.beginPath();
      ctx.ellipse(1, 5 + 14 * h, 14, 3 + 6 * h, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#fff7f2';
      ctx.beginPath();
      ctx.moveTo(-14, -10);
      ctx.lineTo(-13, .2);
      ctx.quadraticCurveTo(0, defeated ? -4 : 2, 13, .4);
      ctx.lineTo(14, -10);
      ctx.fill();
    } else {
      ctx.moveTo(-14, 0);
      ctx.quadraticCurveTo(1, -6, 14, 1);
      ctx.strokeStyle = '#743039';
      ctx.lineWidth = 2.1;
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawWeaver(time) {
    if (!fallback) return;
    const t = time - portraitAt;
    const pull = time - pluckAt + .36;
    const pose = defeated || pull < 0 ? 0 : pull < .16 ? 1 : 2;
    // The three eye poses also move the hand. Mask the eyes so blinking never pulls the thread.
    let eye = 0;
    // Finish the previous blink well before the tug, then hold the gaze.
    if (!reduceMotion.matches && (defeated || pull < -.65 || pull > .95)) {
      for (const start of [1.35, 3.85, 4.13, 6.6, 8.18, 11.6, 13.22, 13.48]) {
        const d = t - start;
        if (d >= 0 && d < .21) eye = d < .055 || d >= .155 ? 1 : 2;
      }
    }
    if (defeated) motion(ctx, eye, t, time - snapAt, reduceMotion.matches);
    else motion(ctx, pose, eye, t, reduceMotion.matches);
    if (!reduceMotion.matches) drawWeaverMouth(time - speech.start);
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
    else drawVespa(time);
    ctx.restore();
    const second = weaver && count > pageBreak;
    const page = weaver ? silkPages[Number(second)] : lines;
    if (second) count -= pageBreak;
    const speaker = weaver ? 'シルク・ウィーバー' : ace ? 'ドラゴンフライエース' : 'ヴェスパ・クラリス';
    drawBossDialogue(ctx, time-bandAt, speaker, page, count);
  }
  return {
    end, warningEnd, draw, load, speech, cues,
    close() {
      canvas.hidden = true;
      if (ace || weaver) backdrop.hidden = true;
      backdrop.style.filter = '';
      hud.hidden = controls.hidden = field.hidden = false;
    },
  };
}
