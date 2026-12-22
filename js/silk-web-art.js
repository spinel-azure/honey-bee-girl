// Silkwood foreground and trap. Tree parts share the landscape's 540 x 960 origin.
async function createSilkWebArt(loadImage, spider, field, reducedMotion) {
  const f = field.getContext('2d')
  const cv = (w, h = w) => Object.assign(document.createElement('canvas'), {
    width: w,
    height: h
  })


  const decor = [{
      "name": "vine_L_a",
      "x": 60,
      "y": 501,
      "anchor": [63, 501],
      "pivot": [3, 0]
    }, {
      "name": "vine_L_b",
      "x": 83,
      "y": 508,
      "anchor": [91, 508],
      "pivot": [8, 0]
    }, {
      "name": "vine_L_c",
      "x": 171,
      "y": 479,
      "anchor": [178, 479],
      "pivot": [7, 0]
    }, {
      "name": "vine_L_d",
      "x": 210,
      "y": 459,
      "anchor": [218, 459],
      "pivot": [8, 0]
    }, {
      "name": "vine_L_g",
      "x": 228,
      "y": 442,
      "anchor": [239, 442],
      "pivot": [11, 0]
    }, {
      "name": "vine_L_e",
      "x": 143,
      "y": 534,
      "anchor": [149, 534],
      "pivot": [6, 0]
    }, {
      "name": "vine_L_f",
      "x": 108,
      "y": 635,
      "anchor": [111, 635],
      "pivot": [3, 0]
    }, {
      "name": "web_L_upper",
      "x": 53,
      "y": 370
    }, {
      "name": "web_L_fork",
      "x": 65,
      "y": 417
    }],
    rightParts = [{
      "name": "vine_R_a",
      "x": 248,
      "y": 282,
      "anchor": [253, 282],
      "pivot": [5, 0]
    }, {
      "name": "vine_R_b",
      "x": 275,
      "y": 291,
      "anchor": [288, 291],
      "pivot": [13, 0]
    }, {
      "name": "vine_R_c",
      "x": 313,
      "y": 286,
      "anchor": [333, 286],
      "pivot": [20, 0]
    }, {
      "name": "vine_R_d",
      "x": 374,
      "y": 305,
      "anchor": [380, 305],
      "pivot": [6, 0]
    }, {
      "name": "vine_R_e",
      "x": 405,
      "y": 317,
      "anchor": [409, 317],
      "pivot": [4, 0]
    }, {
      "name": "vine_R_f",
      "x": 285,
      "y": 201,
      "anchor": [290, 201],
      "pivot": [5, 0]
    }, {
      "name": "vine_R_g",
      "x": 406,
      "y": 194,
      "anchor": [413, 194],
      "pivot": [7, 0]
    }, {
      "name": "vine_R_h",
      "x": 472,
      "y": 371,
      "anchor": [476, 371],
      "pivot": [4, 0]
    }, {
      "name": "web_R_crook",
      "x": 267,
      "y": 201
    }, {
      "name": "web_R_fork",
      "x": 322,
      "y": 242
    }, {
      "name": "canopy_R01",
      "anchor": [237, 270],
      "pivot": [63, 40]
    }, {
      "name": "canopy_R02",
      "anchor": [255, 149],
      "pivot": [80, 49]
    }, {
      "name": "canopy_R03",
      "anchor": [419, 170],
      "pivot": [85, 51]
    }];
  const pic = name => loadImage('./assets/stage03/' + name + '.png')
  const [wood, shadow, leaves, rw, rs] = await Promise.all(['tree_l', 'tree_l_shadow', 'canopy_preview_layer', 'tree_r', 'tree_r_shadow'].map(pic))
  await Promise.all([...decor, ...rightParts].map(async p => {
    p.im = await pic(p.name)
  }))
  const rt = {
      decor: rightParts.slice(0, -3)
    },
    crowns = rightParts.slice(-3)
  const layer = cv(540, 960),
    c = layer.getContext('2d'),
    mask = cv(540, 960).getContext('2d')
  mask.drawImage(wood, 0, 0);
  mask.drawImage(leaves, 0, 0)
  const alpha = mask.getImageData(0, 0, 540, 960).data
  let clock = 0
  const bell = (x, w) => Math.exp(-((x / w) ** 2))
  const gust = t => bell(t - 4.44, .61)
  const wind = t => .009 * Math.sin(t * 1.29 + .4) + .002 * Math.sin(t * 3.2) + .031 * gust(t) - .012 * gust(t - .93)

  function pivot(z, a) {
    z.translate(0, 846);
    z.rotate(a);
    z.translate(0, -846)
  }

  function wide(z, img) {
    z.drawImage(img, 0, 0);
    z.save();
    z.scale(-1, 1);
    z.drawImage(img, 0, 0, 32, 960, 0, 0, 32, 960);
    z.restore()
  }
  let seed = 614

  function rnd() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296
  }
  const fall = []
  for (const start of [4.34])
    for (let i = 0; i < 19; i++) {
      const [x, y] = [
        [148, 340],
        [265, 407],
        [39, 390],
        [44, 483],
        [299, 394]
      ][i % 5]
      fall.push({
        x: x + 68 * rnd() - 31,
        y: y + 30 * rnd() - 16,
        start: start + rnd() * 1.32,
        spd: 128 + 155 * rnd(),
        drift: 44 + 67 * rnd(),
        q: rnd() * 6,
        spin: 4 + rnd() * 5,
        r: 4 + rnd() * 4,
        col: i % 4
      })
    }
  for (let j = 0; j < 14; j++) fall.push({
    ...fall[j],
    x: 290 + 130 * rnd(),
    y: 130 + 140 * rnd(),
    spd: 58 + 112 * rnd(),
    start: 4.2 + rnd() * 1.28
  })

  function scatter(z, t, p) {
    for (const l of fall) {
      const a = t - l.start;
      if (a < 0 || a > 3.4) continue
      const {
        q,
        spd,
        spin,
        r
      } = l, h = a * spin + q
      const x = l.x + spd * (1 - Math.exp(-a * 1.29)) + a * 26 + 18 * Math.sin(h * .68)
      const y = l.y + (l.start + 410 / 60) * 85 - (l.start < 10 ? 960 : 1926) + a * l.drift + 31 * a * a - 39 * Math.sin(Math.min(3.14, a * 2.3)) + 13 * Math.cos(.67 * h)
      if (x > 553 || y > 955) continue
      z.save();
      z.translate(Math.round(x), Math.round(y));
      z.rotate(Math.sin(h * .75) * 1.3 + a * 1.45 + q);
      z.scale(r, r * (.13 + .48 * Math.abs(Math.cos(h))))
      z.globalAlpha = Math.min(1, a * 9, (3.4 - a) * 2) * Math.min(1, Math.hypot(x - p.x, y - p.y) / 72)
      z.beginPath();
      z.moveTo(-1, 0);
      z.lineTo(-.33, -.76);
      z.lineTo(.43, -.66);
      z.lineTo(1.3, 0);
      z.lineTo(.2, .81);
      z.lineTo(-.6, .62);
      z.closePath()
      z.lineWidth = .21;
      z.strokeStyle = '#203719';
      z.stroke();
      z.fillStyle = ['#80aa28', '#62932b', '#bc9829', '#407222'][l.col];
      z.fill()
      z.fillStyle = Math.sin(h) > 0 ? '#d0df58' : '#9bbb39';
      z.beginPath();
      z.moveTo(-1, 0);
      z.lineTo(-.24, -.63);
      z.lineTo(1.2, 0);
      z.fill()
      z.strokeStyle = '#375621';
      z.lineWidth = .13;
      z.beginPath();
      z.moveTo(-1.44, .08);
      z.lineTo(.78, 0);
      z.stroke();
      z.restore()
    }
  }

  const rot = (z, a) => {
    z.translate(540, 522);
    z.rotate(a);
    z.translate(-540, -522)
  }

  function right(ctx, back, y) {
    const t = clock - .19,
      a = wind(t) * 1.17
    ctx.save();
    ctx.translate(0, y)
    if (back) {
      rot(ctx, a * .85);
      ctx.drawImage(rs, 0, 0);
      ctx.restore();
      return
    }
    rot(ctx, a)

    function stamp(img) {
      ctx.drawImage(img, 0, 0);
      ctx.save();
      ctx.translate(1080, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0);
      ctx.restore()
    }
    for (const [i, q] of [...rt.decor, ...crowns].entries()) {
      if (i === rt.decor.length) stamp(rw)
      ctx.save()
      if (q.pivot) {
        ctx.translate(...q.anchor)
        ctx.rotate((i >= rt.decor.length ? .035 : -.11) * (Math.sin(t * 2.3 + i) + 4 * gust(t - i * .025) - 1.8 * gust(t - .92)))
        ctx.drawImage(q.im, -q.pivot[0], -q.pivot[1])
      } else {
        ctx.globalAlpha = .82 + .18 * Math.cos(t * 3 + i);
        ctx.drawImage(q.im, q.x, q.y)
      }
      ctx.restore()
    }
    ctx.restore()
  }
  const smooth = v => {
    v = Math.min(1, Math.max(0, v));
    return v * v * (3 - 2 * v)
  }
  const fogTiles = [0, 1, 2].map(k => {
    const m = cv(460, 340),
      z = m.getContext('2d'),
      im = z.createImageData(460, 340)
    let state = 193 + k * 145
    const grid = Float32Array.from({
      length: 65536
    }, () => ((state = Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)

    function mist(x, y) {
      const ix = Math.floor(x),
        iy = Math.floor(y),
        fx = smooth(x - ix),
        fy = smooth(y - iy)
      const off = (iy * 256 + ix) & 65535
      return (grid[off] * (1 - fx) + grid[(off + 1) & 65535] * fx) * (1 - fy) + (grid[(off + 256) & 65535] * (1 - fx) + grid[(off + 257) & 65535] * fx) * fy
    }
    for (let y = 0; y < 340; y++)
      for (let x = 0; x < 460; x++) {
        const u = x / 42,
          v = y / 19 + mist(x / 50, y / 45) * 2
        let d = 0,
          wt = 0
        for (let j = 1; j <= 32; j *= 2) {
          const w = j ** (-.61);
          d += w * mist(j * u, j * v);
          wt += w
        }
        const a = smooth((d / wt - .245) * 2.05),
          i = (460 * y + x) * 4
        im.data[i] = 117 + 82 * a + 13 * k;
        im.data[i + 1] = 139 + 81 * a;
        im.data[i + 2] = 188 + 65 * a;
        im.data[i + 3] = 255 * a
      }
    z.putImageData(im, 0, 0);
    return m
  })

  function mistDraw(z) {
    const s = clock + 4,
      enter = smooth((s - .32) / 2.76),
      drift = smooth((s - 6.76) / 2.8)
    const density = enter * (1 - .29 * smooth((s - 3.1) / 3)) * (1 - drift)
    if (density <= 0) return
    z.save();
    z.fillStyle = 'rgba(94,106,157,' + density * .17 + ')';
    z.fillRect(0, 0, 540, 960)
    for (let k = 0; k < 3; k++) {
      const dir = k === 1 ? -1 : 1
      const x = -650 + dir * ((k + 1) * 13 * (s - 4) - 340 * (1 - enter)) + drift * (254 + 54 * k)
      const y = -300 + (15 + k * 6) * s + 29 * Math.sin(.74 * s + k) - 100 * drift
      z.globalAlpha = density * [.53, .43, .39][k]
      z.drawImage(fogTiles[k], Math.round(x), Math.round(y), 1840, 1360)
    }
    z.restore()
  }
  const trunk = (ctx, g, back) => {
    const t = g.environmentTime,
      p = g.player
    if (back) {
      covered = false;
      mistDraw(ctx)
    }
    if (clock < -2.35) return;
    ctx.save()
    ctx.globalAlpha = smooth((clock + 2.35) / 1.89) * (.65 + .35 * smooth((clock + .5) / 4.97))

    const rightY = pos() - (g.web.section === 2 ? 165 : 0);
    if (back) right(ctx, true, rightY);
    else {
      c.clearRect(0, 0, 540, 960);
      right(c, false, rightY)
      const gy = p.y - rightY
      if (gy >= 76 && gy <= 545 && p.x > 155) covered = true
      c.save();
      c.globalCompositeOperation = "destination-out"
      const grad = c.createRadialGradient(p.x, p.y, 26, p.x, p.y, 87);
      grad.addColorStop(0, "rgba(0,0,0,.78)");
      grad.addColorStop(1, "transparent")
      c.fillStyle = grad;
      c.fillRect(p.x - 90, p.y - 90, 180, 180);
      c.restore();
      ctx.drawImage(layer, 0, 0)
      if (g.diveAmount > 0) covered = true
    }
    for (const y of [pos()]) {
      if (y > 675 || y < -960) continue
      const a = wind(clock)
      if (back) {
        ctx.save();
        ctx.translate(0, y);
        pivot(ctx, a * .87);
        wide(ctx, shadow);
        ctx.restore();
        continue
      }
      c.clearRect(0, 0, 540, 960);
      c.save();
      pivot(c, a)
      for (const [i, q] of decor.entries()) {
        c.save()
        if (q.pivot) {
          c.translate(...q.anchor);
          c.rotate(-.57 * gust(clock - .12 - i * .038) + .21 * gust(clock - .99 - i * .03) + .081 * Math.sin(2.4 * t + i * .63) + .038 * Math.sin(4 * t + i));
          c.drawImage(q.im, -q.pivot[0], -q.pivot[1])
        } else {
          c.drawImage(q.im, q.x, q.y);
          c.globalCompositeOperation = 'source-atop';
          c.globalAlpha = .72 * Math.max(0, Math.cos(t * 2.45 + i)) ** 8;
          c.filter = 'brightness(3)';
          c.drawImage(q.im, q.x, q.y)
        }
        c.restore()
      }
      wide(c, wood);
      c.translate(142, 445);
      c.rotate(.024 * Math.sin(t * 2.87) + .084 * gust(clock - .2) - .044 * gust(clock - .95));
      c.translate(-142, -445);
      wide(c, leaves);
      c.restore()

      function clear(x, yy, r, str) {
        yy -= y;
        if (yy < 310 - r || yy > 920 + r || x > 350 + r) return
        c.save();
        c.globalCompositeOperation = 'destination-out'
        const grad = c.createRadialGradient(x, yy, r * .38, x, yy, r);
        grad.addColorStop(0, 'rgba(0,0,0,' + str + ')');
        grad.addColorStop(1, 'transparent');
        c.fillStyle = grad;
        c.fillRect(x - r, yy - r, 2 * r, 2 * r);
        c.restore()
      }
      clear(p.x, p.y, 82, .69)
      for (const e of g.enemies) clear(e.x, e.y, 48, .38)
      for (let d = -28; d <= 28; d += 7)
        for (let h = -28; h <= 28; h += 7)
          if (alpha[4 * (Math.round(p.x + d - a * (846 - p.y + y)) + 540 * Math.round(p.y - y + h)) + 3] > 95) covered = true
      ctx.drawImage(layer, 0, y)
    }
    ctx.restore();
    if (!back) {
      scatter(ctx, clock, p);
      if (!active && !g.web.broken) art(false)
    }
  }

  const pos = () => Math.round((g.environmentTime - g.web.origin) * 85) - 960
  const anchor = i => {
    const [x, y] = ({
      0: [484, 356],
      1: [512, 407],
      4: [177, 454],
      5: [117, 452],
      6: [136, 371],
      9: [269, 198],
      10: [398, 221],
      11: [413, 305]
    })[i]
    const R = x >= 260,
      X = R ? 540 : 0,
      Y = R ? 522 : 846,
      u = R ? wind(clock - .19) * 1.17 : wind(clock)
    return [X + (x - X) * Math.cos(u) - (y - Y) * Math.sin(u), pos() + Y + (x - X) * Math.sin(u) + (y - Y) * Math.cos(u)]
  }
  const q = (x) => Math.max(0, Math.min(1, x))

  function reward() {
    const a = clock - bonus
    if (bonus < 0 || a > 1.58) return
    f.save();
    f.translate(270, 325 - 26 * a);
    f.globalAlpha = q((1.58 - a) * 3.6)
    const sz = .84 + .16 * q(a * 9) + .09 * Math.sin(q(a * 4) * Math.PI)
    f.scale(sz, sz);
    f.lineJoin = 'round';
    f.textAlign = 'center'
    for (const [msg, yy, font, col] of [
        ['NICE DIVE!', 0, '34px THS VRAM', '#69fff2'],
        ['+5,000 pts', 40, '28px THS VRAM', '#ffe471']
      ]) {
      f.font = font;
      f.lineWidth = 7;
      f.strokeStyle = '#1b0b33';
      f.strokeText(msg, 0, yy);
      f.fillStyle = col;
      f.fillText(msg, 0, yy)
    }
    for (let k = 0; k < 10; k++) {
      const x = (k % 2 ? 1 : -1) * (101 + 58 * q(a * 3) + 12 * Math.cos(k)),
        y = 16 + 36 * Math.sin(k * 3.9) - a * 25,
        r = (4 + 3 * Math.sin(12 * a + k)) * q(1.3 - a);
      f.fillStyle = k % 2 ? '#ffeb88' : '#fff';
      f.fillRect(x - 1, y - r, 2, 2 * r);
      f.fillRect(x - r, y - 1, 2 * r, 2)
    }
    f.restore()
  }

  function trapArt(c, spider, t, trap, age, x, y, a, dx, anchor, front) {
    const sin = Math.sin,
      cos = Math.cos,
      pi = Math.PI,
      cl = x => Math.max(0, Math.min(1, x)),
      e = x => cl(x) ** 2 * (3 - 2 * cl(x)),
      mix = (a, b, x) => a + (b - a) * x;

    const ink = '#100a21',
      gold = '#ffd56a',
      mint = '#57fff4',
      ice = '#e6faff';

    function box(x, y, w, h, col) {
      c.fillStyle = col;
      c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
    }

    function line(x, y, X, Y, w, col) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.strokeStyle = col;
      c.lineWidth = w;
      c.stroke()
    }

    function dot(x, y, r, col) {
      c.beginPath();
      c.arc(x, y, r, 0, pi * 2);
      c.fillStyle = col;
      c.fill()
    }

    function star(x, y, r, k) {
      box(x - r, y - 1, 2 * r, 2, k);
      box(x - 1, y - r, 2, 2 * r, k);
      box(x - 2, y - 2, 4, 4, 'white')
    }

    function text(s, x, y, n, k) {
      c.font = n + 'px THS VRAM';
      c.textAlign = 'center';
      c.strokeStyle = ink;
      c.lineWidth = 4;
      c.strokeText(s, x, y);
      c.fillStyle = k;
      c.fillText(s, x, y)
    }

    function panel(x, y, w, h) {
      for (const [p, k] of [
          [0, ink],
          [3, gold],
          [5, '#382344'],
          [8, '#100d26']
        ]) {
        box(x + p + 7, y + p, w - 2 * p - 14, h - 2 * p, k);
        box(x + p, y + p + 7, w - 2 * p, h - 2 * p - 14, k);
        box(x + p + 3, y + p + 3, w - 2 * p - 6, h - 2 * p - 6, k)
      }
    }
    const T = 3.2;

    function hud(n, last, dx, ttl) {
      let ok = n === 8;
      panel(50, 742, 440, 179);
      text(ok ? 'MAX' : 'BREAK FREE', 270, 778, 24, ok ? mint : gold);
      for (let s of [-1, 1]) {
        let on = ok || s === (n % 2 ? 1 : -1);
        for (let i = 0; i < 2; i++)
          for (let j = -6; j <= 6; j++) box(260 + s * (91 + 34 * i + 21 - Math.abs(j) * 3), 813 + j * 4, 20, 4, on ? mint : '#564669');
      }
      let x = 270 + dx * 1.55;
      box(229, 838, 82, 10, '#775797');
      box(235, 838, 70, 3, '#d1bdeb');
      line(270, 839, x, 799, 16, ink);
      line(270, 839, x, 799, 10, '#bcb1e2');
      line(268, 839, x - 2, 799, 4, 'white');
      dot(x, 799, 20, ink);
      dot(x, 799, 17, '#aa204a');
      dot(x, 796, 14, '#ff4962');
      dot(x - 5, 790, 5, 'white');
      for (let i = 0; i < 8; i++) {
        box(84 + 47 * i, 863, 43, 19, '#847198');
        box(86 + 47 * i, 865, 39, 15, i < n ? mint : '#2d2346');
        if (i < n) box(87 + 47 * i, 865, 37, 3, ice)
      }
      box(84, 894, 372, 7, '#462641');
      box(84, 894, 372 * ttl, 7, ttl < .35 ? "#ff4558" : gold);
    }

    function web(x, y, a, n, age, burst) {
      let pop = e(burst / .58),
        shine = cl(1 - Math.abs(t - 2.36) / .65),
        w = 2 * pi / 12;
      c.save();
      c.globalAlpha = c.globalAlpha * Math.min(1, .54 + .38 * shine + .4 * e(age / .08)) * (1 - pop);

      function pt(i, j) {
        i = i % 12;
        const h = i * w + .06 * sin(i * 8),
          m = j / 6,
          R = 1 + .08 * sin(3 * i + .4) + .03 * cos(5 * i),
          rx = cos(h) * R,
          ry = sin(h) * R
        const sec = t + 2.48,
          delay = .09 * (1 - m) + .035 * rx
        const v = sec - delay - 4.59
        const air = 4.1 * sin(1.98 * sec - .9) + .9 * sin(3.1 * sec)
        const impulse = v < 0 ? Math.exp(-((v / .45) ** 2)) : cos(v * 7.55) * Math.exp(-1.75 * v * v)
        const vx = air + 14.1 * impulse
        const vy = 1.75 * sin(2.06 * sec + .52) + 5.5 * impulse
        const hold = e(age / .21),
          edge = 1 - .79 * m * m
        const jitter = fail > 0 && b < 0 ? sin(fail * 38 + 3 * m) * e(fail / .5) * (1.35 + 2 * e((fail - 2.16) / .44)) : 0
        const ring = age > 0 ? Math.exp(-age * 4) * sin(age * 22 - 3 * m) * 11 * e(age / .055) : 0
        const drag = 1 - hold * (1 - m) ** 2
        const tug = press.reduce((acc, s, k) => {
          const z = age - s - m * .09;
          return acc + (z < 0 ? 0 : (k % 2 ? 1 : -1) * Math.exp(-z * 6) * sin(z * 25) * 6)
        }, 0)
        const drift = pop * 168 + (n / 8) ** 3 * 7
        const X = mix(x, 270 + rx * 159, m) + rx * drift * (1 - m) + edge * (vx * drag + jitter * m + tug * m)
        const Y = mix(y, a + ry * 148, m) + ry * drift * (1 - m) + edge * (vy * drag + ring * m + jitter * rx * m)

        return [X, Y]
      }
      for (let i = 0; i < 12; i++) {
        let p = pt(i, 0),
          q = pt(i, 6),
          z = pt(i, 7.8);
        if (burst < 0 || pop < .99) {
          if ([0, 1, 4, 5, 6, 9, 10, 11].includes(i)) line(...q, ...anchor(i), 2, '#c3c3fa');
          c.beginPath();
          c.moveTo(...p);
          for (let r = 1; r <= 6; r++) c.lineTo(...pt(i, r));
          c.lineWidth = 3;
          c.strokeStyle = '#7468af';
          c.stroke();
          c.lineWidth = 1.45;
          c.strokeStyle = ice;
          c.stroke();
          for (let j = 1; j <= 6; j++) {
            if (j < 3 && n > 0 && ((i * 7 + j) % 12) < n) continue;
            let m = pt(i, j),
              b = pt(i + 1, j),
              u = (m[0] + b[0]) * .46 + x * .08,
              v = (m[1] + b[1]) * .46 + y * .08;
            c.beginPath();
            c.moveTo(...m);
            c.quadraticCurveTo(u, v, ...b);
            c.strokeStyle = '#7567aa';
            c.lineWidth = 3;
            c.stroke();
            c.strokeStyle = j % 2 ? '#eceaff' : '#b6ddff';
            c.lineWidth = 1.55;
            c.stroke();
            if ((j + i) % 4 === 0) dot(...m, 2.3, ice);
            let d = Math.abs(m[0] + m[1] * .26 - (t - 1.64) * 405);
            if (d < 26) star(...m, 13 * (1 - d / 26), mint)
          }
        }
      }
      c.restore()
    }

    function burstFX(x, y, age, count, distance) {
      if (age < 0 || age > .72) return;
      let u = age / .72;
      c.save();
      c.globalAlpha = 1 - u * u;
      for (let i = 0; i < count; i++) {
        let a = i * 2.4,
          r = (1 - (1 - u) ** 3) * distance * (.43 + .57 * sin(i * 15) ** 2) + 15,
          X = x + r * cos(a),
          Y = y + r * sin(a) + 60 * u * u;
        if (i % 3) line(X, Y, X + cos(a) * 19 * (1 - u), Y + sin(a) * 19 * (1 - u), 2, i % 2 ? mint : ice);
        else star(X, Y, 7 * (1 - u), i % 2 ? gold : ice)
      }
      c.restore()
    }

    const press = trap?.inputs || [],
      n = press.length,
      win = n === 8,
      last = n ? age - press[n - 1] : 100,
      dir = n % 2 ? -1 : 1,
      b = trap?.release < Infinity ? age - trap.release : -10,
      fail = win ? -10 : age - 5.22,
      sh = b < 0 ? 0 : 10 * Math.exp(-b * 8)
    if (!front) {
      if (b < .59) web(mix(270, x, e(age / .16)), a + (y - a) * e(age / .16) + 3 * sin(t * 4), a, n, age, b);
      return
    }
    c.save();

    if (age > 0 && b < 0)
      for (let k = 0; k < 8; k++) {
        let h = k * pi / 4,
          r = 1 - e((age - k * .033) / .2);
        if ((k < n && k % 2 === 0) || r >= 1) continue;
        let xx = x + cos(h) * 37,
          yy = y + sin(h) * 33;
        let X = mix(x - cos(h + .7) * 40, xx, r),
          Y = mix(y - sin(h + .7) * 32, yy, r);
        line(xx, yy, X, Y, 4, '#7663a9');
        line(xx, yy, X, Y, 2, ice)
      }
    burstFX(x, y, age, 20, 98);
    if (n && n < 8) burstFX(x + dir * 24, y, last, 9, 49);
    burstFX(x, y, b, 47, 191);

    if (fail > 0) {
      let approach = e((fail - .24) / 1.76),
        raise = e((fail - 2.15) / .45),
        snap = e((b + .19) / .19),
        ret = e((b - .48) / .96)
      const depth = (1 - approach) + ret
      const alpha = e((fail - .24) / .20) * (1 - e((b - 1.19) / .23))
      const size = 168 * (1.2 + 1.3 * depth + .30 * snap * (1 - ret))
      const sy = mix(210, y - 148, approach) - 38 * raise + 186 * snap - 50 * e((b - .1) / .37) - 374 * ret
      const sx = x + sin(fail * 5) * 26 * sin(pi * approach) + sin(22 * b) * 5 * sh / 10 + 16 * sin(pi * ret)
      let frame = b < -.54 ? [0, 1, 2, 1][Math.floor(t * 11) % 4] : b < -.04 ? 2 : b < .36 ? 0 : [0, 1, 2, 1][Math.floor(t * 10) % 4]
      if (alpha > 0) {
        c.save()
        c.globalAlpha = alpha
        const knot = sy - size * .32,
          top = 270 + sin(t * 2.6) * 14,
          spread = 14 + depth * 32
        for (let j = -3; j <= 3; j++) {
          const u = top + j * spread / 3,
            v = sx + j * 1.35
          c.globalAlpha = alpha * (j === 0 ? .83 : .34)
          line(u, 0, v, knot, j === 0 ? 3 : 1.6, j % 2 ? '#8fefff' : '#e4faff')
          for (let k = 0; k < 3; k++) {
            const m = (k / 3 + t * .91 + .021 * j) % 1
            line(mix(u, v, m), knot * m, mix(u, v, m + .055), knot * (m + .055), 2.5, ice)
          }
        }
        c.globalAlpha = alpha
        for (let j = 0; j < 3; j++) {
          let m = (j / 3 + t * .83) % 1;
          star(mix(top, sx, m), knot * m, 3 + depth * 3, ice)
        }
        c.imageSmoothingEnabled = true;
        c.imageSmoothingQuality = 'high'
        c.drawImage(spider, frame * 724, 0, 724, 724, Math.round(sx - size / 2), Math.round(sy - size / 2), Math.round(size), Math.round(size))
        if (b > -.54 && b < -.16) {
          for (let sign of [-1, 1]) star(sx + sign * size * .048, sy + size * .093, 10 + 6 * sin(t * 33), '#ff2450')
        }
        c.restore()
      }
      if (b >= 0 && b < .32) {
        c.globalAlpha = .32 * (1 - b / .32);
        box(-20, -20, 580, 1020, '#ff4158');
        c.globalAlpha = 1;
        for (let j = 0; j < 15; j++) {
          let ang = j * pi * 2 / 15,
            d = 24 + 198 * b;
          let rr = d + (1 - b / .32) * (j % 2 ? 33 : 60);
          line(x + cos(ang) * d, y + sin(ang) * d, x + cos(ang) * rr, y + sin(ang) * rr, 4, j % 2 ? '#fff4c6' : '#ff973d')
        }
      }
      if (b >= 0 && b < 1.1) {
        c.globalAlpha = 1 - e((b - .7) / .4);
        text('-1', Math.min(480, x + 81), y - 28 - 56 * b, 38, '#ff718c');
        c.globalAlpha = 1
      }
    }
    if (age > 0 && age < .63) text('SNARED!', 270, Math.max(100,y - 83), 30, '#ff90bc');
    c.restore();
    if (win && b < 1.35) text("ESCAPE!", 270, y - 115 - 75 * b, 46, mint);
    if (age >= .22 && fail < 0 && b < .8) hud(n, last, dx, cl(1 - (age - .22) / 5));

    if (fail >= 0 && fail < 1.35) {
      panel(116, 773, 308, 65);
      text("TIME UP!", 270, 817, 34, "#ff7491")
    }
    if (fail > 1.35 && b < -.17) {
      text("!", x + 74, y - 70 + sin(t * 18) * 5, 45, gold)
    }

  }

  function art(front) {
    if (!trap && cy < -225) return
    f.save()
    if (!trap) f.globalAlpha = .36 + .64 * smooth((clock - .75) / 3.8);
    trapArt(f, spider, clock - 2.48, trap, age, g.player.x, g.player.y, cy, dx, anchor, front)
    f.restore()
  }
  const zoomBuf = cv(540, 960)

  function finish(drawPilot) {
    if (!trap) return
    if (active) {
      f.save();
      f.fillStyle = 'rgba(6,5,22,' + (.27 * q(age * 4) * (1 - q((age - trap.release) * 3))) + ')';
      f.fillRect(0, 0, 540, 960);
      f.restore()
      if (!winRun && age > 5.46) {
        const h = q((age - 5.46) / 1.76),
          r = q((age - 8.53) / .96),
          depth = h * (1 - r),
          w = 355 - depth * 172
        f.save();
        f.globalAlpha = (.19 + depth * .43) * q((age - 5.46) * 5) * q((9.47 - age) * 3)
        f.filter = 'brightness(0) blur(' + (10 - 8 * depth) + 'px)'
        f.drawImage(spider, 724, 0, 724, 724, g.player.x - w / 2, g.player.y - 45 - 72 * depth - 35 * Math.sin(3 * age) * .1 + q((age - 7.86) * 5) * 123 - w * .34, w, w * .68)
        f.restore()
      }
      art(false);
      drawPilot()
    }
    art(true)
    if (!reducedMotion.matches && !winRun && age > 6 && age < 9.45) {
      const z = 1 + .085 * q((age - 6) / 1.3) * (1 - q((age - 8.35) / 1.08)),
        v = age < 8.05 ? 0 : 11 * Math.exp(-(age - 8.05) * 10)
      zoomBuf.getContext('2d').drawImage(field, 0, 0)
      f.drawImage(zoomBuf, 270 * (1 - z) + v * Math.sin(age * 103), 515 * (1 - z) + v * Math.cos(age * 133), 540 * z, 960 * z)
    }
  }

  let g, trap, age, dx, active, cy, bonus, winRun, covered

  function ground(game) {
    g = game;
    covered = false;
    clock = g.web.time - 410 / 60
    cy = SilkWeb.center(g);
    trap = g.web.struggle;
    active = !!trap
    age = trap?.age ?? -10;
    dx = trap?.dx ?? 0;
    winRun = trap?.inputs.length === 8;
    bonus = g.web.bonus == null ? -1 : g.web.bonus - 410 / 60
    trunk(f, g, true)
  }

  function foreground() {
    trunk(f, g, false);
    return covered
  }

  function overlay(drawPilot) {
    finish(drawPilot);
    reward();
    const result = g.web.escape;
    if (result && g.web.time - result.time < 1) {
      const dt = g.web.time - result.time;
      f.save();
      f.globalAlpha = q((1-dt)*3);
      f.textAlign = 'center';
      f.font = '46px THS VRAM';
      f.lineWidth = 4;
      f.strokeStyle = '#100a21';
      f.fillStyle = '#57fff4';
      const y = result.y - 115 - 75 * (dt + .35);
      f.strokeText('ESCAPE!', 270, y);
      f.fillText('ESCAPE!', 270, y);
      f.restore();
    }
  }
  return {
    ground,
    foreground,
    overlay
  }
}
