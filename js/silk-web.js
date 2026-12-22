// Stage 03: the playfield scrolls at 85 px/s. Only the centre of the large web snares.
const SilkWeb = (() => {
  const clamp = t => Math.max(0, Math.min(1, t));
  const center = g => 85 * (g.environmentTime - g.web.origin) - 625;
  const warning = 1.65;
  const cues = [
    [3.8, 'tick'],
    [4.1, 'tick'],
    [4.4, 'tick'],
    [4.7, 'tick'],
    [5, 'tick'],
    [5.66, 'descend'],
    [7.4, 'fang'],
    [7.86, 'lunge'],
    [8.77, 'return']
  ];

  function create(section = 1, origin = 0) {
    return {
      section, origin, soundX: {},
      state: section === 2 ? 'passed' : 'waiting',
      broken: section === 2,
      time: 0,
      remaining: 0,
      bonus: null,
      struggle: null
    };
  }

  // Scenery scrolls with the forest. The animation clock also runs during a struggle.
  function enter(g, section) {
    const lead = section === 3 ? 4.3 : 0;
    g.web = create(section, g.environmentTime - lead);
    g.web.time = lead;
    g.bridgePasses = [g.web];
  }

  function dive(g) {
    const w = g.web;
    if (w.state !== 'warning' || w.remaining <= 0) return;
    w.state = 'dived';
    g.sounds.add('web-dive');
  }

  // Sweep both the pilot and the moving ellipse. The visual sway never changes the hitbox.
  function contact(g, x, y, lastCenter = center(g)) {
    const w = g.web,
      p = g.player,
      cy = center(g);
    if (!['waiting', 'warning', 'missed', 'dived'].includes(w.state) || g.outcome || g.boss || g.victory) return false;
    const u = (x - 270) / 110,
      v = (y - lastCenter) / 100;
    const dx = (p.x - x) / 110,
      dy = (p.y - cy) / 100 - v;
    const t = clamp(-(u * dx + v * dy) / (dx * dx + dy * dy || 1));
    if ((u + t * dx) ** 2 + (v + t * dy) ** 2 > 1) return false;
    if (w.state === 'dived') {
      if (!w.under && v >= 0) w.under = true;
      return false;
    }
    if (p.invincible > 0 || g.bossProtection > 0 || g.capture) return false;
    w.state = 'caught';
    w.broken = true;
    w.struggle = {
      age: 0,
      inputs: [],
      last: 0,
      release: Infinity,
      x: x + t * (p.x - x),
      y: y + t * (p.y - y),
      dx: 0
    };
    p.x = w.struggle.x;
    p.y = w.struggle.y;
    g.shots = [];
    g.bullets = [];
    g.laserActive = false;
    g.sounds.add('web-snare');
    return true;
  }

  function update(g, dt, x, y) {
    const w = g.web,
      p = g.player,
      cy = center(g);
    w.time += dt;
    if (w.section === 1 && g.environmentTime >= 20 - 1e-9 && !g.boss) {
      enter(g, 2);
      g.diveAmount = 0;
      return false;
    }
    if (!g.boss && !w.wind && w.time >= 2.83) {
      w.wind = true;
      g.sounds.add('web-wind');
    }
    if (g.boss || w.state === "passed") {
      g.diveAmount = clamp(g.diveAmount - 3.2 * dt);
      return false
    }
    if (w.state === 'waiting' && p.y - cy <= 100 + 85 * warning) {
      w.state = 'warning';
      g.sounds.add('web-glint');
    }
    w.remaining = Math.min(warning, Math.max(0, (p.y - cy - 100) / 85));
    if (w.state === 'warning' && !w.remaining) w.state = 'missed';
    const low = w.state === 'dived';
    g.diveAmount = clamp(g.diveAmount + dt * (low ? 4.5 : -3.2));
    if (contact(g, x, y, cy - 85 * dt)) return true;
    if (low && w.under && cy - p.y > 112) {
      g.score += 5000;
      w.bonus = w.time;
      w.state = 'passed';
      g.sounds.add('web-bonus');
    } else if (cy > 1060 || (cy - p.y > 112 && !low)) {
      w.state = 'passed';
    }
    return false;
  }

  function press(g, dir) {
    const a = g.web.struggle;
    if (!a || a.age < .22 || a.age >= 5.22 || a.release !== Infinity || dir !== (a.inputs.length % 2 ? 1 : -1)) return;
    a.last = dir;
    a.inputs.push(a.age);
    g.sounds.add('web-tap' + a.inputs.length);
    if (a.inputs.length === 8) {
      a.release = a.age;
      g.sounds.add('web-escape');
    }
  }

  function struggle(g, dt) {
    const w = g.web,
      a = w.struggle,
      p = g.player;
    const prev = a.age;
    w.time += dt;
    const age = a.age = Math.round((a.age + dt) * 1e9) / 1e9;
    if (a.inputs.length < 8) {
      for (const [at, name] of cues)
        if (prev < at && age >= at) g.sounds.add('web-' + name);
      if (prev < 5.22 && age >= 5.22) {
        g.sounds.add('web-timeout');
        a.release = 8.05
      }
      if (prev < 8.05 && age >= 8.05) {
        g.hit();
        g.sounds.add('web-bite');
        if (g.outcome) {
          w.struggle = null;
          w.state = 'passed';
          return
        }
      }
    }
    const last = a.inputs.at(-1) ?? -1;
    a.dx = a.last * 22 * Math.sin(Math.PI * clamp((age - last) / .31));
    p.x = a.x + a.dx;
    const settle = clamp(age / .58);
    const base = a.y + (Math.max(354, Math.min(656, a.y)) - a.y) * settle * settle * (3 - 2 * settle);
    p.y = Math.max(55, Math.min(905, base + 17 * Math.sin(17 * age) * Math.exp(-age * 4) + 16 * clamp(age * 4)) - 35 * clamp((age - a.release) * 3));
    p.lean = a.dx / 25;
    if (age >= a.release + (a.inputs.length === 8 ? .35 : 1.42)) {
      w.state = 'passed';
      if (a.inputs.length === 8) w.escape = { time: w.time, y: p.y };
      w.struggle = null;
      p.lean = 0;
      p.invincible = Math.max(1.4, p.invincible);
    }
  }
  return {
    create, enter,
    center,
    contact,
    dive,
    press,
    update,
    struggle
  };
})();
if (typeof module !== 'undefined') module.exports = SilkWeb;
