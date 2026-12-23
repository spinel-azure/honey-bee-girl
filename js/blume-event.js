// Mouth poses sampled at 30 fps. Dialogue times are relative to the voice.
const blumeSpeech = [{
  name: 'blume_voice_01', start: 3.4, end: 13.6,
  cues: [
    ['ふふ…！', 0.08, 0.78],
    ['宵闇の', 1.62, 2.28],
    ['温室へ', 2.28, 3.02],
    ['ようこそ…！', 3.34, 3.98],
    ['しかし、', 4.62, 5.12],
    ['もてなす', 5.62, 6.14],
    ['事は', 6.14, 6.47],
    ['出来ない。', 6.47, 7.04],
    ['どうか', 7.69, 8.13],
    ['恨まないで', 8.63, 9.23],
    ['ほしい。', 9.23, 9.68],
  ],
  mouth: '003442220000000454002320000000233322220000000000035555111555555115555511555433111002344433222000000024555511233322223300000000000000000000234441133334433222000000000000035551155555112223331133320211023311222000000000000000000000000044441110222222200000000000035555115554511132321112333332200000000',
}, {
  name: 'blume_voice_02', start: 1.14, end: 10.3,
  cues: [
    ['くっ…！', 0.11, 0.59],
    ['私の', 1.1, 1.66],
    ['自慢の', 1.66, 2.1],
    ['鎌が…！', 2.1, 2.63],
    ['やる', 4.98, 5.29],
    ['じゃないか…！', 5.29, 5.97],
    ['油断', 7.47, 7.83],
    ['したよ…。', 7.83, 8.42],
  ],
  mouth: '000245542343322333332220000000000454431143334111553455115545111345551154554332202322200000000000000044322000000000000200005540000000233322220000000003555555111542311444444111033333322000000000000000003554333222000000000000004555111233344113300111233322000000000',
}];

function createBlumeEvent(canvas, hud, controls, field, defeated) {
  const c = canvas.getContext('2d');
  const rows = defeated ? ['くっ…！私の自慢の鎌が…！', 'やるじゃないか…！油断したよ…。'] : ['ふふ…！宵闇の温室へようこそ…！', 'しかし、もてなす事は出来ない。',
    'どうか恨まないでほしい。'
  ];
  const warningEnd = defeated ? 0 : 2.19;
  const speech = blumeSpeech[Number(defeated)];
  const letters = speech.cues.flatMap(([phrase, start, stop]) =>
    Array.from(phrase, (_, i) => speech.start + start + (stop - start) * i / phrase.length)
  );
  const end = speech.end;
  let scene, loading;

  function load() {
    loading ??= (defeated ? buildDefeat(c) : buildEntrance(c)).then(draw => {
      scene = draw;
      return true
    }).catch(error => {
      console.warn('Blume event', error);
      loading = null;
      return false
    });
    return loading
  }

  function draw(time) {
    canvas.hidden = false;
    const t = time - warningEnd;
    hud.hidden = controls.hidden = field.hidden = t >= 0;
    c.clearRect(0, 0, 540, 960);
    c.save();
    if (t < 0) {
      c.textAlign = 'center';
      c.fillStyle = '#ffdc81';
      c.strokeStyle = '#401426';
      c.lineWidth = 7;
      c.globalAlpha = .68 + .32 * Math.cos(time * 2 * Math.PI * 1.8);
      for (const [msg, size, y] of [
          ['WARNING!', 58, 421],
          ['HONEY CHANCE!', 26, 338]
        ]) {
        c.font = size + 'px "THS VRAM",monospace';
        c.strokeText(msg, 270, y);
        c.fillText(msg, 270, y)
      }
      c.restore();
      return
    }
    const cell = speech.mouth[Math.round((time - speech.start) * 30)] ?? '0';
    // Hold the greeting before the slash, then resume the original animation.
    const poseTime = defeated || t < 1.24 ? t : t < 4.94 ? 1.24 + (t - 1.24) * 1.09 / 3.7 : t - 2.61;
    scene(poseTime, [0, .18, .34, .56, .8, 1][cell]);
    c.restore();
    drawBossDialogue(c, t - (defeated ? .50 : .56), 'マンティス・ブルーメ', rows,
      letters.filter(a => a <= time).length);
  }

  function close() {
    canvas.hidden = true;
    hud.hidden = controls.hidden = field.hidden = false
  }
  const cues = defeated ? [
    [2, 'Mantis_Blume_Shatter']
  ] : [
    [5.12, 'Blume_Slash'],
    [5.86, 'Blume_Glint']
  ];
  return {
    end,
    speech,
    warningEnd,
    load,
    draw,
    close,
    cues
  }
}

