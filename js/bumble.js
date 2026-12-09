const HoneyBeeBumble = (() => {
  const tau = 2 * Math.PI;
  // Cropped layers retain their origins and pivots from the Studio Canvas 2D reference.
  const layers = [
    ['body_under', 305, 270],
    ['wing_left', 285, 88, 332, 306],
    ['wing_right', 340, 173, 339, 319],
    ['antenna_left', 75, 91, 177, 207],
    ['antenna_right', 208, 73, 256, 207],
    ['body', 76, 189],
  ];
  let shared;

  function loadImage(name) {
    const image = new Image();
    image.src = './assets/bumble/' + name + '.png';
    return image.decode().then(() => image);
  }

  function load() {
    shared ??= Promise.all([
      Promise.all(layers.map(([name]) => loadImage(name))).catch(() => null),
      loadImage('bumble_icon').catch(() => null),
    ]).then(([images, still]) => {
      function part(ctx, index, angle, height = 1) {
        const [, left, top, x, y] = layers[index];
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(1, height);
        ctx.drawImage(images[index], left - x, top - y);
        ctx.restore();
      }

      return {
        animated: !!images,
        draw(ctx, { x, y, size, time = 0, phase = 0, flapHz = 7, antennaHz = 2,
                    hover = true, hoverAmplitude = .02, antennaKick = 0, alpha = 1, flipX = false }) {
          if ((!images && !still) || size <= 0 || alpha <= 0) return;
          const t = time + phase;
          const float = hover ? Math.round(size * hoverAmplitude * Math.sin(tau * t / 1.6)) : 0;
          ctx.save();
          ctx.translate(Math.round(x), Math.round(y) + float);
          if (flipX) ctx.scale(-1, 1);
          ctx.globalAlpha *= Math.min(1, alpha);
          ctx.imageSmoothingEnabled = false;
          if (images) {
            const scale = size / 500;
            ctx.scale(scale, scale);
            ctx.translate(-325, -313);
            const wing = Math.sin(tau * flapHz * t);
            const near = Math.sin(tau * flapHz * t + .5);
            ctx.drawImage(images[0], 305, 270);
            part(ctx, 1, -.15 * wing, .82 + .18 * wing);
            part(ctx, 2, .14 * near, .82 + .18 * near);
            part(ctx, 3, .10 * Math.sin(tau * antennaHz * t) + antennaKick);
            part(ctx, 4, .085 * Math.sin(tau * antennaHz * t + .85) - antennaKick);
            ctx.drawImage(images[5], 76, 189);
          } else {
            const height = Math.round(size * still.height / still.width);
            ctx.drawImage(still, -Math.round(size / 2), -Math.round(height / 2), size, height);
          }
          ctx.restore();
        },
      };
    });
    return shared;
  }

  return { load };
})();
