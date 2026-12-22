const GlassRainArt = (() => {
  const pi = Math.PI,
    clamp = x => Math.max(0, Math.min(1, x))

  function poly(c, points, color, stroke) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.closePath()
    c.fillStyle = color;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 1.6;
      c.stroke()
    }
  }

  function glint(c, x, y, r) {
    c.save();
    c.translate(x, y);
    c.scale(r, r)
    poly(c, [
      [0, -1],
      [.13, -.15],
      [.79, 0],
      [.13, .12],
      [0, 1],
      [-.13, .12],
      [-.79, 0],
      [-.13, -.15]
    ], '#fffef3');
    c.restore()
  }

  function impact(c, {
    t: u,
    groundX,
    groundY,
    puffs,
    dust
  }) {
    let a = u - 1.3;
    if (a < 0 || a > .93) return
    c.save()
    for (let j = 0; j < 2; j++) {
      let z = clamp((a - .07 * j) / .44);
      if (!z) continue
      c.globalAlpha = (1 - z) ** 1.4;
      c.strokeStyle = j ? '#ffb16b' : '#ffedb8';
      c.lineWidth = 11 - 8 * z
      c.beginPath();
      c.ellipse(groundX, groundY, 70 + 350 * z, 15 + 105 * z, 0, 0, pi * 2);
      c.stroke()
    }
    for (const d of puffs) {
      const z = clamp(a / d.life),
        x = d.x + d.vx * a,
        y = d.y + d.vy * a,
        r = d.r * (.6 + z * 1.3)
      c.globalAlpha = .81 * (1 - z);
      c.fillStyle = '#986566';
      c.beginPath();
      c.ellipse(x, y, r, r * .78, 0, 0, pi * 2);
      c.fill()
      c.fillStyle = '#efbf85';
      c.beginPath();
      c.ellipse(x - 3, y - r * .27, r * .89, r * .56, 0, 0, pi * 2);
      c.fill()
    }
    for (const d of dust) {
      c.globalAlpha = 1 - clamp(a / d.life);
      c.fillStyle = d.r > 6 ? '#ffeda3' : '#bc8675';
      c.fillRect(d.x + d.vx * a, d.y + d.vy * a + 280 * a * a, d.r, d.r)
    }
    c.restore()
  }

  function rain(c, {
    t: u,
    shards,
    debris
  }) {
    c.save()
    if (u > 1.5 && u < 2.38) {
      let a = clamp((u - 1.5) / .3) * (1 - clamp((u - 1.8) / .58))
      const grad = c.createLinearGradient(0, 64, 0, 285);
      grad.addColorStop(0, '#b1ebff');
      grad.addColorStop(1, '#988dff00')
      c.globalAlpha = a * .52;
      c.fillStyle = grad;
      c.fillRect(0, 64, 540, 240);
      c.globalAlpha = a
      for (let j = 0; j < 13; j++) glint(c, 22 + j * 42, 89 + 29 * Math.sin(46 * j), 5 + 4 * Math.sin(12 * j +
        (u + 1.4) * 26))
    }
    c.globalAlpha = 1
    for (const s of shards) {
      const {
        x,
        y,
        r
      } = s;
      let shimmer = Math.cos(s.age * 8 + s.flip)
      c.save();
      c.translate(x, y);
      c.rotate(s.a);
      c.scale(.58 + .42 * Math.abs(shimmer), 1)
      c.shadowColor = s.hue ? '#9062ff' : '#60defa';
      c.shadowBlur = 6
      const A = [-.75 * r, -.64 * r],
        B = [.67 * r, -1.04 * r],
        C = [.35 * r, .26 * r],
        D = [-.26 * r, 1.26 * r],
        M = [-.17 * r, -.35 * r]
      poly(c, [A, B, C, D], s.hue ? '#9265efc9' : '#31bacac9', '#f6ffff');
      c.shadowBlur = 0
      poly(c, [A, B, M], s.hue ? '#f7d7ff' : '#c2ffff');
      poly(c, [B, C, D, M], s.hue ? '#d9b4ffab' : '#8aefffba');
      poly(c, [A, M, D], '#ffffff62')
      if (shimmer > .72) glint(c, ...B, 4 + 44 * (shimmer - .72));
      c.restore()
    }
    for (const d of debris) {
      c.globalAlpha = 1 - d.age / d.life;
      c.save();
      c.translate(d.x, d.y);
      c.rotate(d.a + d.age * 12);
      poly(c, [
        [0, -d.r * 1.5],
        [d.r, 0],
        [-d.r, d.r]
      ], d.r > 3 ? '#efffff' : '#8cdeff');
      c.restore()
    }
    c.restore()
  }

  function shake(c, slam) {
    const a = slam.t - 1.3
    if (a < 0 || a > .64) return
    const v = (1 - a / .64) ** 2
    c.translate(Math.round(v * (-12 + 10 * Math.sin(91 * a))), Math.round(v * (-14 + 13 * Math.cos(76 * a))))
    c.scale(1 + 24 * v / 540, 1 + 28 * v / 960)
  }

  function flash(c, slam) {
    const a = slam.t - 1.3
    if (a >= 0 && a < .12) {
      c.save()
      c.fillStyle = 'rgba(255,234,169,' + .55 * (1 - a / .12) + ')'
      c.fillRect(0, 0, 540, 960)
      c.restore()
    }
  }
  return {
    impact,
    rain,
    shake,
    flash
  }
})();
