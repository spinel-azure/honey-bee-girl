function createStreamBridge(backImage, deckImage, views) {
  const { WIDTH, HEIGHT } = HoneyBeeGame;
  const sourceWidth = 768, sourceHeight = 400;
  const scale = WIDTH / sourceWidth;
  const height = sourceHeight * scale;
  // Visible artwork bounds; the cached images retain their original aligned padding.
  const paintedTop = 54 * scale, paintedBottom = 328 * scale;
  function layer(image) {
    if (image.naturalWidth !== sourceWidth || image.naturalHeight !== sourceHeight) {
      throw new Error('Invalid stream bridge layer size');
    }
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = Math.ceil(height);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 0, 0, WIDTH, height);
    return canvas;
  }
  const back = layer(backImage), deck = layer(deckImage);
  let alpha;
  try {
    const pixels = deck.getContext('2d').getImageData(0, 0, WIDTH, deck.height).data;
    alpha = new Uint8Array(WIDTH * deck.height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3];
  } catch (error) {
    // Browsers can block pixel reads for PNGs loaded from file://.
    if (error.name !== 'SecurityError') throw error;
  }

  const viewFrame = (ctx, image, y, frame) => {
    const i = frame - 1;
    ctx.drawImage(image, i % 3 * sourceWidth, Math.floor(i / 3) * sourceHeight,
      sourceWidth, sourceHeight, 0, y, WIDTH, height);
  };
  return {
    scale,
    visibleAt(distance, passes) {
      for (const pass of passes) {
        const y = Math.round(pass.origin + distance);
        if (y + paintedTop >= HEIGHT || y + paintedBottom <= 0) continue;
        const approach = Math.max(0, Math.min(5, Math.round((y + 150 - 285) / 40)));
        const retreat = pass.farStart === null ? 0 : Math.min(4, Math.floor((distance - pass.farStart) / 39));
        return { y, frame: views ? Math.min(9, approach + retreat) : 0 };
      }
      return null;
    },
    drawBack(ctx, y, frame) {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 23, 24, .23)';
      ctx.beginPath();
      ctx.ellipse(WIDTH / 2, y + 265.5 * scale, 127, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (frame) viewFrame(ctx, views[0], y, frame);
      else ctx.drawImage(back, 0, y);
    },
    drawFront(ctx, y, frame) {
      if (frame) viewFrame(ctx, views[1], y, frame);
      else ctx.drawImage(deck, 0, y);
    },
    covers(x, y, top, frame) {
      const column = Math.round(x), row = Math.round(y) - top;
      if (frame) return column >= 34 * scale && column <= 734 * scale
        && row >= (frame >= 6 ? 193 : 132) * scale && row <= (frame >= 6 ? 339 : 328) * scale;
      if (!alpha) return column >= 31 * scale && column <= 737 * scale
        && row >= 118 * scale && row <= 263 * scale;
      return column >= 0 && column < WIDTH && row >= 0 && row < deck.height
        && alpha[row * WIDTH + column] >= 128;
    },
    guide(ctx, y) {
      // Projection markers from assets/stage02/bridge_layout.json.
      ctx.save();
      ctx.strokeStyle = '#b1ffef';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(224.26 * scale, y + 160.97 * scale, (543.74 - 224.26) * scale, (284.83 - 160.97) * scale);
      ctx.restore();
    },
  };
}