// Local file URLs do not allow pixel reads. Resample narrow strips with drawImage.
function blumeBreathing(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  return (image, dy) => {
    ctx.clearRect(0, 0, w, h);
    const a = Math.round(h * .335),
      b = Math.round(h * .45),
      d = Math.round(h * .565);
    ctx.drawImage(image, 0, 0, w, a, 0, 0, w, a);
    for (let x = 0; x < w; x += 4) {
      const u = x / w;
      const amount = dy * Math.max(0, Math.min(1, (u - .42) * 6, (.88 - u) * 7));
      const width = Math.min(w - x, 4);
      ctx.drawImage(image, x, a, width, b - a, x, a, width, b - a + amount);
      ctx.drawImage(image, x, b, width, d - b, x, b + amount, width, d - b - amount);
    }
    ctx.drawImage(image, 0, d, w, h - d, 0, d, w, h - d);
    return canvas
  }
}
async function buildEntrance(c) {
  const sin = Math.sin,
    pi = Math.PI;

  function ease(t, a, b) {
    let x = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return x * x * (3 - 2 * x)
  }

  function surface(w, h) {
    let z = document.createElement('canvas');
    z.width = w;
    z.height = h;
    return z.getContext('2d')
  }
  const [garden, ...sheets] = await Promise.all(['greenhouse_bg_01', 'mantis_blink_01', 'mantis_blink_02']
    .map(async name => {
      let img = new Image;
      img.src = './assets/images/avif/' + name + '.avif';
      await img.decode();
      return img
    }));
  const poses = sheets.flatMap(im => [0, 1, 2].map(i => {
    const g = surface(540, 960),
      w = im.width / 3;
    // Keep the source pixels intact until the animated zoom.
    const x = Math.round(i * w + (w - 540) / 2);
    const y = Math.floor((im.height - 960) / 2);
    g.drawImage(im, x, y, 540, 960, 0, 0, 540, 960);
    return g.canvas
  }));
  const bg = surface(1080, 1920);
  bg.filter = 'blur(6px) brightness(.82)';
  bg.drawImage(garden, -80, -30, 1240, 1980);

  function glow(x, y, r, a, col) {
    if (a <= 0) return;
    c.save();
    c.globalAlpha = a;
    const grad = c.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, col);
    grad.addColorStop(1, 'rgba(255,126,181,0)');
    c.fillStyle = grad;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.restore()
  }

  function star(x, y, k, r) {
    if (k <= 0) return;
    glow(x, y, r * 1.35, k, '#fff9cc');
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    c.rotate(.24);
    c.fillStyle = '#fffef2';
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * pi / 4,
        d = i % 2 ? r * .1 : r;
      c.lineTo(Math.cos(a) * d, 1.35 * sin(a) * d)
    }
    c.fill();
    c.restore()
  }
  const breathe = blumeBreathing(540, 960);

  function draw(t, mouth) {
    c.drawImage(bg.canvas, 0, 0, 540, 960);
    for (let j = 0; j < 38; j++) glow((j * 173 + 15 * sin(j + t)) % 540, 1000 - ((j * 219 + t * (20 + j % 6 *
      7)) % 1050), 3 + j % 7, .45 + .4 * sin(j + t * 2), '#ffdc9d');
    const pose = t < 1.28 ? 0 : t < 1.51 ? 1 : t < 2.13 ? 2 : t < 2.53 ? 3 : t < 2.72 ? 4 : 5;
    const lift = ease(t, 2.45, 2.8),
      settle = ease(t, 2.8, 3.22),
      enter = ease(t, 0, .66);
    const zoom = 1.018 + .018 * ease(t, 0, 2.5) + .066 * lift - .027 * settle + .024 * ease(t, 3.2, 5.25);
    c.save();
    c.translate(270, 415 + 32 * (1 - enter) + 3.4 * sin(3 * t) + 6 * ease(t, 1.28, 2.1) - 11 * lift + 5 *
      settle);
    c.scale(zoom, zoom);
    c.translate(-270, -400);
    c.globalAlpha = ease(t, 0, .34);
    const dy = -2.8 * sin(2 * pi * (t - .23) / 2.48) + .55 * sin(4 * pi * (t - .23) / 2.48);
    c.drawImage(breathe(poses[pose], dy), 0, 0);
    // Sample the speaking mouth in portrait space so it follows the zoom.
    if (mouth || pose >= 4) {
      c.save();
      c.translate(pose < 3 ? 285 : 284, pose < 4 ? 273 : pose === 4 ? 269 : 274);
      c.rotate(.09);
      const grad = c.createRadialGradient(0, 3, 22, 0, 3, 27);
      grad.addColorStop(0, '#ffe0d0');
      grad.addColorStop(1, '#ffe0d000');
      c.fillStyle = grad;
      c.fillRect(-28, -24, 56, 54);
      c.scale(.8 + .2 * mouth, .105 + .895 * mouth);
      c.rotate(-.09);
      c.beginPath();
      c.ellipse(0, 5, 22, 16, 0, 0, 7);
      c.clip();
      c.drawImage(poses[5], 261, 264, 46, 30, -23, -10, 46, 30);
      c.restore();
    }
    const pulse = (a, d) => Math.sin(pi * ease(t, a, a + d)) ** 2;
    star(309, 599, pulse(.52, .63), 20);
    star(366, 474 + dy * .98, pulse(1.46, .6), 16);
    if (t > 2.43 && t < 3.03) {
      c.save();
      c.globalCompositeOperation = 'screen';
      c.globalAlpha = pulse(2.43, .60);
      c.beginPath();
      c.moveTo(25, 878);
      c.quadraticCurveTo(30, 650, 110, 575);
      c.quadraticCurveTo(368, 477, 435, 215);
      c.quadraticCurveTo(350, 520, 124, 598);
      c.closePath();
      const g = c.createLinearGradient(30, 870, 430, 220);
      g.addColorStop(0, '#ff559500');
      g.addColorStop(.5, '#ff4389');
      g.addColorStop(1, '#fff7d5');
      c.fillStyle = g;
      c.fill();
      c.restore()
    }
    if (pose === 5) {
      const a = ease(t, 2.74, 3.23),
        b = 1 - a;
      star(145 * b * b + 2 * b * a * 388 + 425 * a * a, 568 * b * b + 2 * b * a * 429 + 221 * a * a, pulse(
        2.74, .52), 30);
      star(426, 220, pulse(3.03, .53), 41);
      glow(258, 220, 24, .38 * pulse(3.2, .35), '#ff4077');
      star(365, 471 + dy, pulse(3.96, .68), 20);
    }
    c.restore();
    glow(270, 415, 550, .18 * pulse(2.66, .24), '#fff1df');
    for (let j = 0; j < 9; j++) glow(270 + 251 * sin(j * 72 + 0.2 * t), 1050 - ((j * 317 + t * 78) % 1160),
      9 + 6 * (j % 3), .24 + .18 * sin(j + t * 2), '#ffd795')
  }
  return draw;
}
async function buildDefeat(c) {
  const pi = Math.PI,
    S = Math.sin,
    C = Math.cos;
  const clamp = x => Math.max(0, Math.min(1, x)),
    ease = (a, b, x) => {
      let u = clamp((x - a) / (b - a));
      return u * u * (3 - 2 * u)
    };
  let seed = 1109;

  function rand() {
    return (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  }

  function layer(w, h) {
    let v = document.createElement('canvas');
    v.width = w;
    v.height = h;
    return v.getContext('2d')
  }
  const [sheet, bg] = await Promise.all(['./assets/images/avif/mantis_blink_03.avif',
    './assets/images/avif/greenhouse_bg_01.avif'
  ].map(async url => {
    const im = new Image();
    im.src = url;
    await im.decode();
    return im
  }));
  const garden = layer(1080, 1920);
  garden.filter = 'blur(6px) brightness(.76)';
  garden.drawImage(bg, -82, -28, 1244, 1976);
  const frames = [0, 1, 2].map(i => {
    const g = layer(940, 1672);
    g.drawImage(sheet, -940 * i, 0);
    return g.canvas
  });
  const blade = new Path2D(
    'M56 377 Q46 298 115 216 Q137 198 154 200 Q181 129 241 88 L261 83 266 96 280 87 292 104 327 81 341 89 368 68 Q352 101 342 148 L336 148 Q316 81 282 193 L276 194 Q268 109 229 228 L222 230 Q214 163 183 268 L176 270 Q167 200 137 297 L131 299 Q127 251 101 325 L94 325 Q89 290 60 377 Z'
    );
  const stump = new Path2D(
    'M54 338 L77 298 87 306 101 269 115 276 132 237 150 248 153 222 174 219 185 188 204 194 211 165 227 167 234 138 252 147 262 116 277 123 287 107 310 115 323 98 333 106 363 78 420 83 420 425 20 425 Z'
    );
  const damaged = frames.map(im => {
    const g = layer(940, 1672);
    g.drawImage(im, 0, 0);
    g.translate(180, 680);
    g.clip(stump);
    g.clip(new Path2D(
      'M52 392 L39 333 67 254 154 175 262 60 378 58 Q358 119 348 162 L328 160 Q319 118 292 204 L265 205 Q259 137 237 240 L212 241 Q207 198 190 281 L167 282 Q164 242 145 308 L119 313 106 338 86 341 66 389Z'
      ));
    g.clearRect(0, 0, 640, 820);

    function grad(x, y, X, Y, ...colors) {
      const f = g.createLinearGradient(x, y, X, Y);
      colors.forEach((col, i) => f.addColorStop(i / (colors.length - 1), col));
      return f
    }

    function paint(d, col, line = '#280d24', width = 4) {
      let path = new Path2D(d);
      g.fillStyle = col;
      g.fill(path);
      if (line) {
        g.lineWidth = width;
        g.strokeStyle = line;
        g.stroke(path)
      }
    }
    paint('M132 67 L383 20 435 175 395 295 260 282 Q171 197 132 67', grad(205, 179, 340, 126, '#101e13',
      '#28451a', '#497621', '#73972b', '#31531a'), '#09180e', 6);
    paint('M206 127 Q288 97 397 172 L386 186 Q307 134 208 144Z', grad(261, 113, 255, 147, '#ae411b',
      '#fff6d9', '#feac66', '#c65323'), '#641d14', 3);
    paint('M23 375 Q88 227 163 183 Q189 274 116 347 Q86 378 48 360Z', grad(77, 277, 135, 331, '#46204d',
      '#8b4380', '#cf87ba', '#fff0ff'), '#330c33');
    paint('M25 364 Q62 272 150 209 Q159 257 134 293 Q100 345 25 364Z', grad(88, 268, 134, 324, '#311432',
      '#6b2b66', '#9c5891'), '#310c39');
    paint('M49 355 Q75 261 151 217 Q82 295 49 355Z', '#d79ed0', null);
    g.fillStyle = '#87457b';
    g.fill(new Path2D('M46 343 L72 333 61 391 46 391Z'));
    g.strokeStyle = '#51082a';
    g.lineWidth = 7;
    g.stroke(stump);
    g.strokeStyle = '#ffe6c8';
    g.lineWidth = 2.6;
    g.stroke(stump);
    return g.canvas
  });
  // Composite 02's centre costume behind 03's glove, and the last pose's scythe in front.
  const donor = new Image();
  donor.src = './assets/images/avif/mantis_blink_02.avif';
  await donor.decode();
  const scale = 940 / 543;
  const originX = 130 * scale,
    originY = 210 * scale,
    unit = scale / 2;
  const edge =
    'M16 801 Q13 736 34 696 L90 611 Q106 601 130 600 Q170 484 297 425 Q405 374 466 296 Q465 289 440 279 Q507 265 535 190 Q548 160 516 165 Q579 130 577 20 Q620 78 607 218 L596 217 Q599 267 593 303 Q589 311 582 295 Q558 248 551 373 Q547 397 536 374 Q516 327 500 428 L492 455 Q486 465 481 442 Q469 395 445 454 L421 516 Q413 528 409 506 Q394 448 358 543 L349 562 Q344 567 340 543 Q329 493 281 602 Q274 618 271 601 Q267 527 219 638 Q212 652 209 633 Q200 585 164 676 Q157 690 153 673 Q150 626 109 711 Q102 719 100 704 Q95 666 64 740 L58 743 Q51 700 20 803 Z';
  const sickle = new Path2D(edge);
  const weapon = layer(640, 820);
  weapon.clip(sickle);
  weapon.drawImage(donor, 1215, 210, 320, 410, 0, 0, 640, 820);
  const cut = new Path2D(
    'M2 773 L55 675 67 684 91 636 112 645 127 608 150 621 184 554 200 567 235 503 248 514 277 462 296 479 282 432 285 411 274 390 274 0 0 0Z'
    );
  const fixed = damaged.map(old => {
    const g = layer(940, 1672);
    g.drawImage(old, 0, 0);
    g.save();
    g.scale(scale, scale);
    g.translate(0, 100);
    g.clip(new Path2D(
      'M165 398 L190 358 236 344 261 328 277 315 295 299 304 287 318 291 329 275 345 277 370 286 399 313 385 341 379 344 368 340 358 350 344 357 336 368 319 384 278 380 245 391 218 432 210 423 190 393 173 423Z'
      ));
    g.drawImage(donor, -543, -100);
    g.restore();
    g.save();
    g.translate(originX, originY);
    g.scale(unit, unit);
    g.save();
    g.clip(new Path2D('M53 610 Q94 532 137 478 L209 408 260 400 274 433 247 465 135 592 77 621Z'));
    g.drawImage(donor, 1215, 210, 320, 410, 0, 0, 640, 820);
    g.restore();
    g.clip(sickle);
    g.clip(cut);
    g.drawImage(weapon.canvas, 0, 0);
    g.lineWidth = 6;
    g.strokeStyle = '#61083a';
    g.stroke(cut);
    g.lineWidth = 2;
    g.strokeStyle = '#ffe3c5';
    g.stroke(cut);
    g.restore();
    return g.canvas
  });
  const seams = [
    [
      [521, 106],
      [575, 149],
      [566, 181],
      [615, 196]
    ],
    [
      [436, 216],
      [535, 264],
      [523, 283],
      [608, 338]
    ],
    [
      [382, 283],
      [464, 338],
      [457, 363],
      [530, 409]
    ],
    [
      [330, 345],
      [396, 385],
      [385, 410],
      [453, 465]
    ],
    [
      [268, 383],
      [332, 437],
      [321, 453],
      [391, 521]
    ],
    [
      [219, 418],
      [267, 480],
      [254, 489],
      [321, 574]
    ],
    [
      [169, 471],
      [211, 534],
      [196, 553],
      [256, 625]
    ],
    [
      [103, 508],
      [154, 585],
      [141, 611],
      [191, 681]
    ],
    [
      [35, 570],
      [96, 660],
      [78, 672],
      [132, 743]
    ]
  ];

  function path(pts) {
    let q = new Path2D();
    for (let p of pts) q.lineTo(...p);
    return q
  }
  const edges = [
    [
      [440, -100],
      [750, -100]
    ], ...seams, [
      [-100, 820],
      [200, 900]
    ]
  ];
  const pieces = [];
  for (let i = 0; i < 10; i++) {
    const poly = path(edges[i].concat(edges[i + 1].slice().reverse()));
    poly.closePath();
    const g = layer(640, 820);
    g.clip(sickle);
    g.clip(poly);
    g.drawImage(weapon.canvas, 0, 0);
    g.globalCompositeOperation = "destination-out";
    g.fill(cut);
    g.globalCompositeOperation = "source-atop";
    g.strokeStyle = '#fff5bc';
    g.lineWidth = 3;
    g.stroke(poly);
    const x = [580, 551, 483, 420, 356, 290, 232, 169, 97, 52][i],
      y = [145, 239, 307, 381, 438, 491, 540, 601, 660, 732][i];
    pieces.push({
      im: g.canvas,
      x,
      y,
      vx: [520, 145, 430, 215, 340, -90, -320, -225, -405, -170][i],
      vy: -180 - rand() * 480,
      spin: (i % 2 ? -1 : 1) * (4 + rand() * 9)
    })
  }
  const dust = Array.from({
    length: 95
  }, () => {
    let x = 50 + rand() * 530;
    return {
      x,
      y: 744 - .98 * x + rand() * 60,
      vx: rand() * 1510 - 755,
      vy: rand() * 990 - 850,
      size: 2 + rand() * 12,
      life: .32 + rand() * 1.12,
      angle: rand() * 6
    }
  });

  function glow(x, y, r, a, color = '#fff0ae') {
    if (a <= 0) return;
    c.save();
    c.globalAlpha = clamp(a);
    let g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, '#ff479600');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    c.restore()
  }

  function star(x, y, r, a) {
    if (a <= 0) return;
    c.save();
    c.translate(x, y);
    c.rotate(.24);
    c.globalAlpha = clamp(a);
    c.fillStyle = '#fffeda';
    c.beginPath();
    for (let j = 0; j < 16; j++) {
      const d = r * (j % 2 ? .09 : j % 4 ? .36 : 1);
      c.lineTo(d * C(j * pi / 8), d * S(j * pi / 8))
    }
    c.fill();
    c.restore()
  }
  const breathe = blumeBreathing(940, 1672);

  function draw(sec, mouth) {
    const t = sec - 2,
      shock = Math.pow(1 - ease(0, .29, t), 2) * (t >= 0);
    c.scale(.5, .5);
    c.drawImage(garden.canvas, 0, 0);
    c.scale(1080 / 940, 1080 / 940);
    for (let j = 0; j < 22; j++) glow(470 + 455 * S(27 * j + sec * .16), 1720 - ((j * 297 + sec * 65) % 1780),
      8 + j % 12, .65 + .3 * S(sec * 3 + j));
    c.save();
    c.translate(470 + shock * 23 * S(t * 76), 836 + 5 * S(sec * 2.9) - shock * 16 * S(t * 59));
    const zoom = 1.016 + .052 * ease(.4, 1.99, sec) - .042 * ease(2, 2.7, sec);
    c.scale(zoom, zoom);
    c.translate(-470, -836);
    let i = t < -.65 ? 0 : t < -.39 ? 1 : t < 0 ? 0 : t < .23 ? 2 : t < 1.11 ? 1 : t < 1.78 ? 0 : 2;
    c.imageSmoothingQuality = 'high';
    c.drawImage(breathe(fixed[i], -4.85 * S(2 * pi * (sec - .23) / 2.48) + .95 * S(4 * pi * (sec - .23) /
      2.48)), 0, 0);
    c.save();
    c.translate(492, 506);
    const lipMask = c.createRadialGradient(0, 4, 21, 0, 4, 27);
    lipMask.addColorStop(0, '#ffe0d4');
    lipMask.addColorStop(1, '#ffe0d400');
    c.fillStyle = lipMask;
    c.fillRect(-27, -22, 54, 53);
    c.rotate(-.055);
    c.scale(.88 + .23 * mouth, .11 + mouth);
    c.beginPath();
    c.ellipse(0, 4, 23, 18, 0, 0, 7);
    c.clip();
    c.drawImage(fixed[mouth > .63 ? 1 : 0], 469, 493, 46, 36, -23, -13, 46, 36);
    c.restore();
    c.translate(originX, originY);
    c.scale(unit, unit);
    if (t < 0) {
      c.drawImage(weapon.canvas, 0, 0);
      c.save();
      c.clip(sickle);
      c.lineJoin = 'round';
      seams.forEach((pts, j) => {
        const f = ease(-.57 + j * .055, -.46 + j * .055, t);
        if (!f) return;
        c.save();
        c.beginPath();
        c.rect(0, 0, 640, pts[1][1] - 100 + 260 * f);
        c.clip();
        let p = path(pts);
        p.moveTo(...pts[2]);
        p.lineTo(pts[2][0] - 15, pts[2][1] - 4);
        p.lineTo(pts[2][0] - 27, pts[2][1] + 9);
        c.shadowColor = '#ff4500';
        c.shadowBlur = 12;
        c.strokeStyle = '#930929';
        c.lineWidth = 7;
        c.stroke(p);
        c.strokeStyle = '#fff7ad';
        c.lineWidth = 3.5;
        c.stroke(p);
        c.restore()
      });
      c.restore();
      glow(320, 445, 330, ease(-.32, 0, t) * .6)
    } else if (t < 1.6) {
      for (const p of pieces) {
        c.save();
        c.translate(p.x + p.vx * t, p.y + p.vy * t + 1200 * t * t);
        c.rotate(t * p.spin);
        c.scale(.45 + .55 * Math.abs(C(t * p.spin * .67)), 1);
        c.globalAlpha = 1 - ease(.78, 1.22, t);
        c.drawImage(p.im, -p.x, -p.y);
        c.restore()
      }
      dust.forEach((p, j) => {
        let f = t / p.life;
        if (f > 1) return;
        const x = p.x + p.vx * t,
          y = p.y + p.vy * t + 815 * t * t,
          r = p.size * (1 - f * f);
        if (j % 5 === 0) {
          star(x, y, r * 2.4, (1 - f) * (.7 + .3 * S(t * 38 + j)));
          return
        }
        c.save();
        c.translate(x, y);
        c.rotate(p.angle + t * 12);
        c.fillStyle = ['#ffc54b', '#ff5597', '#fff2bf', '#ffaadd'][j % 4];
        c.fill(path([
          [-r * 1.6, 0],
          [r * .5, -r * .66],
          [r, 0],
          [0, r * .67]
        ]));
        c.restore()
      });
      if (t < .32) {
        c.save();
        c.globalAlpha = (1 - t / .32) ** 2;
        c.strokeStyle = '#ffddaa';
        c.lineWidth = 9;
        c.beginPath();
        c.arc(320, 445, 40 + 450 * Math.sqrt(t / .32), 0, 2 * pi);
        c.stroke();
        c.restore()
      }
      const k = 1 - ease(0, .24, t);
      glow(320, 445, 540, k);
      star(320, 445, k * 340, k);
      star(115, 650, 165 * k, k);
      star(518, 232, 196 * k, k)
    }
    c.restore();
    if (t >= 0 && t < .12) {
      c.fillStyle = 'rgba(255,229,210,' + (.43 * (1 - t / .12)) + ')';
      c.fillRect(0, 0, 940, 1672)
    }
  }
  return draw;
}
