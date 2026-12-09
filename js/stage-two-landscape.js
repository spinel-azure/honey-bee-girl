function createStreamLandscape(tile, treeSheet) {
  const { WIDTH, HEIGHT, STREAM_TILE_HEIGHT: tileHeight, STREAM_PATTERN_HEIGHT: period } = HoneyBeeGame;
  const banks = [ // y, inside left shore, inside right shore
    [0, 91, 450], [75, 120, 423], [140, 96, 450], [216, 80, 402],
    [300, 120, 434], [374, 108, 425], [456, 104, 479], [531, 110, 444],
    [605, 86, 409], [690, 130, 435], [765, 105, 409], [842, 90, 438],
    [915, 115, 429], [tileHeight, 91, 450],
  ];
  const water = new Path2D();
  water.moveTo(banks[0][1], banks[0][0]);
  for (const [y, left] of banks) water.lineTo(left, y);
  for (let i = banks.length - 1; i >= 0; i--) water.lineTo(banks[i][2], banks[i][0]);
  water.closePath();
  const lines = [
    [184, 47], [350, 111], [274, 186], [152, 245], [318, 325], [239, 411],
    [389, 489], [136, 555], [316, 638], [209, 712], [378, 800], [248, 882],
  ];
  const ripples = [[97, 144], [402, 377], [107, 694], [437, 898]];
  const trees = [[0, 296, 1], [1, 1016, .92], [1, 1698, 1.05], [0, 2460, .95]];
  const crops = [[0, 300, 355, 480], [579, 845, 362, 454]];
  const sprites = crops.map(([x, y, w, h]) => {
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d").drawImage(treeSheet, x, y, w, h, 0, 0, w, h);
    return canvas;
  });
  const lowMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const fraction = n => n - Math.floor(n);

  function drawWater(ctx, y, time) {
    ctx.save();
    ctx.translate(0, y);
    ctx.clip(water);
    ctx.strokeStyle = "#88dfd0";
    ctx.lineWidth = 2;
    for (let i = 0; i < lines.length; i++) {
      const [x, origin] = lines[i];
      const phase = fraction(time / (3.1 + i % 3 * .3) + i * .37);
      const py = Math.round(origin + phase * 47);
      if (py + y < -6 || py + y > HEIGHT) continue;
      const width = 10 + i % 4 * 3;
      ctx.globalAlpha = .14 * Math.sin(Math.PI * phase);
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + width - 5, py);
      ctx.lineTo(x + width, py + 2);
      ctx.stroke();
    }
    for (let i = 0; i < ripples.length; i++) {
      const [x, py] = ripples[i];
      if (py + y < -8 || py + y > HEIGHT + 8) continue;
      const phase = fraction(time / (2.2 + i * .2) + i * .31);
      ctx.globalAlpha = .15 * Math.sin(Math.PI * phase);
      ctx.beginPath();
      ctx.ellipse(x, py, 7 + phase * 8, 2 + phase * 3, 0, .08, Math.PI - .08);
      ctx.stroke();
    }
    ctx.restore();
  }

  return function drawStream(ctx, scroll, time) {
    ctx.imageSmoothingEnabled = false;
    const offset = Math.round(scroll % tileHeight);
    for (let y = offset - tileHeight; y < HEIGHT; y += tileHeight) ctx.drawImage(tile, 0, y);
    if (!lowMotion.matches) {
      for (let y = offset - tileHeight; y < HEIGHT; y += tileHeight) drawWater(ctx, y, time);
    }
    for (const [side, origin, scale] of trees) {
      const sprite = sprites[side];
      const width = Math.round(sprite.width * .43 * scale);
      const height = Math.round(sprite.height * .43 * scale);
      // The clipped edges stay on the outer edge of the screen at every scale.
      const x = side === 0 ? 0 : WIDTH - width;
      const root = Math.round((origin + scroll) % period);
      for (let y = root - period; y - height < HEIGHT; y += period) {
        if (y > 0) ctx.drawImage(sprite, x, y - height, width, height);
      }
    }
  };
}
