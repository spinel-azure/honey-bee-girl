function createBlumeArt(flight) {
  const tau = Math.PI * 2;

  function blume(c, g, b, escape) {
    const t = escape ?? b.age;
    const beat = Math.floor(t * 60 + 1e-6) % 6;
    let frame = beat;
    if (escape != null) frame = t < 1.8 ? 6 + beat : t < 1.89 ? 12 : t < 1.98 ? 13 : t < 2.07 ? 14 : 15 + beat;
    const bob = escape == null ? 0 : 5 * Math.sin(t * Math.PI / .9) * Math.max(0, 1 - Math.max(0, t - 1.8) * 3);
    c.save();
    c.translate(b.x, b.y + bob);
    if (escape == null) c.rotate(.065 * Math.cos(.94 * t));
    c.drawImage(flight, frame % 7 * 224, Math.floor(frame / 7) * 336, 224, 336, -99, -146, 198, 297);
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
  return { blume, bullet };
}

function createGreenhouseArt(small, medium, vines, portrait, blume) {
  function enemy(c, g, e) {
    if (e.kind === 3) return blume(c, g, e, null);
    if (e.kind === 2) {
      const f = Math.floor(e.age * 20) % 80;
      const h = e.size * 246 / 344;
      c.drawImage(vines, f % 10 * 344, Math.floor(f / 10) * 246, 344, 246, e.x - e.size / 2, e.y - h / 2, e
        .size, h);
      return
    }
    const f = e.kind === 0 ? [0, 1, 2, 1][Math.floor(e.age * 16) % 4] : e.fire < .16 || e.fire > 1.71 ? 2 : e
      .fire < .34 || e.fire > 1.55 ? 1 : 0;
    const sheet = e.kind === 0 ? small : medium,
      cell = sheet.height;
    c.drawImage(sheet, f * cell, 0, cell, cell, e.x - e.size / 2, e.y - e.size / 2, e.size, e.size)
  }

  return { enemy, portrait };
}
