// The fog and the silk threads are scenery, never collision hazards.
function createSilkwoodLandscape(map, sheets, sizes) {
  const { WIDTH, HEIGHT } = HoneyBeeGame;
  function buffer(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  // Crossfade the tile ends once so the forest scrolls without a hard seam.
  const full = Math.round(WIDTH * map.height / map.width);
  const blend = 46;
  const tile = buffer(WIDTH, full - blend);
  const brush = tile.getContext('2d');
  brush.drawImage(map, 0, -blend, WIDTH, full);
  for (let i = 0; i < blend; i++) {
    brush.globalAlpha = i / (blend - 1);
    brush.drawImage(map, 0, i * map.height / full, map.width, map.height / full, 0, tile.height - blend + i, WIDTH, 1);
  }

  // Build a periodic cloud texture at low resolution. Only two blits per band in play.
  const mist = buffer(256, 256);
  const paint = mist.getContext('2d');
  const pixels = paint.createImageData(256, 256);
  const tau = Math.PI * 2;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = x * tau / 256, v = y * tau / 256;
      const fold = v + .21 * Math.sin(u + v) + .085 * Math.cos(3 * u - v);
      const wisps = Math.sin(3 * fold + u) + .6 * Math.sin(7 * fold - u)
        + .33 * Math.cos(13 * fold + 3 * u) + .14 * Math.cos(27 * fold - 6 * u);
      const opacity = Math.max(0, .58 + wisps * .46 + .21 * Math.cos(u - v));
      pixels.data.set([187, 220, 242, Math.round(126 * opacity)], (y * 256 + x) * 4);
    }
  }
  paint.putImageData(pixels, 0, 0);

  const frames = sheets.map((sheet, kind) => {
    const w = sheet.width / 3, h = sheet.height, size = sizes[kind];
    const height = Math.round(size * h / w);
    return Array.from({ length: 3 }, (_, i) => {
      const cell = buffer(size, size);
      const pen = cell.getContext('2d');
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(sheet, i * w, 0, w, h, 0, Math.round((size - height) / 2), size, height);
      return cell;
    });
  });
  const rates = [12, 7, 5];
  const cycle = [0, 1, 2, 1];
  function frame(kind, age, phase = 0) {
    return frames[kind][cycle[Math.floor(age * rates[kind] + phase) % 4]];
  }

  function draw(ctx, game) {
    const t = game.environmentTime;
    const offset = Math.round(t * 85) % tile.height;
    for (let y = offset - tile.height; y < HEIGHT; y += tile.height) ctx.drawImage(tile, 0, y);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    // Low contrast, counter-drifting layers. The midboss gets a clearer field.
    const fade = Math.min(1, Math.max(0, (t - 38) / 3));
    ctx.globalAlpha = .25 - .1 * fade;
    const y = Math.floor(t * 37) % 1024;
    const x = Math.round(93 * Math.sin(t * .16)) - 105;
    ctx.drawImage(mist, x, y - 1024, 750, 1024);
    ctx.drawImage(mist, x, y, 750, 1024);
    ctx.globalAlpha = .15 - .05 * fade;
    ctx.drawImage(mist, -150 - Math.round(122 * Math.sin(t * .21)), -90 + 65 * Math.sin(t * .34), 840, 1150);
    ctx.restore();
    ctx.save();
    ctx.lineWidth = 1.5;
    for (const enemy of game.enemies) {
      if (enemy.kind === 1) drawThread(ctx, enemy);
    }
    ctx.restore();
  }

  function drawThread(ctx, e) {
    const age = e.dropAge ?? -1;
    if (age > .28) return;
    const [x, y] = e.snap || [e.x, e.y];
    const t = Math.max(0, age);
    const length = (y - 31) * (1 - t / .28);
    ctx.save();
    ctx.strokeStyle = age > -.21 ? '#ecffff' : '#c2dff5ae';
    ctx.lineWidth = age > -.21 ? 2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(e.anchor ?? e.base, 0);
    ctx.quadraticCurveTo(x + t * 90, length * .72, x - 13 * Math.sin(t * 24), length);
    ctx.stroke();
    if (e.snap) {
      ctx.translate(x, y - 33);
      ctx.globalAlpha = 1 - t / .28;
      for (let j = 0; j < 7; j++) {
        ctx.rotate(.898);
        ctx.fillStyle = j % 2 ? '#ffda69' : 'white';
        ctx.fillRect(4 + 106 * t, -1, 13, 3);
      }
    }
    ctx.restore();
  }

  function spiderPose(ctx, e) {
    ctx.rotate(-e.turn);
    ctx.scale(1, 1 - .18 * Math.exp(-e.run * 18) + .037 * Math.sin(e.run * 55));
  }

  function spiderShadow(ctx, e, mask) {
    const height = 1 - Math.min(1, Math.max(0, (e.dropAge ?? 0) / .38)) ** 2;
    const size = 74 + 9 * height;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = .51 - .17 * height;
    ctx.translate(Math.round(e.x + 4 + 12 * height), Math.round(e.y + 10 + 110 * height));
    ctx.transform(1, 0, .1 + .11 * height, .76 - .21 * height, 0, 0);
    if (e.land) spiderPose(ctx, e);
    ctx.drawImage(mask, -size / 2, -size / 2, size, size);
    ctx.restore();
    if (!e.land) return;

    ctx.save();
    const t = e.run;
    if (t < .4) {
      ctx.globalAlpha = 1 - t / .4;
      for (let j = 0; j < 14; j++) {
        ctx.fillStyle = ['#c6ad65', '#869244', '#efd7a4'][j % 3];
        ctx.fillRect(e.land[0] + Math.cos(j * 2.4) * (23 + t * 98),
          e.land[1] + 17 + Math.sin(j * 2.4) * t * 61 - 26 * Math.sin(7 * t), 6, 3);
      }
    }
    e.path.forEach(([x, y], j) => {
      ctx.globalAlpha = .64 - j * .05;
      ctx.fillStyle = j % 3 ? '#b8a778' : '#90a565';
      ctx.fillRect(x + (j % 2 ? 1 : -1) * (24 + j * 1.65), y + 8 + 6 * Math.sin(t * 41 + j), 4, 3);
    });
    ctx.restore();
  }

  return { draw, frame, frames, spiderShadow, spiderPose };
}
