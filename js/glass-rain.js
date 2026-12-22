// Stage 04 midboss. Time is measured from the start of the crouch.
const GlassRain = (() => {
  const clamp = x => Math.max(0, Math.min(1, x));
  const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const rand = Math.random;
  const impact = 1.3, shatter = 1.8;

  // Change attacks only at a vine cycle boundary, never during a grab or escape.
  function nextCycle(boss) {
    const hard = boss.hp <= boss.maxHp / 2;
    if (boss.slam && (boss.slam.shards.length || boss.slam.debris.length)) return;
    if (boss.skipSlam && boss.lastSlamHard === hard) {
      boss.skipSlam = false;
      return;
    }
    boss.skipSlam = true;
    boss.lastSlamHard = hard;
    boss.slam = { elapsed: 0, t: -.42, hard, spawned: 0, shards: [], debris: [], dust: [], puffs: [] };
  }

  function landing(b, a) {
    a.groundX = b.x;
    a.groundY = b.y + 60;
    for (let j = 0; j < 66; j++) {
      a.dust.push({ x: b.x + (rand()-.5)*163, y: a.groundY + rand()*21,
        vx: (j%2 ? 1 : -1)*(50+rand()*280), vy: -rand()*252,
        r: 2+rand()*6, life: .31+rand()*.46 });
    }
    for (let j = 0; j < 35; j++) {
      a.puffs.push({ x: b.x + (rand()-.5)*120, y: a.groundY + rand()*18,
        vx: (j%2 ? 1 : -1)*(45+rand()*255), vy: -rand()*103,
        r: 11+rand()*22, life: .35+rand()*.48 });
    }
  }

  function drop(a) {
    const j = a.spawned++;
    a.shards.push({
      x: 28 + (j*173 + rand()*52) % 478, y: 41, vx: (rand()-.5)*65, vy: 108+rand()*107,
      r: 12+rand()*11, a: rand()*6, w: (rand()*2+2)*(rand()<.5 ? -1 : 1),
      hue: rand()<.45, flip: rand()*6, ground: 851+rand()*47, age: 0
    });
  }

  function breakShard(g, a, s, shot) {
    s.dead = true;
    g.sounds.add(shot ? 'glass-shot' : 'glass-floor');
    for (let j = 0; j < 10; j++) {
      a.debris.push({ x: s.x, y: s.y, vx: rand()*300-150, vy: -50-rand()*195,
        life: .21+rand()*.32, age: 0, r: rand()*4+1, a: rand()*6 });
    }
  }

  function move(g, b, dt) {
    const a = b.slam;
    if (!a) return;
    const prev = a.t;
    a.elapsed += dt;
    const t = a.t = Math.round((a.elapsed - .42)*1e6)/1e6;
    const leap = clamp((t-.4)/.9);
    b.air = 4*leap*(1-leap);
    b.altitude = b.air*139;
    b.drop = (106*smooth((t+.42)/.82)+35*smooth((t-.84)/.46))*(1-smooth((t-1.48)/.55));
    b.squash = .82*smooth(t/.36)*(1-smooth((t-.38)/.13)) +
      .93*smooth((t-1.24)/.06)*(1-smooth((t-1.31)/.26));
    b.y += b.drop - b.altitude + b.squash*29;
    if (prev < 0 && t >= 0) g.sounds.add('plant-jump');
    if (prev < impact && t >= impact) {
      landing(b, a);
      g.sounds.add('plant-slam');
    }
    if (prev < shatter && t >= shatter) {
      g.sounds.add('glass-rain');
      for (let j=0; j<88; j++) {
        a.debris.push({ x: rand()*540, y: 60+rand()*95, vx: rand()*170-85, vy: rand()*245,
          life: rand()*.74+.18, age: 0, r: rand()*4+1, a: rand()*6 });
      }
    }
    const count = a.hard ? 37 : 23, interval = (a.hard ? 5 : 6)/60;
    while (a.spawned < count && t + 1e-6 >= shatter + a.spawned*interval) drop(a);
    for (const s of a.shards) {
      s.age += dt;
      s.vy += 194*dt;
      s.y += s.vy*dt;
      s.x += s.vx*dt;
      s.a += s.w*dt;
      if (s.y > s.ground) breakShard(g, a, s, false);
    }
    a.shards = a.shards.filter(s => !s.dead);
    for (const d of a.debris) {
      d.age += dt;
      d.x += d.vx*dt;
      d.y += d.vy*dt;
      d.vy += 680*dt;
    }
    a.debris = a.debris.filter(d => d.age < d.life);
    if (a.spawned === count && !a.shards.length && !a.debris.length && canStrike(b)) b.slam = null;
  }

  function canStrike(b) {
    return !b.slam || b.slam.t >= (b.slam.hard ? impact : 5.26);
  }

  function shoot(g) {
    const a = g.boss?.slam;
    if (!a?.shards.length) return;
    const beam = g.laserActive ? g.attackProfile(true).width/2 : 0;
    for (const s of a.shards) {
      const hit = g.shots.findIndex(p => Math.hypot(s.x-p.x, s.y-p.y) < s.r*.8+4);
      if (hit >= 0) g.shots.splice(hit, 1);
      else if (!beam || Math.abs(s.x-g.player.x) > beam+s.r*.8 ||
        s.y < g.laserEnd || s.y > g.player.y-38) continue;
      breakShard(g, a, s, true);
    }
    a.shards = a.shards.filter(s => !s.dead);
  }

  function contact(g, from = g.player) {
    const a = g.boss?.slam, p = g.player;
    if (!a || g.capture || p.invincible > 0 || g.bossProtection > 0 || g.outcome) return false;
    const dx = p.x-from.x, dy = p.y-from.y, len = dx*dx+dy*dy;
    for (const s of a.shards) {
      const q = len ? clamp(((s.x-from.x)*dx+(s.y-from.y)*dy)/len) : 0;
      if (Math.hypot(s.x-from.x-q*dx,s.y-from.y-q*dy) >= s.r*.56+4) continue;
      breakShard(g, a, s, false);
      a.shards = a.shards.filter(item => !item.dead);
      g.hit();
      return true;
    }
    return false;
  }
  return { nextCycle, move, canStrike, shoot, contact };
})();
if (typeof module !== 'undefined') module.exports = GlassRain;
