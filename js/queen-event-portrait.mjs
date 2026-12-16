// The sheets use different pixel sizes. Work in the game's 540 × 960 coordinates.
export function createVespaMotion(brush, defeated) {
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

  const zone = (cx, cy, rx, ry) => (x, y) =>
    smooth((1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2) * 1.5);
  // Flex only the free ends above the curls. The roots stay fixed at the crown.
  const tip = (x, y) => smooth((defeated ? 221-x : 209-x)/150) *
    smooth(((defeated ? 143 : 138) - .49 * (x - 45) - y) / 22);
  const leftAntenna = patch(25, 0, 201, 145, tip);
  const rightAntenna = patch(314, 0, 201, 145, (x,y) => tip(540-x, y));
  const breathe = defeated
    ? patch(229, 422, 168, 222, zone(313,533,84,110))
    : patch(244, 386, 263, 225, zone(375,498,131,112));
  // Follow the ink contours, fading the displacement over seven pixels outside
  // each glove. Build the masks once, keeping curls and torso out of the tremor.
  function glove(x, y, w, h, outline, weight) {
    const mask = document.createElement('canvas');
    mask.width = w;
    mask.height = h;
    const pen = mask.getContext('2d');
    pen.translate(-x, -y);
    pen.lineJoin = 'round';
    const path = new Path2D(outline);
    for (let r = 7; r >= 1; r--) {
      pen.lineWidth = r * 2;
      const shade = Math.round(255 * smooth((8 - r) / 7));
      pen.strokeStyle = 'rgb(' + shade + ',' + shade + ',' + shade + ')';
      pen.stroke(path);
    }
    pen.fillStyle = '#fff';
    pen.fill(path);
    const pixels = pen.getImageData(0, 0, w, h).data;
    return patch(x, y, w, h, (px, py) =>
      weight(px, py) * pixels[4 * ((py - y) * w + px - x)] / 255);
  }

  const palm = zone(148,423,80,101);
  const finger = defeated && glove(47, 280, 182, 244,
    'M76 318 Q82 295 103 308 L151 347 L179 360 L210 396 Q232 430 205 466 ' +
    'Q188 498 149 497 Q116 497 96 464 Q90 450 101 427 L110 406 Q110 388 128 379 ' +
    'L95 358 Q73 343 76 318 Z', (x,y) => {
    // Distance to the diagonal from fingertip to first knuckle.
    const u = Math.max(0, Math.min(1, ((x-95)*67 + (y-323)*62) / (67**2 + 62**2)));
    const distance = Math.hypot(x-95-u*67, y-323-u*62);
    return Math.max(palm(x,y), smooth((42-distance)/20) * (1.4-.4*u));
  });
  const fist = defeated && glove(397, 374, 122, 169,
    'M407 443 L411 419 Q413 408 426 410 Q430 393 442 398 L476 411 ' +
    'Q489 416 489 451 L492 504 Q482 518 456 516 L434 487 L422 453 Z',
    zone(458,458,61,84));
  let previous = -1;
  return (time, laugh) => {
    const frame = Math.floor(time * 30);
    if (frame === previous) return;
    previous = frame;
    const t = frame / 30, phase = Math.PI * 2 * t;
    const sway = phase / (defeated ? 1.48 : 2.45);
    leftAntenna(2.8 * Math.sin(sway), 6 * Math.sin(sway + .4));
    rightAntenna(3.1 * Math.sin(sway * .91 + 1.2), 6 * Math.sin(sway * .91 + 2.35));
    breathe(0, 3.5 * Math.sin(phase / 2.2) + .7 * Math.sin(phase / 1.1) - 3 * laugh);
    if (defeated) {
      const tension = 1.6 + .65 * Math.sin(phase * 1.3);
      finger(tension * Math.sin(phase * 7.2), 1.35 * tension * Math.sin(phase * 6.8 + .4));
      fist(-tension * Math.sin(phase * 6.9), tension * Math.cos(phase * 7.6));
    }
  };
}
