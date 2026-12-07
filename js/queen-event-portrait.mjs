// Before the Queen encounter: await createQueenEventPortrait() once.
// In the scene's existing render loop: portrait.draw(ctx, elapsedSeconds, x, y, height).
// The caller owns the backdrop, fade, timer, and transition to combat.
export async function createQueenEventPortrait() {
  const sheet = new Image();
  sheet.src = new URL('../assets/images/avif/queen_portrait_01.avif', import.meta.url).href;
  await sheet.decode();
  const width = 543, height = 965;
  if (sheet.naturalWidth !== 3 * width || sheet.naturalHeight !== height) {
    throw new Error('Expected three 543 × 965 Queen portrait frames');
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const brush = canvas.getContext('2d');
  brush.drawImage(sheet, 0, 0, width, height, 0, 0, width, height);

  function smooth(v) {
    v = Math.min(1, Math.max(0, v));
    return v * v * (3 - 2 * v);
  }

  // Inverse-sample a padded copy of the original. Alpha-weighted interpolation
  // protects the ink outline where it meets the transparent background.
  function patch(x, y, w, h, weight) {
    const pad = 8, stride = w + 2 * pad;
    const src = brush.getImageData(x - pad, y - pad, stride, h + 2 * pad).data;
    const dest = brush.getImageData(x, y, w, h);
    const offsets = [], weights = [], bases = [];
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const f = weight(x + i, y + j);
        if (f <= 0) continue;
        offsets.push((j * w + i) * 4);
        weights.push(f);
        bases.push((j + pad) * stride + i + pad);
      }
    }
    return (dx, dy) => {
      const out = dest.data;
      for (let i = 0; i < offsets.length; i++) {
        const sx = -dx * weights[i], sy = -dy * weights[i];
        const u = Math.floor(sx), v = Math.floor(sy);
        const fx = sx - u, fy = sy - v;
        const j = (bases[i] + u + v * stride) * 4, k = j + stride * 4;
        const a = src[j+3]*(1-fx)*(1-fy), b = src[j+7]*fx*(1-fy);
        const c = src[k+3]*(1-fx)*fy, d = src[k+7]*fx*fy;
        const alpha = a+b+c+d, p = offsets[i];
        out[p+3] = alpha;
        if (alpha > 0) {
          for (let ch = 0; ch < 3; ch++)
            out[p+ch] = (a*src[j+ch]+b*src[j+4+ch]+c*src[k+ch]+d*src[k+4+ch])/alpha;
        }
      }
      brush.putImageData(dest, x, y);
    };
  }

  const tipWeight = (x, y) => smooth((178-y)/32) * smooth(y/16) *
    smooth((x-50)/20) * smooth((510-x)/20);
  const left = patch(50, 0, 192, 178, (x,y) => tipWeight(x,y)*smooth((240-x)/154));
  const right = patch(326, 0, 185, 178, (x,y) => tipWeight(x,y)*smooth((x-327)/148));
  const breathe = patch(186, 366, 301, 195, (x,y) =>
    Math.max(0, 1-((x-336)/150)**2-((y-462)/96)**2)**2);
  const blinks = [.9, 2.68, 2.99, 4.94];
  let previousFrame = -1;
  return {
    width, height,
    draw(ctx, elapsedSeconds, x = 0, y = 0, displayHeight = height) {
      const frame = Math.floor(Math.max(0, elapsedSeconds) * 30);
      if (frame !== previousFrame) {
        previousFrame = frame;
        const t = frame / 30, tau = 2 * Math.PI;
        const a = tau*t/2.78+.34, b = tau*t/3.43+1.9, phase = tau*t/2.4;
        left(3*Math.sin(a), 7*Math.sin(a+.36));
        right(3.6*Math.sin(b), 6.3*Math.sin(b-.31));
        breathe(0, 3.9*Math.sin(phase-.45)+.8*Math.sin(2*phase-.95));
        let eye = 0;
        for (const start of blinks) {
          const dt = t % 6.1 - start;
          if (dt >= -1e-8 && dt < .18) eye = dt < .04 || dt >= .12 ? 1 : 2;
        }
        brush.clearRect(227,155,148,72);
        brush.drawImage(sheet, eye*width+227,155,148,72,227,155,148,72);
      }
      ctx.drawImage(canvas, x, y, displayHeight * width / height, displayHeight);
    }
  };
}
