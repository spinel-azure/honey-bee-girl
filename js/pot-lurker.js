// Stage 04 scenery hazard. Each number selects one repeat of the greenhouse map.
const PotLurker = (() => {
  const tiles = [1, 2, 4, 7];
  const scale = .94;
  const ease = u => {
    u = Math.max(0, Math.min(1, u));
    return u * u * (3 - 2 * u);
  };

  // Approximate arc length along the swaying vine, then sample at one texture
  // column per step. Contact and rendering share the same visible points.
  function extend(pot, t) {
    const x = pot.x - 8, y = pot.y + 11;
    const dx = pot.aim.x - x, dy = pot.aim.y - y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const path = [{ x, y, length: 0 }];
    for (let j = 2; j <= distance + 54; j += 2) {
      const u = j / distance;
      const sway = 12 * Math.sin(u * Math.PI * 3 - 13 * t) * Math.sin(Math.PI * Math.min(1, u));
      const a = x + (j * dx - sway * dy) / distance;
      const b = y + (j * dy + sway * dx) / distance;
      const prev = path[path.length - 1];
      const step = Math.hypot(a - prev.x, b - prev.y);
      if (step > .001) path.push({ x: a, y: b, length: prev.length + step });
    }
    const progress = ease(t / .43) * (1 - ease((t - .62) / .49));
    const reach = path[path.length - 1].length * progress;
    if (!reach) return;
    pot.line.push({ x, y });
    let i = 1;
    for (let j = 1; j <= Math.ceil(reach / scale); j++) {
      const s = Math.min(j * scale, reach);
      while (path[i].length < s) i++;
      const a = path[i - 1], b = path[i];
      const f = (s - a.length) / (b.length - a.length);
      pot.line.push({ x: a.x + f * (b.x - a.x), y: a.y + f * (b.y - a.y) });
    }
  }

  function update(game, map) {
    const offset = map.top + 713 + game.streamDistance;
    const tile = Math.round((offset - 485) / map.tile);
    const t = (offset - tile * map.tile - 485) / map.speed;
    if (game.boss || !tiles.includes(tile) || t <= -1.91 || t >= 1.59) {
      game.pot = null;
      return;
    }
    if (game.pot?.tile !== tile) {
      game.pot = { tile, line: [], hit: false };
      game.sounds.add('pot-peek');
    }
    const pot = game.pot;
    pot.peek = ease((t + 1.91) / .42) * (1 - ease((t - 1.21) / .38));
    pot.x = 411 - 11 * pot.peek;
    pot.y = Math.round(offset) - tile * map.tile - 3 * pot.peek;
    pot.frame = t >= -.47 && t < .14 ? 3
      : t < -1.10 ? 0 : t < -1.04 ? 1 : t < -.945 ? 2 : t < -.88 ? 1 : 0;
    if (t >= -.47 && !pot.aim) {
      pot.aim = { x: game.player.x, y: game.player.y };
      game.sounds.add('pot-lock');
    }
    pot.line.length = 0;
    if (t < 0 || t >= 1.11) return;
    if (!pot.launched) {
      pot.launched = true;
      game.sounds.add('pot-launch');
    }
    if (t >= .62 && !pot.returning) {
      pot.returning = true;
      game.sounds.add('pot-return');
    }
    extend(pot, t);
  }

  function contact(game, radius, from = game.player) {
    const { pot, player } = game;
    if (!pot || pot.hit || player.invincible > 0) return false;
    const dx = player.x - from.x, dy = player.y - from.y;
    const length = dx * dx + dy * dy;
    for (const point of pot.line) {
      const q = length ? Math.min(1, Math.max(0,
        ((point.x - from.x) * dx + (point.y - from.y) * dy) / length)) : 0;
      if ((point.x - from.x - q * dx) ** 2 + (point.y - from.y - q * dy) ** 2 < (radius + 8) ** 2) {
        pot.hit = true;
        game.hit();
        return true;
      }
    }
    return false;
  }

  function draw(ctx, pot, eyes, vine) {
    const size = pot.peek;
    const w = Math.round(44 * size), h = Math.round(56 * size);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(eyes, 22 * pot.frame, 0, 22, 28, Math.round(pot.x - w / 2), Math.round(pot.y - h / 2), w, h);
    // Keep the 103px tip and 60px root intact, tiling only the 157px stem.
    const n = pot.line.length - 1;
    for (let i = 0; i < n; i++) {
      const a = pot.line[i], b = pot.line[i + 1], back = n - i - 1;
      const sx = back < 103 ? 319 - back : i < 60 ? i : 216 - (back - 103) % 157;
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      ctx.drawImage(vine, sx, 0, 1, 32, 0, -16 * scale, scale + 1.1, 32 * scale);
      ctx.restore();
    }
    ctx.restore();
  }
  return { update, contact, draw };
})();
if (typeof module !== 'undefined') module.exports = PotLurker;
