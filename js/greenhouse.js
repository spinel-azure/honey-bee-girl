const GreenhouseStage = (() => {
  const rain = typeof module !== 'undefined' ? require('./glass-rain.js') : GlassRain;
  const speed = 112;
  // Keep the shot and telegraph origins aligned with the flight sprite.
  const blumeScale = .7;
  const specs = [{
    hp: 7,
    radius: 23,
    size: 76,
    speed: 166,
    points: 160
  }, {
    hp: 28,
    radius: 35,
    size: 104,
    speed: 121,
    points: 550
  }, {
    hp: 710,
    radius: 69,
    size: 370,
    points: 6800
  }, {
    hp: 820,
    radius: 53,
    size: 205,
    points: 14000
  }];
  // All wave and arch positions use road time. Boss fights do not consume road time.
  const waves = [
    [0.1, 0],
    [2.6, 1],
    [7.9, 0],
    [10.6, 2],
    [13.4, 0],
    [16.2, 1],
    [18.9, 0],
    [23.7, 2],
    [25.9, 1],
    [28.8, 0],
    [36.8, 0],
    [39.4, 2],
    [41.8, 1],
    [44.5, 0],
    [49.2, 1],
    [52.1, 0],
    [55, 2],
    [57.8, 0],
    [59.8, 1],
    [64.1, 0]
  ];

  function update(g) {
    if (g.boss) return;
    const t = g.streamDistance / speed;
    const mid = g.nextBoss === 2;
    if (t >= (mid ? 36 : 72)) {
      g.bullets.length = 0;
      g.boss = g.spawn(g.nextBoss, 270, mid ? -100 : 133);
      g.nextBoss = mid ? 3 : null;
      g.warning = 2.5;
      g.hitChain.expires = -1;
      g.sounds.add('boss-warning');
      if (!mid) {
        g.bossChanceTicks = 0;
        g.protectBossEntrance();
      }
      return;
    }
    const entry = waves[g.wave];
    if (!entry || t < entry[0]) return;
    const i = g.wave++,
      mirror = x => i % 2 ? 540 - x : x;
    if (entry[1] === 0) {
      for (let j = 0; j < 5; j++) g.spawn(0, mirror(78 + j * 96), -46 - (i % 3 ? Math.abs(j - 2) * 47 : j *
        35), i + j * .58)
    } else if (entry[1] === 1) {
      for (let j = 0; j < 2; j++) g.spawn(1, mirror(140 + 260 * j), -62 - 62 * j, i + j * 3)
    } else {
      g.spawn(1, 270, -60, i);
      for (let j = 0; j < 4; j++) g.spawn(0, mirror([73, 166, 374, 467][j]), -120 - 48 * (j % 2), i + j)
    }
  }

  function petal(g, x, y, a, v, kind) {
    const n = g.bullets.length;
    g.enemyBullet(x, y, a, v, kind === 2 ? 10 : 6, '#ff649c');
    if (g.bullets.length > n) g.bullets[n].flower = kind;
  }

  function move(g, e, dt) {
    const t = e.age;
    if (e.kind === 3) return blume(g, e);
    if (e.kind === 2) {
      e.y = Math.min(224, -100 + t * 142) + 19 * Math.sin(t * 1.6);
      e.x = 270 + 77 * Math.sin(t * .87);
      rain.move(g, e, dt);
      if (e.slam && e.slam.t > .2 && e.slam.t < 1.55) return;
    } else {
      e.x = e.base + Math.sin(t * (e.kind ? 1.38 : 2.4) + e.phase) * (e.kind ? 61 : 46);
      e.y += specs[e.kind].speed * dt;
    }
    if (e.vines?.grab) return;
    if (e.y < 93 || e.y > 660) return;
    e.fire -= dt;
    if (e.fire > 0) return;
    const aim = Math.atan2(g.player.y - e.y, g.player.x - e.x);
    if (e.kind === 0) {
      g.enemyBullet(e.x, e.y + 19, aim, 166, 6, '#ffa62b');
      e.fire += 2.1;
    } else if (e.kind === 1) {
      for (let j = -1; j <= 1; j++) g.enemyBullet(e.x, e.y + 9, aim + j * .25, 184, 6, '#ff3888');
      e.fire += 1.8;
    } else {
      const hard = e.hp <= e.maxHp * .45;
      if (e.turn % 3 === 2) {
        const count = hard ? 20 : 16;
        for (let j = 0; j < count; j++) {
          g.enemyBullet(e.x, e.y, Math.PI * 2 * j / count + e.turn * .28, 158, 6, j % 2 ? '#ff3888' : '#ffa62b');
        }
      } else {
        const side = e.turn % 3 ? 1 : -1;
        const x = e.x + side * 85,
          y = e.y + 12;
        const dir = Math.atan2(g.player.y - y, g.player.x - x);
        for (let j = -2; j <= 2; j++) {
          g.enemyBullet(x, y, dir + .19 * j, hard ? 230 : 198, 6, j % 2 === 0 ? '#ff3888' : '#ffa62b');
        }
      }
      g.sounds.add('boss-shot');
      e.turn++;
      e.fire += hard ? .68 : .92;
    }
  }

  function blume(g, b) {
    const t = b.age;
    b.x = 270 + 132 * Math.sin(t * .94) * Math.cos(t * .31);
    b.y = 245 + 25 * Math.sin(1.88 * t) - 112 * Math.max(0, 1 - t) ** 2;
    if (g.bossProtection > 0) return;
    const hard = b.hp <= b.maxHp * .45,
      k = g.tick++ % 720;
    if (k < 240 && k % (hard ? 36 : 48) === 0) {
      const count = hard ? 25 : 20;
      for (let j = 0; j < count; j++) {
        const a = 2 * Math.PI * j / count + k * .008;
        petal(g, b.x, b.y + 25 * blumeScale, a, (hard ? 185 : 158) + 38 * Math.cos(5 * a + k * .008), j % 2)
      }
      g.sounds.add('boss-shot')
    }
    if (k >= 240 && k < 480 && k % 60 === 0) {
      const x = b.x + (k % 120 === 0 ? -57 : 57) * blumeScale,
        y = b.y + 40 * blumeScale;
      const a = Math.atan2(g.player.y - y, g.player.x - x);
      g.cues.push({
        x,
        y,
        a,
        at: g.tick + 31,
        hard
      });
      g.sounds.add('Blume_Glint')
    }
    g.cues = g.cues.filter(p => {
      if (g.tick < p.at) return true;
      const spread = p.hard ? 3 : 2;
      for (let j = -spread; j <= spread; j++) petal(g, p.x, p.y, p.a + j * .194, j === 0 ? 387 : 335,
      2);
      g.slashes.push({
        ...p,
        end: g.tick + 19
      });
      g.sounds.add('Blume_Slash');
      return false
    });
    g.slashes = g.slashes.filter(p => p.end > g.tick);
    if (k >= 480 && k < 692 && (k - 480) % (hard ? 7 : 10) === 0) {
      for (const s of [-1, 1]) petal(g, b.x + s * 54 * blumeScale, b.y + 32 * blumeScale, Math.PI / 2 + s * (.65 * Math.sin((k -
        480) * .043) - .21), hard ? 282 : 245, s < 0 ? 0 : 1);
      if ((k - 480) % 20 === 0) g.sounds.add('boss-shot')
    }
  }
  return {
    speed,
    blumeScale,
    specs,
    update,
    move
  };
})();
if (typeof module !== 'undefined') module.exports = GreenhouseStage;
