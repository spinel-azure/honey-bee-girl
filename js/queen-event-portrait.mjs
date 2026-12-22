function portraitTools(brush) {
  function smooth(v) {
    v = Math.min(1, Math.max(0, v));
    return v * v * (3 - 2 * v);
  }

  // Inverse-sample a padded copy of the original. Alpha-weighted interpolation
  // protects the ink outline where it meets the transparent background.
  function patch(x, y, w, h, weight, pad = 8) {
    const stride = w + 2 * pad;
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

  return { smooth, patch };
}

// The throne audience reuses the original Stage 1 queen sheets at 543 x 965.
// Keep the audience's blink frames and dialogue clock independent of the sway.
export function createQueenAudienceMotion(sheet, challenge) {
  const canvas = document.createElement('canvas');
  canvas.width = 543;
  canvas.height = 965;
  const brush = canvas.getContext('2d', { willReadFrequently: true });
  const { smooth, patch } = portraitTools(brush);
  function drawPose(eye) {
    brush.clearRect(0, 0, 543, 965);
    brush.drawImage(sheet, eye * 543, 0, 543, 965, 0, 0, 543, 965);
  }
  drawPose(0);
  // Pin the roots and stop the displacement in the gap above the curls.
  // The larger sample margin lets the free ends spring up without clipping.
  const left = patch(50, 0, 192, 178, (x,y) =>
    smooth((236-x)/152) * smooth((x-50)/15) * smooth(y/14) *
    smooth((Math.min(170, Math.max(86, 325-1.45*x))-y)/13), 44);
  const right = patch(326, 0, 185, 178, (x,y) =>
    smooth((x-327)/148) * smooth((510-x)/15) * smooth(y/14) *
    smooth((Math.min(170, Math.max(86, 1.5*x-508))-y)/13), 44);

  // Draw the tip back, spring upwards, then damp the small rebound.
  function twitch(t) {
    if (!(t > 0 && t < .48)) return 0;
    if (t < .06) return -.12 * smooth(t/.06);
    if (t < .18) return -.12 + 1.12 * smooth((t-.06)/.12);
    if (t < .37) return 1 - 1.09 * smooth((t-.18)/.19);
    return -.09 * (1 - smooth((t-.37)/.11));
  }
  const breathe = patch(186, 366, 301, 195, (x,y) =>
    Math.max(0, 1-((x-336)/150)**2-((y-462)/96)**2)**2);

  let previousFrame = -1, previousEye = 0;
  return (seconds, eye, sinceLineEnd) => {
    const frame = Math.floor(seconds * 60);
    if (frame === previousFrame && eye === previousEye) return canvas;
    if (previousEye !== eye) drawPose(eye);
    previousFrame = frame;
    previousEye = eye;
    const phase = 2 * Math.PI * frame / 60;
    const a = phase / (challenge ? 18.3/7 : 2.78) + .34;
    const b = phase / (challenge ? 18.3/5 : 3.43) + 1.9;
    const breath = phase / (challenge ? 18.3/8 : 2.4);
    const l = twitch(sinceLineEnd), r = twitch(sinceLineEnd - .016);
    left(3*Math.sin(a) - 4*l, 7*Math.sin(a+.36) - 30*l);
    right(3.6*Math.sin(b) + 4*r, 6.3*Math.sin(b-.31) - 30*r);
    breathe(0, 3.9*Math.sin(breath-.45)+.8*Math.sin(2*breath-.95));
    return canvas;
  };
}

// Vespa's sheets use different pixel sizes. Work in the game's 540 × 960 coordinates.
export function createVespaMotion(brush, defeated) {
  const { smooth, patch } = portraitTools(brush);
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
