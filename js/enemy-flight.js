// Four columns of 362px cells. Pivot coordinates use the original 724px art.
function createEnemyFlight(sheet, stage, shadowMasks) {
  const stream = stage === 2;
  const color = stream ? '#102a35' : '#23351d';
  const poses = [0, 1, 2, 1];
  const moving = new WeakMap();

  function surface(size) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    shadowMasks.set(canvas, document.createElement('canvas'));
    const mask = shadowMasks.get(canvas);
    mask.width = mask.height = size;
    return canvas;
  }

  function finish(image) {
    const ink = shadowMasks.get(image).getContext('2d');
    ink.globalCompositeOperation = 'copy';
    ink.drawImage(image, 0, 0);
    ink.globalCompositeOperation = 'source-in';
    ink.fillStyle = color;
    ink.fillRect(0, 0, image.width, image.height);
    return image;
  }

  function cell(ctx, index) {
    ctx.drawImage(sheet, index % 4 * 362, Math.floor(index / 4) * 362, 362, 362, 0, 0, 724, 724);
  }

  // Share the plain three-pose wings across the entire formation.
  const simple = [64, 90].slice(0, stream ? 2 : 1).map((size, kind) =>
    [0, 1, 2].map(i => {
      const image = surface(size);
      const ctx = image.getContext('2d');
      ctx.scale(size / 724, size / 724);
      cell(ctx, 3 * kind + i);
      return finish(image);
    }));

  function compose(image, kind, time) {
    const ctx = image.getContext('2d');
    const scale = image.width / 756;
    ctx.setTransform(scale, 0, 0, scale, 16 * scale, 16 * scale);
    ctx.clearRect(-16, -16, 756, 756);
    const phase = Math.PI * time;
    const spear = kind === 1;
    function pair(first, x, y, angle) {
      for (const side of [1, -1]) {
        const pivot = side === 1 ? x : 724 - x;
        ctx.save();
        ctx.translate(pivot, y);
        ctx.rotate(side * angle(side));
        ctx.translate(-pivot, -y);
        cell(ctx, first + (side === 1 ? 0 : 1));
        ctx.restore();
      }
    }

    if (stream) {
      pair(9, 285, 334, () => .069 * Math.sin(20 * phase + 1.3));
      cell(ctx, 6);
      pair(7, 332, 124, side => .084 * Math.sin(phase + 3.4 + side * .33));
      pair(11, 286, 450, side => .113 * Math.sin(2 * phase + side * .4 - .65));
      pair(13, 255, 393, side => .14 * Math.sin(2 * phase + side * .45 + .8));
    } else if (spear) {
      cell(ctx, 3 + poses[Math.floor(time * 20 + 1e-6) % 4]);
      pair(6, 338, 146, side => .084 * Math.sin(phase + side * .33));
      pair(8, 236, 384, () => -.057 - .112 * Math.sin(2 * phase + .7));
    } else {
      cell(ctx, 10 + poses[Math.floor(time / .06 + 1e-6) % 4]);
      pair(13, 348, 121, side => .084 * Math.sin(phase + 1.7 + side * .33));
      pair(15, 119, 453, side => -.135 * Math.sin(2 * phase + side * .48));
    }
    return finish(image);
  }

  function frame(enemy) {
    const { kind, age, size } = enemy;
    if (simple[kind]) return simple[kind][poses[Math.floor(age / .06 + 1e-6) % 4]];
    // Shadow and sprite passes share the same pose, including during pauses.
    let entry = moving.get(enemy);
    if (!entry) {
      entry = { image: surface(size), age: -1 };
      moving.set(enemy, entry);
    }
    if (entry.age !== age) {
      compose(entry.image, kind, age);
      entry.age = age;
    }
    return entry.image;
  }

  return { frame, portrait: compose(surface(180), 2, 0) };
}
