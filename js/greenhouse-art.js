function createBlumeArt(flight) {
  const tau = Math.PI * 2;

  // Escape frames already lack the screen-left blade. Use the intact atlas
  // frame for the fragments, in its original 224 x 336 coordinates.
  function shatterBlade(c, t) {
    c.save();
    c.translate(-99, -146);
    c.scale(198 / 224, 297 / 336);
    if (t < 0) {
      c.globalAlpha = Math.min(1, (t + .22) * 9);
      c.strokeStyle = '#fff9a2';
      c.shadowColor = '#ff3864';
      c.shadowBlur = 5;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(47, 187);
      c.lineTo(56, 191);
      c.lineTo(46, 195);
      c.lineTo(51, 201);
      c.lineTo(41, 205);
      c.stroke();
    } else {
      c.globalAlpha = Math.min(1, (.85 - t) * 3);
      for (let i = 0; i < 6; i++) {
        const x = [51, 46, 44, 44, 45, 48][i], y = 190 + 10 * i;
        c.save();
        c.translate(x - (42 + (i * 37) % 98) * t, y + (i * 35 - 165) * t + 420 * t * t);
        c.rotate((i % 2 ? -1 : 1) * (6 + i) * t);
        c.drawImage(flight, x - 9, y - 5, 18, 10, -9, -5, 18, 10);
        c.restore();
      }
      for (let i = 0; i < 18; i++) {
        const f = t / (.32 + i % 4 * .09);
        if (f >= 1) continue;
        const angle = i * 2.4, r = (65 + i % 5 * 12) * f, size = 6 * (1 - f);
        c.fillStyle = ['#fff5b5', '#ff80bd', '#ffcf52'][i % 3];
        c.fillRect(47 + r * Math.cos(angle), 200 + r * Math.sin(angle) + 50 * f * f, size, size);
      }
      if (t < .14) {
        c.globalAlpha = 1 - t / .14;
        c.fillStyle = '#fff7bd';
        c.fillRect(12, 197, 70, 5);
        c.fillRect(45, 165, 5, 70);
      }
    }
    c.restore();
  }

  function blume(c, g, b, escape) {
    const t = g.blumeExit && escape >= 1.29
      ? (escape < 1.7 ? 1.8 + (escape - 1.29) * .66 : 2.07 + escape - 1.7)
      : escape ?? b.age;
    const beat = Math.floor(t * 60 + 1e-6) % 6;
    let frame = beat;
    if (escape != null) frame = t < 1.8 ? 6 + beat : t < 1.89 ? 12 : t < 1.98 ? 13 : t < 2.07 ? 14 : 15 + beat;
    const impact = escape != null && b.shatterAt != null ? t - b.shatterAt : Infinity;
    if (impact < 0) frame = beat;
    const bob = escape == null ? 0 : 5 * Math.sin(t * Math.PI / .9) * Math.max(0, 1 - Math.max(0, t - 1.8) * 3);
    c.save();
    c.translate(b.x, b.y + bob);
    c.scale(GreenhouseStage.blumeScale, GreenhouseStage.blumeScale);
    if (escape == null) c.rotate(.065 * Math.cos(.94 * t));
    c.drawImage(flight, frame % 7 * 224, Math.floor(frame / 7) * 336, 224, 336, -99, -146, 198, 297);
    if (impact < .85) shatterBlade(c, impact);
    c.restore();
    if (escape != null) return;
    for (const p of g.cues) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.a);
      c.strokeStyle = '#ffda87';
      c.lineWidth = 1.6;
      c.setLineDash([9, 7]);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(920, 0);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = '#fff4b4';
      c.rotate(5 * t);
      c.fillRect(-20, -2, 40, 4);
      c.fillRect(-2, -20, 4, 40);
      c.restore()
    }
    for (const p of g.slashes) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.a);
      c.globalAlpha = (p.end - g.tick) / 19;
      c.lineWidth = 6;
      c.strokeStyle = '#fff5a8';
      c.shadowBlur = 12;
      c.shadowColor = '#ff3081';
      c.beginPath();
      c.arc(-40, 0, 90, -1.3, 1.3);
      c.stroke();
      c.restore()
    }

  }

  function bullet(c, p) {
    c.save();
    c.translate(p.x, p.y);
    c.rotate(Math.atan2(p.vy, p.vx));
    c.lineJoin = 'round';
    c.lineWidth = 2;
    c.strokeStyle = '#37092c';
    if (p.flower === 2) {
      c.beginPath();
      c.moveTo(-10, -23);
      c.quadraticCurveTo(28, 0, -10, 23);
      c.quadraticCurveTo(7, 0, -10, -23);
      c.fillStyle = '#ff4084';
      c.fill();
      c.stroke();
      c.strokeStyle = '#fff5dc';
      c.beginPath();
      c.moveTo(-8, -20);
      c.quadraticCurveTo(24, 0, -8, 20);
      c.stroke()
    } else {
      c.beginPath();
      c.moveTo(-11, 0);
      c.bezierCurveTo(-2, -11, 12, -9, 7, 0);
      c.bezierCurveTo(12, 9, -2, 11, -11, 0);
      c.fillStyle = p.flower ? '#ff3888' : '#ffa62b';
      c.fill();
      c.stroke();
      c.fillStyle = '#fffad7';
      c.beginPath();
      c.ellipse(0, 0, 4, 2.8, 0, 0, tau);
      c.fill()
    }
    c.restore()
  }
  // Derive petals from the exit clock to keep the burst stable across pauses.
  const petals = Array.from({ length: 117 }, (_, j) => {
    const random = n => {
      const x = Math.sin((j + n) * 345.3343) * 43758.5453 % 1 + .5;
      return x - Math.floor(x);
    };
    const soft = j < 22;
    return {
      soft, angle: random(5) * 6.283,
      delay: soft ? -1.53 + random(4) * 1.35 : random(41) * .23,
      speed: soft ? 50 + random(3) * 70 : 185 + random(6) * 520,
      life: soft ? 1.36 : 1.08 + random(8) * .79,
      size: (soft ? 5 : 6) + random(34) * 7,
      spin: 2 + random(2) * 7,
      color: ['#ff479b', '#ff99c9', '#fccee4', '#ff6084', '#ffdbad'][j % 5],
    };
  });

  function farewell(c, game) {
    const r = game.escapeTime - game.blumeExit.launch;
    if (r < -1.53) return;
    const baseY = game.escapeStartY;
    if (r >= 0 && r < .36) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = .7 * (1 - r / .36) ** 2;
      const glow = c.createRadialGradient(270, baseY, 0, 270, baseY, 170);
      glow.addColorStop(0, '#ffefdc');
      glow.addColorStop(.25, '#ff6497');
      glow.addColorStop(1, '#ff309000');
      c.fillStyle = glow;
      c.fillRect(0, 0, 540, 960);
      c.restore();
    }
    for (let j = 0; j < petals.length; j++) {
      const p = petals[j];
      const d = r - p.delay;
      if (d < 0 || d > p.life) continue;
      const dist = p.speed * (1 - Math.exp(-d * 2.75)) / 2.75;
      const x = 270 + ((p.soft ? 75 : 16) + dist) * Math.cos(p.angle) + 18 * Math.sin(d * 5 + j) + d * 22;
      const y = baseY - (p.soft ? 0 : p.delay * 580) + dist * Math.sin(p.angle)
        + 100 * d * d + 13 * Math.sin(d * 4 + j);
      c.save();
      c.translate(Math.round(x), Math.round(y));
      c.rotate(p.angle + d * p.spin);
      c.scale(p.size * (.24 + .76 * Math.abs(Math.cos(p.angle + d * 6))), p.size);
      c.globalAlpha = Math.min(1, (p.life - d) * 3, d * 21);
      c.fillStyle = p.color;
      c.beginPath();
      c.moveTo(0, 1);
      c.bezierCurveTo(-.36, .5, -1.02, -.67, -.24, -.95);
      c.lineTo(0, -.67);
      c.lineTo(.27, -1);
      c.bezierCurveTo(.91, -.88, .62, .38, 0, 1);
      c.fill();
      c.fillStyle = '#fff6eb';
      c.globalAlpha *= .71;
      c.beginPath();
      c.moveTo(-.24, -.95);
      c.quadraticCurveTo(-.95, -.52, 0, 1);
      c.fill();
      c.restore();
    }
  }

  return { blume, bullet, farewell };
}

function createGreenhouseArt(small, medium, vines, blume) {
  function enemy(c, g, e) {
    if (e.kind === 3) return blume(c, g, e, null);
    if (e.kind === 2) return vines.body(c, e);
    const f = e.kind === 0 ? [0, 1, 2, 1][Math.floor(e.age * 16) % 4] : e.fire < .16 || e.fire > 1.71 ? 2 : e
      .fire < .34 || e.fire > 1.55 ? 1 : 0;
    const sheet = e.kind === 0 ? small : medium,
      cell = sheet.height;
    c.drawImage(sheet, f * cell, 0, cell, cell, e.x - e.size / 2, e.y - e.size / 2, e.size, e.size)
  }

  return { enemy, ...vines };
}
