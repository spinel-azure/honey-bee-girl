// Coordinates in the two outer 971 x 539 poses, measured from each outside edge.
const FleischVines = (() => {
  const lockAt = 1.90, launchAt = 1.95, extension = .30;
  const grabPadding = 5;
  const clamp = x => Math.min(1, Math.max(0, x));
  const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const paths = [
    [[350,299],[306,300],[259,290],[222,261],[200,221],[199,183],[205,135],[195,96],[165,70],[129,70],[100,88],[88,115],[96,140],[116,146],[130,138],[134,126]],
    [[360,365],[333,342],[299,317],[252,297],[218,266],[196,218],[198,177],[204,132],[191,93],[156,68],[118,67],[87,89],[77,120],[90,141],[111,144],[122,134],[119,122]],
  ];

  // Sample the original curl at one-pixel intervals. The renderer uses these
  // same normals to extract the texture, including its tapered tip.
  function sample(path) {
    const points = [];
    let distance = 0, last;
    for (let i = 0; i < path.length - 1; i++) {
      for (let f = 0; f < 1; f += .01) {
        const p = [0, 1].map(axis => {
          const [a,b,c,d] = [-1,0,1,2].map(k => path[Math.min(path.length-1, Math.max(0, i+k))][axis]);
          return b + .5*f*(c-a + f*(2*a-5*b+4*c-d + f*(3*(b-c)+d-a)));
        });
        if (last) distance += Math.hypot(p[0]-last[0], p[1]-last[1]);
        last = p;
        if (distance >= points.length) points.push(p);
      }
    }
    const angles = points.map((_, i) => {
      const p = points[Math.max(0, i-3)], q = points[Math.min(points.length-1, i+3)];
      let a = Math.atan2(q[1]-p[1], q[0]-p[0]);
      if (a < 0) a += 2*Math.PI;
      if (i > points.length-100 && a < Math.PI) a += 2*Math.PI;
      return a;
    });
    return { points, angles };
  }
  const curves = paths.map(sample);

  function pose(e, side, t, goal, release) {
    const right = side > 0;
    const { angles } = curves[Number(right)];
    const scale = e.size / 971;
    const x0 = e.x + side * (right ? 48 : 52), y0 = e.y + (right ? 37 : 11);
    const dx = goal.x - x0, dy = goal.y - y0;
    const uncoil = smooth((t-.86)/.56) * (1-release);
    const reach = clamp((t-launchAt)/extension) ** 1.6 * (1-release);
    const base = angles.length * scale;
    const len = Math.max(1, base + (Math.hypot(dx,dy) + 78*(1-smooth((t-launchAt)/.29)) - base)*reach);
    const extra = (len-base)/scale;
    let target = Math.atan2(dy-12, dx-side*36);
    if (!right && target < 0) target += 2*Math.PI;
    const points = [];
    let x = x0, y = y0;
    for (let j = 0; j < len; j++) {
      const u = j/len;
      // Tile only the middle stem. Preserve the original root and tip.
      let src = j/scale;
      if (extra < 0) src = u * angles.length;
      else if (src >= 184) src = src < 184+extra ? 184 + (src-184)%94 : src-extra;
      const row = Math.min(angles.length-1, Math.floor(src));
      const curl = right ? Math.PI-angles[row] : angles[row];
      const rest = right ? 0 : Math.PI;
      const sway = side*(1-reach)*(.65*Math.cos(6.28*u+t*3)+.24);
      const angle = curl + uncoil*(rest + (target+sway-rest)*smooth((j-6)/76) - curl);
      points.push({ x, y, angle, row, width: scale*(1-.32*reach*smooth(u)) });
      x += Math.cos(angle);
      y += Math.sin(angle);
    }
    for (let j = 0; j < points.length; j++) {
      const correction = reach * smooth(j/len);
      points[j].x += (goal.x-x)*correction;
      points[j].y += (goal.y-y)*correction;
    }
    return { points, goal, side, t };
  }

  function begin(e, first) {
    const pair = e.hp <= e.maxHp / 2;
    const arms = [{ side: first, offset: 0 }];
    if (pair) arms.push({ side: -first, offset: .50 });
    e.vines = { time: 0, first, arms, poses: [], duration: pair ? 4.35 : 3.6 };
  }

  function free(g, v, escaped) {
    const { x, y } = g.player;
    v.result = { escaped, time: 0, x, y, side: v.grab.side };
    v.grab = null;
    v.poses = [];
    g.player.invincible = 1.5;
    if (escaped) g.sounds.add('vine-escape');
  }

  function press(g, dir) {
    const v = g.boss?.vines, grab = v?.grab;
    if (!grab || grab.age >= 2.5 || Math.abs(dir) !== 1 || dir === grab.last) return;
    grab.last = dir;
    g.sounds.add('vine-tap-' + (++grab.count));
    if (grab.count === 8) free(g, v, true);
  }

  function pull(g, e, v, dt) {
    const a = v.grab, p = g.player;
    const prev = a.age;
    a.elapsed += dt;
    const t = a.age = Math.round(a.elapsed*1e6)/1e6;
    for (const [at, cue] of [[2.58,'bite'],[2.89,'chew'],[3.11,'chew'],[3.33,'chew'],[3.73,'spit']]) {
      if (prev < at && t >= at) g.sounds.add('vine-' + cue);
    }
    const mouth = e.y - 35;
    if (t < 3.73) {
      const q = smooth(t/2.5);
      p.x = a.x + (e.x-a.x)*q + a.side*39*Math.sin(q*Math.PI);
      p.y = a.y + (mouth-a.y)*q;
    } else {
      const q = clamp((t-3.73)/.65);
      p.x = e.x + (270-e.x)*q - 107*Math.sin(Math.PI*q);
      p.y = mouth + (677-mouth)*(1-(1-q)**2) + 46*Math.sin(q*Math.PI);
    }
    v.poses = t < 2.84 ? [pose(e, a.side, 2.33+t, p, smooth((t-2.42)/.42))] : [];
    if (t >= 4.38) free(g, v, false);
  }

  function update(g, e, dt) {
    if (e.age < 2.3) return;
    if (!e.vines) begin(e, -1);
    const v = e.vines;
    if (v.grab) return pull(g, e, v, dt);
    if (v.result) {
      const r = v.result;
      r.time += dt;
      v.poses = r.escaped && r.time < .46 ? [pose(e, r.side, 3, r, smooth(r.time/.46))] : [];
      if (r.time + 1e-9 >= 1.5) begin(e, -v.first);
      return;
    }
    const before = v.time;
    v.time += dt;
    if (v.time + 1e-9 >= v.duration) return begin(e, -v.first);
    v.poses = [];
    for (const arm of v.arms) {
      const t = Math.round((v.time-arm.offset)*1e6)/1e6;
      if (t < .86 || t >= 3.15) continue;
      if (t >= lockAt && !arm.lock) {
        arm.lock = { x: g.player.x, y: g.player.y };
        g.sounds.add('vine-lock');
      }
      if (before-arm.offset < launchAt && v.time-arm.offset >= launchAt) g.sounds.add('vine-launch');
      // Follow briefly, then commit to a fixed target so a late dodge still works.
      if (t >= launchAt && t <= launchAt + extension/2) {
        arm.lock.x += (g.player.x - arm.lock.x) * .24;
        arm.lock.y += (g.player.y - arm.lock.y) * .24;
      }
      v.poses.push(pose(e, arm.side, t, arm.lock || g.player, smooth((t-2.5)/.65)));
    }
  }

  function contact(g, radius, from = g.player) {
    const v = g.boss?.vines, p = g.player;
    if (!v || v.grab || v.result || p.invincible > 0 || g.bossProtection > 0 || g.outcome) return false;
    const dx = p.x-from.x, dy = p.y-from.y, length = dx*dx+dy*dy;
    for (const arm of v.poses) {
      if (arm.t < launchAt || arm.t >= 2.5) continue;
      // Test the rendered, corrected centerline, never the telegraph.
      for (const point of arm.points) {
        const q = length ? clamp(((point.x-from.x)*dx+(point.y-from.y)*dy)/length) : 0;
        const r = radius + grabPadding + point.width * Math.min(23, 5 + (curves[Number(arm.side>0)].angles.length-point.row)*.155);
        if ((from.x+dx*q-point.x)**2 + (from.y+dy*q-point.y)**2 > r*r) continue;
        p.x = from.x+dx*q;
        p.y = from.y+dy*q;
        g.hit();
        v.arms = [];
        v.poses = [];
        if (!g.outcome) {
          v.grab = { x:p.x, y:p.y, side:arm.side, age:0, elapsed:0, count:0, last:0 };
          v.poses.push(pose(g.boss, arm.side, 2.33, p, 0));
          g.laserActive = g.laserPulse = false;
          p.lean = p.horizontalMotion = 0;
        }
        return true;
      }
    }
    return false;
  }
  return { curves, lockAt, update, contact, press };
})();
if (typeof module !== 'undefined') module.exports = FleischVines;
