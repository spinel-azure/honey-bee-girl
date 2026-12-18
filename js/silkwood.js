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
      if (enemy.kind !== 1 || enemy.age >= 4.8) continue;
      ctx.strokeStyle = 'rgba(208,241,255,' + Math.min(.63, (4.8 - enemy.age) * 2) + ')';
      ctx.beginPath();
      ctx.moveTo(enemy.base, 0);
      ctx.lineTo(enemy.x, enemy.y - 24);
      ctx.stroke();
    }
    ctx.restore();
  }
  return { draw, frame, frames };
}
