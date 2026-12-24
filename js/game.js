const HoneyBeeGame = (() => {
  const greenhouse = typeof module !== 'undefined' ? require('./greenhouse.js') : GreenhouseStage;
  const vines = typeof module !== 'undefined' ? require('./vines.js') : FleischVines;
  const lurker = typeof module !== 'undefined' ? require('./pot-lurker.js') : PotLurker;
  const rain = typeof module !== 'undefined' ? require('./glass-rain.js') : GlassRain;
  const web = typeof module !== 'undefined' ? require('./silk-web.js') : SilkWeb;
  const WIDTH = 540;
  const HEIGHT = 960;
  const TOP = 0;
  const BOTTOM = HEIGHT;
  const TILE_HEIGHT = 630;
  const ENEMY_FIRE_Y = 93;
  const STREAM_TILE_HEIGHT = 959;
  const STREAM_PATTERN_HEIGHT = STREAM_TILE_HEIGHT * 3;
  const STREAM_SPEED = 76;
  // v02: 540x192 sprite, support centres (65,96) and (475,96).
  const GREENHOUSE = { tile: 863, joint: 393, top: 314, speed: greenhouse.speed, archTiles: [1, 3, 6, 8] };
  // Atlas frames 0..48 follow the orthographic camera from +48° to -48°.
  function archFrame(y) {
    return clamp((y + 96) * 48 / HEIGHT, 0, 48);
  }
  function archY(x, y) {
    const t = clamp((x - WIDTH / 2) / 205, -1, 1);
    const pitch = (48 - 2 * archFrame(y)) * Math.PI / 180;
    return 96 - 75 * Math.sin(pitch) * (1 - t * t);
  }
  const STREAM_BRIDGE_ORIGINS = [-300, -1600];
  const DIVE_WINDOW = 1.65;
  const ACE_STREAM_SPEED = 300;
  const ACE_GAPS = [3, 3, 4, 4, 5, 5, 4, 4, 3, 3, 2, 2];
  const FLOWER_GUARD = 2;
  const HORNET_QUEEN = 3;
  // HORNET_QUEEN is the shared final-boss slot, including Vespa and Ace.
  const isStageBoss = kind => kind === HORNET_QUEEN;
  const TICKS_PER_SECOND = 60;
  const HONEY_CHANCE = Object.freeze({
    limitTicks: 30 * TICKS_PER_SECOND,
    fullTicks: 10 * TICKS_PER_SECOND,
    pointsPerSecond: 10000,
    maxPoints: 200000,
  });

  function honeyChanceScore(elapsedTicks, rules = HONEY_CHANCE) {
    const remaining = Math.max(0, rules.limitTicks - Math.max(rules.fullTicks, elapsedTicks));
    return Math.min(rules.maxPoints, Math.floor(remaining * rules.pointsPerSecond / TICKS_PER_SECOND));
  }

  const BOSS_SCATTER_SECONDS = .82;
  const BOSS_ENRAGE_THRESHOLD = .45;
  const QUEEN_TURN_FRAME_SECONDS = .07;
  // The trimmed third clip starts with two sobs, then the cry at 2.3 s.
  const CLARIS_LAUNCH = 2.3;
  const CLARIS_EXIT_END = 4.73;
  const VESPA_PROFILE_SECONDS = .34;
  const QUEEN_RETREAT_START = QUEEN_TURN_FRAME_SECONDS * 5 + VESPA_PROFILE_SECONDS;
  const BOSS_CLEAR_DELAY_MS = 5000;
  const BOSS_EVENT_PROTECTION_SECONDS = 2;
  const BOSS_BLAST_DURATION = .6;
  const PLAYER_SIZE = 100;
  const PLAYER_RADIUS = 4;
  const START_LIFE = 10;
  const PILOTS = [
    { name: 'HONEY', gemRadius: 160, gemSpeed: 780, maxHp: START_LIFE, speed: 330, slowSpeed: 145, drag: 1, slowDrag: .44, interval: .115, slowInterval: .115, stats: [3,3,5,4] },
    { name: 'SISTER', gemRadius: 80, gemSpeed: 580, maxHp: 8, speed: 400, slowSpeed: 160, drag: 1.12, slowDrag: .44, interval: .105, slowInterval: .15, stats: [5,5,2,3] }
  ];
  const SHOT_PATTERNS = [
    {
      fast: [
        [[-12, 0], [12, 0], [-24, -75], [24, 75]],
        [[-12, 0], [12, 0], [-24, -75], [24, 75]],
        [[-12, -26], [12, 26], [-24, -75], [24, 75], [-32, -145], [32, 145]],
        [[-12, -26], [12, 26], [-24, -75], [24, 75], [-32, -145], [32, 145], [-40, -215], [40, 215]],
      ],
      slow: [
        [[-12, 0], [12, 0]], [[-12, 0], [12, 0]],
        [[-12, 0], [0, 0], [12, 0]], [[-15, 0], [-5, 0], [5, 0], [15, 0]],
      ],
    },
    { fast: [[[-8, 0], [8, 0]], [[-8, 0], [8, 0]], [[-8, 0], [8, 0]], [[-18, 0], [-6, 0], [6, 0], [18, 0]]] },
  ];
  const SHOT_DAMAGE = [[1, 1.25, 1, 1], [2, 2.5, 3, 2]];
  const LASER_DAMAGE = [4, 5, 6, 8];
  const LASER_WIDTH = [6, 8, 10, 14];
  const POWER_HONEY_SIZE = 46;
  // [combat seconds, lane X]. The third delivery is scheduled on midboss defeat.
  const POWER_HONEY_DROPS = [
    [[5, 160], [14, 270]],
    [[6, 380], [17, 160]],
    [[6, 160], [21, 380]],
  ];
  const DELIVERY_ENTRY = .5, DELIVERY_DESCENT = .8, DELIVERY_CROSSING = 2.5;
  const DELIVERY_INSET = 92, DELIVERY_EXIT = 52;
  const DELIVERY_SPEED = (WIDTH - DELIVERY_INSET + DELIVERY_EXIT) / DELIVERY_CROSSING;
  const POWER_NOTICE_SECONDS = .8;
  const ATTACK_PROFILES = PILOTS.map((pilot, id) => ({
    fast: SHOT_PATTERNS[id].fast.map((pattern, i) => profile(pattern, SHOT_DAMAGE[id][i], pilot.interval)),
    slow: id === 1
      ? LASER_DAMAGE.map((damage, i) => profile(null, damage, pilot.slowInterval, LASER_WIDTH[i]))
      : SHOT_PATTERNS[id].slow.map((pattern, i) => profile(pattern, SHOT_DAMAGE[id][i], pilot.slowInterval)),
  }));
  function profile(pattern, damage, interval, width = 0) {
    const count = pattern?.length ?? 1;
    return { pattern, count, damage, interval, width, dps: count * damage / interval };
  }
  const START_BOMBS = 3;
  const BULLET_LIMIT = 1500;
  const COMBO_POINTS = [100, 300, 500, 800, 1000];

  const TAU = Math.PI * 2;
  const ENEMIES = [
    { hp: 5, radius: 22, size: 64, speed: 100, points: 100 },
    { hp: 19, radius: 31, size: 90, speed: 67, points: 400 },
    { hp: 550, radius: 65, size: 180, speed: 80, points: 5000 },
    { hp: 600, radius: 54, size: 180, speed: 80, points: 10000 },
  ];

  const SILKWOOD_ENEMIES = [
    { hp: 7, radius: 23, size: 80, speed: 153, points: 140 },
    { hp: 26, radius: 34, size: 98, points: 500 },
    { hp: 580, radius: 73, size: 212, points: 6000 },
    { hp: 700, radius: 54, size: 198, speed: 139, points: 12000 },
  ];

  const STREAM_ENEMIES = [
    { hp: 6, radius: 22, size: 64, speed: 112, points: 120 },
    { hp: 22, radius: 31, size: 90, speed: 71, points: 460 },
    { hp: 550, radius: 61, size: 180, speed: 86, points: 5400 },
    { hp: 650, radius: 53, size: 190, speed: 112, points: 11000 },
  ];

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const random = (min, max) => min + Math.random() * (max - min);

  function isBossEnraged(enemy) {
    return enemy.kind >= FLOWER_GUARD && enemy.hp > 0 && enemy.hp < enemy.maxHp * BOSS_ENRAGE_THRESHOLD;
  }

  function overlaps(a, b, radius) {
    return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < radius ** 2;
  }

  class Game {
    constructor({ stage = 1, measureQueenDrop = false, bridgeEnabled = true, powerEnabled = false } = {}) {
      this.stage = stage === 2 || stage === 3 || stage === 4 ? stage : 1;
      this.powerEnabled = powerEnabled;
      this.bridgeEnabled = this.stage === 2 && bridgeEnabled;
      this.enemyTypes = this.stage === 4 ? greenhouse.specs : this.stage === 3 ? SILKWOOD_ENEMIES : this.stage === 2 ? STREAM_ENEMIES : ENEMIES;
      this.bossClearDelayMs = measureQueenDrop ? BOSS_CLEAR_DELAY_MS : 0;
      this.reset();
    }

    reset(characterId = this.characterId ?? 0) {
      this.characterId = characterId;
      this.powerLevel = 1;
      this.powerHoneys = [];
      this.powerDrops = this.bridgeEnabled || this.stage === 4 || this.stage === 5 ? [] : POWER_HONEY_DROPS[this.stage - 1].slice();
      this.nextPowerHoney = 0;
      this.powerNoticeUntil = 0;
      this.powerBonus = false;
      this.pilot = PILOTS[characterId];
      this.laserActive = this.laserPulse = false;
      this.laserEnd = 0;
      this.bossChanceTicks = null;
      this.bossChanceBonus = null;
      this.bossProtection = 0;
      this.outcome = null;
      this.elapsed = 0;
      this.scroll = 0;
      this.streamDistance = 0;
      this.pot = null;
      this.bridgePasses = this.bridgeEnabled ? STREAM_BRIDGE_ORIGINS.map(origin => ({ origin, state: "waiting",
        remaining: 0, diveTime: 0, farStart: null })) : [];
      if (this.stage === 4) {
        this.tick = 0;
        this.cues = [];
        this.slashes = [];
        this.powerDrops = [[3.8, 145], [16.5, 395]];
        this.bridgePasses = GREENHOUSE.archTiles.map(tile => ({
          origin: GREENHOUSE.top + GREENHOUSE.joint - 96 - tile * GREENHOUSE.tile,
          state: 'waiting', remaining: 0, diveTime: 0, success: false,
        }));
      }
      this.web = this.stage === 3 ? web.create() : null;
      if (this.web) this.bridgePasses = [this.web];
      this.diveAmount = 0;
      this.defeatedAce = null;
      this.aceRetreatTime = null;
      this.aceExit = null;
      this.aceGemsReleased = false;
      this.environmentTime = 0;
      this.score = 0;
      this.killChain = { count: 0, points: 0, expires: -1 };
      this.hitChain = { count: 0, points: 0, expires: -1 };
      this.clearBonus = null;
      this.hp = this.pilot.maxHp;
      this.bombs = START_BOMBS;
      this.player = { x: 270, y: 790, invincible: 0, lean: 0, horizontalMotion: 0 };
      this.shots = [];
      this.enemies = [];
      this.bullets = [];
      this.particles = [];
      this.sounds = new Set();
      this.bossBlasts = [];
      this.boss = null;
      this.nextBoss = FLOWER_GUARD;
      this.bossDelay = 0;
      this.recovery = null;
      this.gems = [];
      this.specialBonusTimer = 0;
      this.victory = false;
      this.defeatedQueen = null;
      this.escapeTime = null;
      this.clarisTime = null;
      this.weaverExit = null;
      this.blumeExit = null;
      this.queenGemsReleased = false;
      this.gemHold = 0;
      this.wave = 0;
      this.shotTimer = 0;
      this.waveTimer = 0;
      this.warning = 0;
      this.burst = 0;
      this.flash = 0;
    }

    get capture() { return this.web?.struggle || this.boss?.vines?.grab; }

    escapeInput(dir) { if (this.web) web.press(this, dir); else vines.press(this, dir); }

    move(dx, dy) {
      if (this.capture) return;
      const margin = PLAYER_SIZE / 2;
      const previousX = this.player.x;
      this.player.x = clamp(previousX + dx, margin, WIDTH - margin);
      this.player.y = clamp(this.player.y + dy, TOP + margin, BOTTOM - margin);
      this.player.horizontalMotion += this.player.x - previousX;
    }

    protectBossEntrance() {
      if (this.boss?.hp > 0 && !this.victory) this.bossProtection = BOSS_EVENT_PROTECTION_SECONDS;
    }

    get bossChanceSecondsLeft() {
      return Math.max(0, HONEY_CHANCE.limitTicks - (this.bossChanceTicks ?? 0)) / TICKS_PER_SECOND;
    }

    get bossChanceText() {
      return this.bossChanceBonus === null ? '' : 'HONEY CHANCE! +' + this.bossChanceBonus.toLocaleString('en-US');
    }

    canTouchEnemy(enemy) {
      return !enemy.land || this.diveAmount > .25;
    }

    dragMove(dx, dy) {
      const { x, y } = this.player;
      this.move(dx, dy);
      const travelX = this.player.x - x;
      const travelY = this.player.y - y;
      const lengthSquared = travelX * travelX + travelY * travelY;
      if (this.victory || !lengthSquared || this.player.invincible > 0 || this.bossProtection > 0) return;

      if (this.web && web.contact(this, x, y)) return;
      if (this.boss?.vines && vines.contact(this, PLAYER_RADIUS, { x, y })) return;
      if (this.boss?.slam && rain.contact(this, { x, y })) return;
      if (this.pot && lurker.contact(this, PLAYER_RADIUS, { x, y })) return;
      // Check the closest point along the clamped drag, even between simulation ticks.
      const crosses = hazard => {
        const t = clamp(((hazard.x - x) * travelX + (hazard.y - y) * travelY) / lengthSquared, 0, 1);
        return (x + t * travelX - hazard.x) ** 2 + (y + t * travelY - hazard.y) ** 2
          < (PLAYER_RADIUS + hazard.radius) ** 2;
      };
      if (this.bullets.some(crosses) || this.enemies.some(enemy => this.canTouchEnemy(enemy) && crosses(enemy))) this.hit();
    }

    moveWithInput(dt, { dx = 0, dy = 0, slow = false }) {
      const speed = (slow ? this.pilot.slowSpeed : this.pilot.speed) * dt / Math.max(1, Math.hypot(dx, dy));
      this.move(dx * speed, dy * speed);
      const target = clamp(this.player.horizontalMotion / Math.max(1, 180 * dt), -1, 1);
      this.player.lean += (target - this.player.lean) * Math.min(1, dt * 18);
      this.player.horizontalMotion = 0;
    }

    explosion(x, y, count, color = '#ffdb67') {
      for (let i = 0; i < count; i++) {
        const angle = random(0, TAU);
        const speed = random(35, 220);
        this.particles.push({
          x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
          life: random(.2, .65), color, size: random(2, 5),
        });
      }
    }

    awardCombo(chain, windowSeconds) {
      chain.count = this.elapsed <= chain.expires ? chain.count + 1 : 1;
      chain.points = COMBO_POINTS[Math.min(chain.count, COMBO_POINTS.length) - 1];
      chain.expires = this.elapsed + windowSeconds;
      this.score += chain.points;
    }

    // Bridge the gaps between volleys, including Sister's 0.15 s laser pulses.
    bossHitAge() {
      const boss = this.boss;
      if (boss?.kind !== HORNET_QUEEN || boss.hitUntil == null || boss.age >= boss.hitUntil) return null;
      return boss.age - boss.hitStart;
    }

    markBossHit(enemy) {
      if (enemy !== this.boss || enemy.kind !== HORNET_QUEEN) return;
      if (this.bossHitAge() === null) enemy.hitStart = enemy.age;
      enemy.hitUntil = enemy.age + 10 / 60;
    }

    bomb() {
      if (this.capture) return;
      if (this.outcome || this.victory || this.bombs === 0 || this.bossProtection > 0) return;
      this.bombs--;
      this.burst = 1.1;
      this.flash = .42;
      this.player.invincible = Math.max(this.player.invincible, 2);
      this.score += this.bullets.length * 5;
      this.bullets.length = 0;
      this.explosion(this.player.x, this.player.y, 36);
      for (const enemy of this.enemies) {
        if (enemy.kind >= FLOWER_GUARD && enemy.hp > 0) {
          this.markBossHit(enemy);
          this.awardCombo(this.hitChain, .5);
        }
        enemy.hp -= enemy.kind >= FLOWER_GUARD ? 100 : 1000;
        this.explosion(enemy.x, enemy.y, 10);
      }
      this.resolveKills();
    }

    spawn(kind, x, y = -60, phase = 0) {
      const spec = this.enemyTypes[kind];
      const enemy = {
        kind, x, y, base: x, age: 0, phase, hp: spec.hp, maxHp: spec.hp,
        fire: kind >= FLOWER_GUARD ? 1.1 : random(.8, 1.6),
        radius: spec.radius, size: spec.size, turn: 0,
      };
      this.enemies.push(enemy);
      return enemy;
    }

    enemyBullet(x, y, angle, speed, radius, color, weave = null) {
      if (this.bullets.length < BULLET_LIMIT) {
        const bullet = { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius, color };
        if (weave) bullet.weave = weave;
        this.bullets.push(bullet);
      }
    }

    shootEnemy(enemy) {
      if (this.stage === 3) return this.shootSilkwoodEnemy(enemy);
      if (this.stage === 2) return this.shootStreamEnemy(enemy);
      const { x, y } = enemy;
      const aim = Math.atan2(this.player.y - y, this.player.x - x);
      if (enemy.kind === 0) {
        this.enemyBullet(x, y + 15, aim, 155, 6, '#f47fbb');
        enemy.fire += 1.8;
      } else if (enemy.kind === 1) {
        for (let i = -2; i <= 2; i++) this.enemyBullet(x, y + 27, aim + i * .19, 180, 6, '#ac83ff');
        enemy.fire += 1.55;
      } else {
        this.sounds.add('boss-shot');
        const hard = isBossEnraged(enemy);
        if (enemy.kind === HORNET_QUEEN) return this.shootVespa(enemy, hard);
        const count = hard ? 20 : 18;
        for (let i = 0; i < count; i++) {
          this.enemyBullet(x, y + 20, i * TAU / count + enemy.turn, hard ? 155 : 135, 7, hard ? '#f4589c' : '#bd72f4');
        }
        enemy.turn += .27;
        const spread = hard ? 2 : 1;
        for (let i = -spread; i <= spread; i++) this.enemyBullet(x, y + 55, aim + i * .14, 200, 5, '#ff9957');
        enemy.fire += hard ? .60 : .85;
      }
    }

    shootVespa(enemy, hard) {
      // Barrage Editor: separate the flower, counter-rotating crown and aimed fan.
      const wave = enemy.turn++ % 9;
      const x = enemy.x, y = enemy.y + 30;
      if (wave < 2) {
        for (let i = 0; i < 24; i++) {
          const angle = TAU * i / 24;
          this.enemyBullet(x, y, angle + wave * .22, (hard ? 161 : 145) * (.8 + .2 * Math.cos(6 * angle)), 5, '#ff81ba');
        }
        enemy.fire += hard ? .97 : 1.18;
      } else if (wave < 6) {
        const n = hard ? 6 : 5;
        const turn = (wave - 2) * .19;
        for (let i = 0; i < n; i++) {
          const angle = TAU * i / n;
          this.enemyBullet(x, y, angle + turn, 140, 5, '#ff81ba');
          this.enemyBullet(x, y, angle - turn + Math.PI / n, 140, 5, '#83dcff');
        }
        enemy.fire += wave === 5 ? 1.15 : hard ? .46 : .56;
      } else {
        const aim = Math.atan2(this.player.y - y, this.player.x - x);
        const radius = hard ? 2 : 1;
        for (let i = -radius; i <= radius; i++) {
          this.enemyBullet(x, y, aim + i * .22, hard ? 194 : 178, 6, '#ffb347');
        }
        enemy.fire += wave === 8 ? 1.35 : hard ? .61 : .74;
      }
    }

    shootStreamEnemy(enemy) {
      const { x, y, kind } = enemy;
      const down = Math.PI / 2;
      const aim = Math.atan2(this.player.y - y, this.player.x - x);
      if (kind === 0) {
        for (const offset of [-.21, .21]) this.enemyBullet(x, y + 15, aim + offset, 167, 5, '#ff9362');
        enemy.fire += 1.65;
      } else if (kind === 1) {
        for (let i = -1; i <= 1; i++) this.enemyBullet(x + i * 22, y + 22, down + i * .23 + Math.sin(enemy.turn) * .30, 184 + 15 * Math.abs(i), 6, '#f5b95d');
        enemy.turn += .85;
        enemy.fire += 1.22;
      } else if (kind === FLOWER_GUARD) {
        this.sounds.add('boss-shot');
        const hard = isBossEnraged(enemy);
        const count = hard ? 24 : 19;
        // Each pulse expands from the same center; the next wave uses a different phase.
        for (let i = 0; i < count; i++) {
          const angle = i * TAU / count + enemy.turn;
          this.enemyBullet(x, y + 8, angle, hard ? 173 : 139, 6, hard ? '#ffa666' : '#f4cf78');
        }
        enemy.turn += .13;
        enemy.fire += hard ? .52 : .72;
      } else {
        this.sounds.add('boss-shot');
        const hard = isBossEnraged(enemy);
        const gap = ACE_GAPS[enemy.turn++ % ACE_GAPS.length];
        for (let i = 0; i < 8; i++) {
          if (i === gap) continue;
          const origin = x + (i - 3.5) * 9;
          // A row fans out, then all its lanes zigzag together without crossing.
          this.enemyBullet(origin, y + 36, down, hard ? 212 : 188, 5,
            i % 2 ? '#ff83a8' : '#ffb559', { age: 0, origin, lane: 39 + i * 66 });
        }
        enemy.fire += hard ? .62 : .78;
      }
    }

    dive() {
      if (this.outcome || this.victory) return;
      if (this.web) return web.dive(this);
      const bridge = this.bridgePasses.find(pass => pass.state === "warning");
      if (!bridge) return;
      bridge.state = "dived";
      this.sounds.add('menu-confirm');
    }

    advanceArches(dt) {
      let diving = false;
      for (const pass of this.bridgePasses) {
        if (pass.state === 'done') continue;
        const y = pass.origin + this.streamDistance;
        const gap = this.player.y - (y + archY(this.player.x, y));
        if (pass.state === 'waiting' && gap <= GREENHOUSE.speed * DIVE_WINDOW * 1.15 + 32) {
          pass.state = 'warning';
          pass.remaining = DIVE_WINDOW;
        } else if (pass.state === 'warning') {
          pass.remaining = Math.max(0, pass.remaining - dt);
          if (pass.remaining < 1e-9 || gap <= 0) pass.state = 'missed';
        }
        if (pass.state === 'missed' && gap <= 0) {
          pass.state = 'done';
          this.hit();
        } else if (pass.state === 'dived') {
          pass.diveTime += dt;
          if (gap < -64 && pass.diveTime >= .38) {
            pass.state = 'done';
            pass.success = true;
          } else diving = true;
        }
      }
      this.diveAmount = clamp(this.diveAmount + (diving ? dt * 4.5 : -dt * 3.2), 0, 1);
    }

    advanceBridges(dt) {
      let diving = false;
      for (const bridge of this.bridgePasses) {
        const y = bridge.origin + this.streamDistance;
        const gap = this.player.y - (y + 184);
        if (bridge.state === "waiting" && y + 230 > 0 && gap <= 145) {
          bridge.state = "warning";
          bridge.remaining = DIVE_WINDOW;
        } else if (bridge.state === "warning") {
          bridge.remaining = Math.max(0, bridge.remaining - dt);
          if (!bridge.remaining) bridge.state = "missed";
        }
        if (bridge.state === "missed" && gap <= 0) {
          bridge.state = "done";
          if (!this.player.invincible) this.hit();
        }
        if (bridge.state === "dived") {
          bridge.diveTime += dt;
          if (gap < -76 && bridge.diveTime >= .38) bridge.state = "done";
          else diving = true;
        }
        if (bridge.farStart === null && bridge.state === "done" && y + 133 > Math.max(this.player.y + 36, HEIGHT * .70)) {
          bridge.farStart = this.streamDistance;
        }
      }
      this.diveAmount = clamp(this.diveAmount + (diving ? dt * 4.5 : -dt * 3.2), 0, 1);
      // Wait for the deck to pass and the pilot to surface before the fly-in.
      const index = this.powerDrops.length;
      const pass = this.bridgePasses[index];
      if (this.powerEnabled && pass?.farStart != null && !this.diveAmount &&
          pass.origin + this.streamDistance + 100 > this.player.y) {
        const lane = POWER_HONEY_DROPS[1][index][1];
        const travel = ((index === 1 ? lane : WIDTH - lane) - DELIVERY_INSET) / DELIVERY_SPEED;
        this.powerDrops.push([this.elapsed + .35 + DELIVERY_ENTRY + DELIVERY_DESCENT + travel, lane]);
      }
    }

    attackProfile(slow) {
      return ATTACK_PROFILES[this.characterId][slow ? 'slow' : 'fast'][this.powerLevel - 1];
    }

    get laserWidth() { return this.attackProfile(true).width; }

    setPowerLevel(level, announce = false) {
      if (!this.powerEnabled) return;
      const previous = this.powerLevel;
      this.powerLevel = clamp(level, 1, 4);
      if (this.powerLevel < previous) this.powerNoticeUntil = 0;
      if (!announce || this.powerLevel <= previous) return;
      this.powerBonus = false;
      this.powerNoticeUntil = this.elapsed + POWER_NOTICE_SECONDS;
      if (this.powerLevel === 4) this.sounds.delete('power-up');
      this.sounds.add(this.powerLevel === 4 ? 'full-power' : 'power-up');
    }

    // Visual only. The horizontal pass goes through the drop lane at t = 0.
    powerCourier() {
      if (!this.powerEnabled) return null;
      for (const [index, [at, lane]] of this.powerDrops.entries()) {
        const fromLeft = index === 1;
        const distance = (fromLeft ? lane : WIDTH - lane) - DELIVERY_INSET;
        const t = this.elapsed - at;
        const cross = t + distance / DELIVERY_SPEED;
        if (cross < -DELIVERY_ENTRY - DELIVERY_DESCENT || cross > DELIVERY_CROSSING) continue;
        const u = clamp(1 + cross / DELIVERY_DESCENT, 0, 1);
        const descent = u * u * (3 - 2 * u);
        const entry = clamp(1 + (cross + DELIVERY_DESCENT) / DELIVERY_ENTRY, 0, 1);
        // Ease into the turn, then accelerate sideways as the descent levels out.
        const inward = cross < -DELIVERY_DESCENT ? 100 - 220 * (1 - entry) ** 2
          : cross < 0 ? 100 + (DELIVERY_INSET - 100) * descent - DELIVERY_SPEED * DELIVERY_DESCENT * u * u * (1-u)
          : DELIVERY_INSET + cross * DELIVERY_SPEED;
        const bounce = t > 0 && t < .56 ? 56 * Math.sin(t * Math.PI / .28) * (1 - t / .56) ** 2 : 0;
        return {
          x: fromLeft ? inward : WIDTH - inward,
          y: 412 - 197 * (1 - descent) + 9 * Math.sin(t * 7) - bounce,
          size: 188 - 120 * descent, time: this.elapsed, flipX: fromLeft, hover: false,
          altitude: 1 - descent + bounce / 200,
        };
      }
      return null;
    }

    advancePowerHoneys(dt) {
      if (!this.powerEnabled) return;
      const drops = this.powerDrops;
      while (this.nextPowerHoney < drops.length && this.elapsed >= drops[this.nextPowerHoney][0]) {
        const [, x] = drops[this.nextPowerHoney++];
        this.powerHoneys.push({ x, y: 450, age: 0 });
      }
      for (let index = 0; index < this.powerHoneys.length;) {
        const item = this.powerHoneys[index];
        item.age += dt;
        item.y += 40 * dt;
        if (overlaps(item, this.player, 26)) {
          this.powerHoneys.splice(index, 1);
          if (this.powerLevel < 4) this.setPowerLevel(this.powerLevel + 1, true);
          else {
            this.score += 10000;
            this.powerBonus = true;
            this.powerNoticeUntil = this.elapsed + POWER_NOTICE_SECONDS;
            this.sounds.delete('power-up');
            this.sounds.add('full-power');
          }
        } else if (item.y > HEIGHT + POWER_HONEY_SIZE / 2) {
          this.powerHoneys.splice(index, 1);
        } else index++;
      }
    }

    advanceAutoFire(dt, slow) {
      this.laserActive = this.characterId === 1 && slow;
      this.shotTimer -= dt;
      if (this.shotTimer <= 0) {
        this.shootPlayer(slow);
        this.shotTimer += this.attackProfile(slow).interval;
      }
    }

    shootPlayer(slow) {
      this.sounds.add('player-shot');
      const { x, y } = this.player;
      const { pattern, damage } = this.attackProfile(slow);
      if (!pattern) {
        this.laserPulse = true;
        return;
      }
      for (const [offset, vx] of pattern) {
        const shot = { x: x + offset, y: y - (vx ? 28 : 38), vx, vy: vx ? -740 : -780 };
        if (this.characterId === 1 || damage !== 1) shot.damage = damage;
        if (this.characterId === 1 && damage !== 2) shot.sister = true;
        this.shots.push(shot);
      }
    }

    updateSilkwood(dt) {
      // Four more waves after the guardian. Leave time for the last moths to exit.
      if (this.nextBoss === HORNET_QUEEN) {
        this.waveTimer -= dt;
        if (this.waveTimer > 0 || this.wave >= 17) return;
        this.waveTimer += 2;
        const group = this.wave++ - 13;
        if (group === 1) {
          for (const x of [104, 270, 436]) this.spawn(1, x, -64, x / 220);
        } else {
          for (let i = 0; i < 5; i++) {
            const delay = group === 3 ? Math.abs(2 - i) : (group ? 4 - i : i);
            this.spawn(0, 78 + 96 * i, -45 - delay * 37, group + i * .64);
          }
        }
        return;
      }
      this.waveTimer -= dt;
      if (this.waveTimer > 0 || this.wave >= 13) return;
      this.waveTimer += 2.6;
      const wave = this.wave++;
      const mirror = x => wave % 2 ? WIDTH - x : x;
      if ([2, 5, 8, 10].includes(wave)) {
        const lanes = wave === 8 ? [94, 270, 446] : [145, 395];
        lanes.forEach((lane, i) => {
          const spider = this.spawn(1, mirror(lane), -58 - i * 70, i * 1.3);
          // Release the lowest spider first so the trio stays separated.
          spider.releaseOrder = wave === 8 ? 2 - i : i;
        });
      } else {
        // Alternate a diagonal procession, a V and two flanking pairs.
        const shape = wave % 4;
        for (let i = 0; i < 5; i++) {
          if (shape === 3 && i === 2) continue;
          const delay = shape === 1 ? Math.abs(i - 2) : shape === 3 ? i % 2 : i;
          this.spawn(0, mirror(78 + i * 96), -38 - delay * 48, wave + i * .57);
        }
      }
    }

    moveSilkwoodEnemy(enemy, dt) {
      const { kind, age, base, phase } = enemy;
      if (kind === HORNET_QUEEN) {
        const t = Math.max(0, age - 2.5);
        enemy.x = WIDTH / 2 + 136 * Math.sin(t * .98);
        enemy.y = Math.min(238, -110 + age * this.enemyTypes[kind].speed) + 44 * Math.sin(t * 1.96);
      } else if (kind === 0) {
        enemy.x = base + 54 * Math.sin(age * 1.95 + phase);
        enemy.y += this.enemyTypes[kind].speed * dt;
      } else if (kind === 1) {
        this.moveThreadSpider(enemy, dt);
      } else {
        const t = Math.max(0, age - 2.5);
        enemy.x = WIDTH / 2 + 135 * Math.sin(t * .93);
        enemy.y = Math.min(284, -116 + age * 160) + 28 * Math.sin(t * 1.86);
      }
    }

    spiderSound(name, x) {
      this.web.soundX[name] = x;
      this.sounds.add(name);
    }

    moveThreadSpider(e, dt) {
      const { age, phase, base } = e;
      const order = e.releaseOrder ?? Math.round(phase / 1.3);
      const drop = e.dropAge = age - 4 - .3 * order;
      if (drop < 0) {
        e.anchor = clamp(270 + (base - 270) * .59, 151, 389);
        e.x = e.anchor + 15 * Math.sin(age * 3.45 + phase) * Math.min(1, -drop * 5);
        e.y = Math.min(172 + phase * 45, e.y + dt * 156)
          - 2.5 * Math.sin(Math.PI * Math.max(0, 1 + drop * 4));
        return;
      }
      if (!e.snap) {
        e.snap = [e.x, e.y];
        this.spiderSound('web-snap', e.x);
      }
      const fall = Math.min(1, drop / .38);
      e.size = 98 - 26 * fall;
      e.radius = 34 - 9 * fall;
      e.y = e.snap[1] + 110 * fall * fall;
      if (drop < .38) return;

      if (!e.land) {
        e.land = [e.x, e.y];
        e.path = [];
        this.spiderSound('web-land', e.x);
      }
      e.run = drop - .38;
      const t = Math.max(0, e.run - .095);
      e.y = e.land[1] + t * 320 + 5 * Math.sin(t * 11);
      const last = e.x;
      const steer = clamp((this.player.x - e.x) * 1.14, -122, 122);
      const zigzag = 157 * Math.sin(11 * t + 2 * phase) + 40 * Math.sin(t * 36);
      // Leave clearance for the legs along both tree lines.
      e.x = clamp(e.x + dt * Math.min(1, t * 10) * (steer + zigzag), 151, 389);
      e.turn = (e.turn || 0) * .68 + (e.x - last) * .044;
      e.path.unshift([e.x, e.y]);
      if (e.path.length > 11) e.path.pop();
      const beat = Math.floor(e.run * 14);
      if (beat !== e.beat && e.y < 941) {
        e.beat = beat;
        this.spiderSound('web-run' + (beat % 3), e.x);
      }
    }

    shootWeaver(enemy) {
      const { x, y } = enemy;
      const hard = isBossEnraged(enemy);
      const turn = enemy.turn++ % 14;
      this.sounds.add('boss-shot');
      if (turn < 6) {
        // Each spoke bends in the opposite direction to its neighbours.
        for (let i = 0; i < 12; i++) {
          const side = i % 2 ? -1 : 1;
          const angle = i * TAU / 12 + .11 * turn * side;
          this.enemyBullet(x, y, angle, hard ? 178 : 149, 6, side > 0 ? '#fa96ec' : '#a4eaff');
        }
        enemy.fire += turn === 5 ? 1.1 : hard ? .23 : .3;
      } else {
        // Weave crossing fans from the two spools, with a pause before the next web.
        for (const side of [-1, 1]) {
          const origin = x + side * 40;
          const angle = Math.atan2(this.player.y - y, this.player.x - origin);
          const sweep = side * (.49 - (turn - 6) * .14);
          for (let i = -1; i <= 1; i++) {
            this.enemyBullet(origin, y + 10, angle + sweep + i * .38, hard ? 208 : 179, 5,
              side > 0 ? '#ffd460' : '#ff84ab');
          }
        }
        enemy.fire += turn === 13 ? 1.38 : hard ? .18 : .23;
      }
    }

    shootSilkwoodEnemy(enemy) {
      if (enemy.kind === HORNET_QUEEN) return this.shootWeaver(enemy);
      const { kind, x, y } = enemy;
      const aim = Math.atan2(this.player.y - y, this.player.x - x);
      if (kind === 0) {
        // One drifting shot per moth. Aimed fire belongs to the spiders.
        this.enemyBullet(x, y + 12, Math.PI / 2 + .36 * Math.sin(enemy.phase), 172, 6, '#ff89d1');
        enemy.fire += 5;
      } else if (kind === 1) {
        for (let i = -1; i <= 1; i++) this.enemyBullet(x, y + 24, aim + i * .24, 185, 6, '#8defff');
        enemy.fire += 1.9;
      } else {
        this.sounds.add('boss-shot');
        const hard = isBossEnraged(enemy);
        const turn = enemy.turn++ % 8;
        if (turn < 5) {
          // Rotating spokes with open lanes between each group.
          for (let i = 0; i < 12; i++) {
            this.enemyBullet(x, y + 20, i * TAU / 12 + turn * .12, hard ? 177 : 153, 6,
              i % 2 ? '#ffc451' : '#f395ff');
          }
          enemy.fire += turn === 4 ? .96 : hard ? .29 : .38;
        } else {
          for (const side of [-1, 1]) {
            const claw = x + side * 59;
            const angle = Math.atan2(this.player.y - y - 56, this.player.x - claw);
            for (let i = -1; i <= 1; i++) this.enemyBullet(claw, y + 56, angle + i * .26, hard ? 218 : 189, 6, '#9bf6ff');
          }
          enemy.fire += turn === 7 ? 1.32 : hard ? .54 : .68;
        }
      }
    }

    updateStage(dt) {
      if (this.stage === 4) return greenhouse.update(this);
      const midbossAt = this.stage === 3 ? 40 : this.stage === 2 ? 42 : 33;
      if (this.elapsed >= midbossAt) {
        if (this.boss || this.nextBoss === null) return;
        this.bossDelay -= dt;
        if (this.bossDelay <= 0 || (this.stage === 3 && this.bossDelay < 1e-9)) {
          this.boss = this.spawn(this.nextBoss, 270, -110);
          if (isStageBoss(this.nextBoss)) this.bossChanceTicks = 0;
          this.nextBoss = this.nextBoss === FLOWER_GUARD ? HORNET_QUEEN : null;
          this.warning = 2.5;
          this.sounds.add('boss-warning');
          this.hitChain.expires = -1;
          return;
        }
      }
      if (this.stage === 3) return this.updateSilkwood(dt);
      this.waveTimer -= dt;
      if (this.waveTimer > 0) return;
      this.waveTimer += this.stage === 2 ? 2.45 : 2.7;
      this.wave++;
      if (this.stage === 2) {
        this.spawnStreamWave();
        return;
      }
      if (this.wave % 3 === 0) {
        this.spawn(1, 135);
        this.spawn(1, 405, -95, 2);
      } else {
        for (let i = 0; i < 5; i++) this.spawn(0, 70 + i * 100, -40 - i * 26, (this.wave + i) * .9);
      }
    }

    spawnStreamWave() {
      const fromLeft = this.wave % 2 !== 0;
      if (this.wave % 4 === 0) {
        this.spawn(1, 120, -70, .5);
        this.spawn(1, 420, -128, 2);
        return;
      }
      for (let i = 0; i < 5; i++) {
        const x = 78 + i * 77;
        this.spawn(0, fromLeft ? x : WIDTH - x, -40 - i * 35, fromLeft ? 0 : Math.PI);
      }
    }

    advanceEnemies(dt) {
      for (const enemy of this.enemies) {
        enemy.age += dt;
        if (this.stage === 4) {
          greenhouse.move(this, enemy, dt);
          if (enemy.kind === 2 && enemy === this.boss && rain.canStrike(enemy)) {
            const cycle = enemy.vines;
            vines.update(this, enemy, dt);
            if (cycle && cycle !== enemy.vines) rain.nextCycle(enemy);
          }
          continue;
        }
        if (enemy.guard) {
          this.advanceGuard(enemy, dt);
          continue;
        }
        const speed = this.enemyTypes[enemy.kind].speed;
        if (this.stage === 3) {
          this.moveSilkwoodEnemy(enemy, dt);
        } else if (this.stage === 2 && enemy.kind === HORNET_QUEEN) {
          const approach = Math.max(0, enemy.age - 2.7);
          enemy.y = Math.min(192, -110 + enemy.age * speed) + 42 * Math.sin(approach * 2.1);
          enemy.x = 270 + 155 * Math.sin(approach * 1.37);
        } else if (enemy.kind === HORNET_QUEEN) {
          const centerY = 205;
          const entrance = (centerY + 110) / speed;
          if (enemy.age < entrance) {
            enemy.y = -110 + enemy.age * speed;
          } else {
            const phase = (enemy.age - entrance) * TAU / 14;
            enemy.x = WIDTH / 2 + 140 * Math.sin(phase);
            enemy.y = centerY + 64 * Math.sin(phase * 2);
          }
        } else if (enemy.kind === FLOWER_GUARD) {
          enemy.x = 270 + Math.sin(enemy.age * .8) * 95;
          enemy.y = Math.min(235, enemy.y + speed * dt);
        } else {
          enemy.x = clamp(enemy.base + Math.sin(enemy.age * 1.8 + enemy.phase) * 48, 30, 510);
          enemy.y += speed * dt;
        }
        if (!enemy.snap && enemy.y > ENEMY_FIRE_Y && (this.stage !== 3 || enemy.y < 665)) {
          enemy.fire -= dt;
          if (enemy.fire <= 0) this.shootEnemy(enemy);
        }
      }
    }

    damageByShot(enemy, power) {
      if (enemy === this.boss && this.bossProtection > 0) return;
      const previousHp = enemy.hp;
      enemy.hp -= Math.min(previousHp, power);
      if (enemy.kind >= FLOWER_GUARD) {
        if (enemy.hp < previousHp) this.markBossHit(enemy);
        this.sounds.add('boss-hit');
        // Credit whole HP crossed so fractional damage cannot round up the combo per hit.
        const comboHits = Math.ceil(previousHp) - Math.ceil(enemy.hp);
        for (let n = 0; n < comboHits; n++) this.awardCombo(this.hitChain, .5);
      }
    }

    advanceLaser(targets = this.enemies) {
      const { width, damage } = this.attackProfile(true);
      const origin = this.player.y - 38;
      let target = null;
      this.laserEnd = 0;
      for (const enemy of targets) {
        const dx = Math.max(0, Math.abs(this.player.x - enemy.x) - width / 2);
        if (enemy.hp <= 0 || dx > enemy.radius) continue;
        const half = Math.sqrt(enemy.radius ** 2 - dx ** 2);
        const end = Math.min(origin, enemy.y + half);
        if (enemy.y - half > origin || end <= this.laserEnd) continue;
        this.laserEnd = end;
        target = enemy;
      }
      if (target && this.laserPulse) this.damageByShot(target, damage);
      this.laserPulse = false;
    }

    advanceShots(dt, targets = this.enemies) {
      this.shots = this.shots.filter(shot => {
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;
        for (const enemy of targets) {
          if (enemy.hp > 0 && overlaps(shot, enemy, enemy.radius)) {
            this.damageByShot(enemy, shot.damage ?? 1);
            return false;
          }
        }
        return shot.y > TOP - 20 && shot.x > 0 && shot.x < WIDTH;
      });
      if (this.laserActive) this.advanceLaser(targets);
    }

    resolveKills() {
      this.enemies = this.enemies.filter(enemy => {
        if (enemy.hp > 0) return enemy.y < BOTTOM + 120;
        this.score += enemy.points ?? this.enemyTypes[enemy.kind].points;
        if (enemy.kind !== HORNET_QUEEN) this.dropGems(enemy);
        if (enemy.kind >= FLOWER_GUARD) this.defeatBoss(enemy);
        else {
          this.sounds.add('enemy-defeat');
          this.awardCombo(this.killChain, 1.5);
          this.explosion(enemy.x, enemy.y, 18);
        }
        return false;
      });
    }

    dropGems(enemy) {
      const count = [1, 3, 30, 100][enemy.kind];
      // Midbosses and rematches pay out even while the stage continues.
      const bossDrop = enemy.kind === FLOWER_GUARD || isStageBoss(enemy.kind);
      const rotation = random(0, TAU);
      for (let i = 0; i < count; i++) {
        const angle = rotation + i * TAU / count;
        const speed = bossDrop ? random(440, 970) : random(95, 290);
        this.gems.push({ bossDrop, x: enemy.x, y: enemy.y, vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed, age: 0, rotationPhase: Math.random(), glintPhase: angle / TAU, attracted: false });
      }
    }

    advanceGems(dt) {
      const drag = Math.exp(-3 * dt);
      let kept = 0;
      for (const gem of this.gems) {
        gem.age += dt;
        const dx = this.player.x - gem.x, dy = this.player.y - gem.y;
        const distance = Math.hypot(dx, dy);
        const autoCollect = gem.bossDrop || this.victory;
        const inRange = autoCollect ? gem.age >= BOSS_SCATTER_SECONDS
          : gem.age >= .24 && distance <= this.pilot.gemRadius;
        if (!this.gemHold && inRange) gem.attracted = true;
        if (!this.gemHold && gem.attracted) {
          const speed = autoCollect
            ? Math.min(2500, 840 + 8000 * (gem.age - BOSS_SCATTER_SECONDS))
            : this.pilot.gemSpeed;
          const step = speed * dt;
          if (distance <= step + 14) {
            this.score += 500;
            this.sounds.add('gem-pickup');
            continue;
          }
          gem.x += dx / distance * step;
          gem.y += dy / distance * step;
        } else {
          gem.vx *= drag;
          gem.vy = 100 + (gem.vy - 100) * drag;
          gem.x += gem.vx * dt;
          gem.y += gem.vy * dt;
          if (autoCollect) {
            // Bounce inward rather than leaving a row of gems stuck to the edge.
            if (gem.x < 9) gem.vx = Math.abs(gem.vx) * .65;
            if (gem.x > WIDTH - 9) gem.vx = -Math.abs(gem.vx) * .65;
            if (gem.y < 9) gem.vy = Math.abs(gem.vy) * .65;
            if (gem.y > HEIGHT - 9) gem.vy = -85;
            gem.x = clamp(gem.x, 9, WIDTH - 9);
            gem.y = clamp(gem.y, 9, HEIGHT - 9);
          } else gem.x = clamp(gem.x, 8, WIDTH - 8);
        }
        if (gem.y < HEIGHT + 24 || gem.attracted) this.gems[kept++] = gem;
      }
      this.gems.length = kept;
    }

    defeatBoss(enemy) {
      if (enemy.vines) {
        delete enemy.slam;
        if (this.capture) this.player.invincible = 1.5;
        delete enemy.vines;
      }
      this.sounds.add(enemy.kind === HORNET_QUEEN && this.stage === 1 ? 'boss-hit' : 'boss-defeat');
      this.bullets.length = 0;
      this.warning = 0;
      const { x, y } = enemy;
      if (enemy.kind === FLOWER_GUARD) {
        this.bossBlasts.push(
          { x: x - 24, y: y - 15, size: 105, age: 0 },
          { x: x + 34, y: y + 18, size: 130, age: -.16 },
          { x, y, size: 190, age: -.36 },
        );
        this.explosion(x, y, 36);
        this.boss = null;
        this.bossDelay = 16;
        if (this.stage === 3) web.enter(this, 3);
        if (this.powerDrops.length === 2) this.powerDrops.push([this.elapsed + 5, this.stage === 1 ? 380 : 270]);
        this.waveTimer = 1;
        this.recovery = { x, y: Math.max(25, y), origin: clamp(x, 42, WIDTH - 42), age: 0 };
        return;
      }
      if (!isStageBoss(enemy.kind) || this.victory) return;
      if (this.bossChanceTicks !== null && this.bossChanceBonus === null) {
        this.bossChanceBonus = honeyChanceScore(this.bossChanceTicks);
        this.score += this.bossChanceBonus;
      }
      if (this.stage === 2) this.defeatedAce = enemy;
      else this.defeatedQueen = enemy;
      this.victory = true;
      this.boss = null;
      this.flash = this.burst = 0;
      this.laserActive = this.laserPulse = false;
      this.shots.length = 0;
    }

    beginAceEscape({ voiced = false } = {}) {
      if (!this.defeatedAce || this.aceRetreatTime !== null) return;
      this.aceRetreatTime = 0;
      if (voiced) {
        const { x, y } = this.defeatedAce;
        this.aceExit = { x, y, launch: 1.65, clear: 3.7 };
      }
    }

    advanceAceExit(dt) {
      const start = this.aceExit;
      // Allow for roundoff at exact frame boundaries (e.g. 99 ticks = 1.65 s).
      const previous = this.aceRetreatTime + 1e-8;
      this.aceRetreatTime += dt;
      const t = this.aceRetreatTime + 1e-8;
      const ace = this.defeatedAce;
      if (!ace) return;
      // Ease towards center through the two laughs, then take off on また会おうね.
      const u = clamp((t - start.launch) / .85, 0, 1);
      ace.x = start.x + (WIDTH / 2 - start.x) * (.5 - .5 * Math.cos(Math.min(1, t / 1.55) * Math.PI));
      ace.y = start.y + Math.sin(t * 12) * 4 + Math.exp(-((t - 1.56) ** 2) / .012) * 10
        - (start.y + 108) * (.26 * u + .74 * u * u);
      if (previous < start.launch && t >= start.launch) this.sounds.add('queen-escape');
      if (!this.aceGemsReleased && t >= 59 / 30) {
        this.aceGemsReleased = true;
        this.dropGems(ace);
        this.gemHold = this.bossClearDelayMs / 1000;
      }
      if (t >= 2.5) this.defeatedAce = null;
    }

    beginQueenEscape({ shatter = false, voiced = false } = {}) {
      if (!this.defeatedQueen || this.escapeTime !== null) return;
      this.escapeTime = 0;
      if (this.stage === 4 && shatter) this.defeatedQueen.shatterAt = .22;
      this.escapeStartY = this.defeatedQueen.y;
      if (voiced && this.stage === 4) {
        this.blumeExit = { x: this.defeatedQueen.x, launch: 4.1, clear: 5.8 };
      }
      if (voiced && this.stage === 3) {
        this.weaverExit = { x: this.defeatedQueen.x, launch: 92 / 30, clear: 185 / 30 };
      }
      if (voiced && this.stage === 1) {
        this.escapeStartX = this.defeatedQueen.x;
        this.clarisTime = 0;
      }
    }

    advanceBlumeExit(dt) {
      const exit = this.blumeExit;
      const previous = this.escapeTime + 1e-8;
      this.escapeTime += dt;
      const t = this.escapeTime + 1e-8;
      const queen = this.defeatedQueen;
      if (!queen) return;
      const turn = .5 - .5 * Math.cos(Math.min(1, t / 2.35) * Math.PI);
      const u = clamp((t - exit.launch) / .38, 0, 1);
      queen.x = exit.x + (WIDTH / 2 - exit.x) * turn;
      queen.y = this.escapeStartY + 19 * Math.exp(-((t - 4.04) ** 2) / .023)
        - (this.escapeStartY + 163) * (.3 * u + .7 * u * u);
      if (previous < 3.97 && t >= 3.97) this.sounds.add('blume-gust');
      // Leave the gems at takeoff, clear of the departing sprite.
      if (!this.queenGemsReleased && t >= 4.4) this.releaseQueenGems({ ...queen, y: this.escapeStartY + 16 });
      if (u >= 1) this.defeatedQueen = null;
    }

    advanceWeaverExit(dt) {
      const exit = this.weaverExit;
      const previous = this.escapeTime + 1e-8;
      this.escapeTime += dt;
      const t = this.escapeTime + 1e-8;
      const queen = this.defeatedQueen;
      if (!queen) return;
      // Tremble on the first sob, then turn towards center and climb.
      const shake = Math.sin(t * 38) * Math.exp(-((t - .63) ** 2) / .12);
      const turn = .5 - .5 * Math.cos(Math.min(1, t / 2.54) * Math.PI);
      const u = clamp((t - 3.06) / 1.68, 0, 1);
      queen.x = exit.x + (WIDTH / 2 - exit.x) * turn + shake * 4 + 6 * Math.sin(t * 5);
      queen.y = this.escapeStartY + Math.sin(t * 6) * 5 + Math.cos(t * 40) * shake * 3
        + Math.exp(-((t - 2.93) ** 2) / .04) * 10 - (this.escapeStartY + 135) * (.22 * u + .78 * u * u);
      if (previous < exit.launch && t >= exit.launch) this.sounds.add('queen-escape');
      if (!this.queenGemsReleased && t >= 3.6) this.releaseQueenGems();
      if (t >= 4.74) this.defeatedQueen = null;
    }

    advanceClarisTurn(dt) {
      this.clarisTime += dt;
      const t = this.clarisTime;
      const queen = this.defeatedQueen;
      if (t >= CLARIS_LAUNCH - 1e-8) {
        if (this.escapeTime < QUEEN_RETREAT_START) {
          queen.x = this.escapeStartX;
          this.escapeTime = QUEEN_RETREAT_START;
          this.sounds.add('queen-escape');
        }
        return false;
      }
      // Stretch only the turn. Keep the normal acceleration and wing cycle on takeoff.
      this.escapeTime = t < .35 ? t * .28 : t < 1.42 ? .098 + (t - .35) * .277 : .395 + (t - 1.42) * .33;
      const sob = Math.exp(-(((t - .3) / .11) ** 2)) + Math.exp(-(((t - 1.09) / .29) ** 2))
        + Math.exp(-(((t - 1.72) / .17) ** 2));
      queen.x = this.escapeStartX + sob * 3 * Math.sin(48 * t);
      queen.y = this.escapeStartY + 6 * sob + 4 * Math.sin(t * 6);
      return true;
    }

    releaseQueenGems(origin = this.defeatedQueen) {
      this.queenGemsReleased = true;
      this.dropGems(origin);
      this.gemHold = this.bossClearDelayMs / 1000;
      for (const gem of this.gems) {
        gem.x = clamp(gem.x, 9, WIDTH - 9);
        gem.y = clamp(gem.y, 9, HEIGHT - 9);
      }
    }

    advanceEffects(dt) {
      this.bossBlasts = this.bossBlasts.filter(blast => {
        blast.age += dt;
        return blast.age < BOSS_BLAST_DURATION;
      });
      this.particles = this.particles.filter(particle => {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.life -= dt;
        return particle.life > 0;
      });
    }

    hit() {
      if (this.bossProtection > 0 || this.player.invincible > 0) return;
      this.sounds.add('player-hit');
      this.hp--;
      this.setPowerLevel(this.powerLevel - 1);
      this.player.invincible = 2.1;
      this.explosion(this.player.x, this.player.y, 32, '#ff83b1');
      this.bullets = this.bullets.filter(bullet => !overlaps(bullet, this.player, 105));
      if (this.hp === 0) this.outcome = 'over';
    }

    advanceHazards(dt) {
      const { player } = this;
      this.bullets = this.bullets.filter(bullet => {
        bullet.x += bullet.vx * dt;
        const weave = bullet.weave;
        if (weave) {
          weave.age += dt;
          const spread = Math.min(1, weave.age / .82);
          const phase = (weave.age * 1.55 + .25) % 1;
          const offset = 16 * (1 - 4 * Math.abs(phase - .5));
          bullet.x = weave.origin + (weave.lane + offset - weave.origin) * spread;
        }
        bullet.y += bullet.vy * dt;
        return bullet.x > -30 && bullet.x < WIDTH + 30 && bullet.y > TOP - 100 && bullet.y < BOTTOM + 30;
      });
      if (this.capture || player.invincible > 0 || this.bossProtection > 0) return;
      if (this.boss?.vines && vines.contact(this, PLAYER_RADIUS)) return;
      if (this.boss?.slam && rain.contact(this)) return;
      if (this.pot && lurker.contact(this, PLAYER_RADIUS)) return;
      const touchingEnemy = this.enemies.some(enemy =>
        this.canTouchEnemy(enemy) && overlaps(enemy, player, enemy.radius + PLAYER_RADIUS));
      if (touchingEnemy || this.bullets.some(bullet => overlaps(bullet, player, bullet.radius + PLAYER_RADIUS))) {
        this.hit();
      }
    }

    advanceRecovery(dt) {
      const item = this.recovery;
      if (item) {
        item.age += dt;
        item.y += (item.fallSpeed ?? 90) * dt;
        item.x = item.origin + 40 * Math.sin(item.age * 2);
        if (overlaps(item, this.player, 32)) {
          if (this.hp === this.pilot.maxHp) {
            this.score += 50000;
            this.specialBonusTimer = 2;
            this.sounds.add('special-bonus');
          } else {
            this.hp = Math.min(this.pilot.maxHp, this.hp + 5);
            this.sounds.add('hp-recovery');
          }
          this.recovery = null;
        } else if (item.y > HEIGHT + 28) this.recovery = null;
      }
    }

    update(dt, input = {}) {
      if (this.outcome || (this.defeatedQueen && this.escapeTime === null) || (this.defeatedAce && this.aceRetreatTime === null)) return;
      this.advanceEffects(dt);
      if (this.web?.struggle) return web.struggle(this, dt);
      this.specialBonusTimer = Math.max(0, this.specialBonusTimer - dt);
      this.warning = Math.max(0, this.warning - dt);
      this.burst = Math.max(0, this.burst - dt);
      this.flash = Math.max(0, this.flash - dt);
      if (this.stage === 2 || this.stage === 3) this.environmentTime += dt;
      if (this.victory) {
        if (this.clarisTime !== null && this.advanceClarisTurn(dt)) return;
        if (this.aceExit) this.advanceAceExit(dt);
        else if (this.defeatedAce) {
          const time = this.aceRetreatTime += dt;
          if (time >= .21 && !this.aceGemsReleased) {
            this.aceGemsReleased = true;
            this.dropGems(this.defeatedAce);
            this.gemHold = this.bossClearDelayMs / 1000;
            this.sounds.add('queen-escape');
          }
          if (time >= .42) this.defeatedAce.y -= (130 + 1100 * (time - .42)) * dt;
          if (this.defeatedAce.y < -this.defeatedAce.size) this.defeatedAce = null;
        }
        if (this.blumeExit) this.advanceBlumeExit(dt);
        else if (this.weaverExit) this.advanceWeaverExit(dt);
        else if (this.stage === 4 && this.escapeTime !== null) {
          const at = this.defeatedQueen?.shatterAt;
          if (this.escapeTime < at && this.escapeTime + dt >= at) this.sounds.add('Mantis_Blume_Shatter');
          this.escapeTime += dt;
          if (!this.queenGemsReleased && this.escapeTime >= 2.31) this.releaseQueenGems();
          if (this.defeatedQueen && this.escapeTime >= 2.31) {
            const u = Math.min(1,(this.escapeTime-2.31)/.72);
            this.defeatedQueen.y = this.escapeStartY - (this.escapeStartY + 195) * (.3*u+.7*u*u);
            if (u === 1) this.defeatedQueen = null;
          }
        } else if (this.escapeTime !== null) {
          const previous = this.escapeTime;
          this.escapeTime += dt;
          if (previous < QUEEN_RETREAT_START && this.escapeTime >= QUEEN_RETREAT_START) this.sounds.add('queen-escape');
          if (this.defeatedQueen) {
            if (!this.queenGemsReleased && this.escapeTime >= QUEEN_TURN_FRAME_SECONDS + VESPA_PROFILE_SECONDS) this.releaseQueenGems();
            this.defeatedQueen.y = this.escapeStartY - 1300 * Math.max(0, this.escapeTime - QUEEN_RETREAT_START) ** 2;
            if (this.defeatedQueen.y < -this.defeatedQueen.size) this.defeatedQueen = null;
          }
        }
        this.moveWithInput(dt, input);
        this.advanceGems(dt);
        this.gemHold = Math.max(0, this.gemHold - dt);
        if ((!this.aceExit || this.aceRetreatTime + 1e-8 >= this.aceExit.clear)
          && (!this.blumeExit || this.escapeTime + 1e-8 >= this.blumeExit.clear)
          && (!this.weaverExit || this.escapeTime + 1e-8 >= this.weaverExit.clear)
          && (this.clarisTime === null || this.clarisTime >= CLARIS_EXIT_END)
          && !this.defeatedQueen && !this.defeatedAce && (this.escapeTime === null || this.escapeTime >= 1.95) && !this.gemHold && !this.gems.length && !this.bossBlasts.length) {
          this.clearBonus = { life: this.hp * 2000, bomb: this.bombs * 10000 };
          this.score += this.clearBonus.life + this.clearBonus.bomb;
          this.outcome = 'clear';
        }
        return;
      }
      this.elapsed += dt;
      // Only active combat reaches here. The spawn tick and the entire barrier are free.
      if (this.bossChanceTicks !== null && this.bossProtection === 0) {
        this.bossChanceTicks += Math.round(dt * TICKS_PER_SECOND);
      }
      const finalBoss = this.boss?.kind === HORNET_QUEEN;
      const speed = this.stage === 2 ? (finalBoss ? ACE_STREAM_SPEED : STREAM_SPEED) : finalBoss ? 190 : 76;
      const tileHeight = this.stage === 2 ? STREAM_PATTERN_HEIGHT : TILE_HEIGHT;
      this.scroll = (this.scroll + speed * dt) % tileHeight;
      if (this.stage === 2) this.streamDistance += speed * dt;
      this.player.invincible = Math.max(0, this.player.invincible - dt);
      const { x: fromX, y: fromY } = this.player;
      this.moveWithInput(dt, input);
      if (this.stage === 4) {
        if (!this.boss) this.streamDistance += GREENHOUSE.speed * dt;
        this.advanceArches(dt);
        lurker.update(this, GREENHOUSE);
      } else if (this.web) {
        if (web.update(this, dt, fromX, fromY)) return;
      } else if (this.bridgePasses.length) this.advanceBridges(dt);
      if (this.gems.length) this.advanceGems(dt);
      this.advanceRecovery(dt);

      this.advancePowerHoneys(dt);
      if (!this.capture) this.advanceAutoFire(dt, input.slow);
      this.updateStage(dt);
      this.advanceEnemies(dt);
      this.advanceShots(dt);
      if (this.boss?.slam) rain.shoot(this);
      this.resolveKills();
      if (!this.victory) this.advanceHazards(dt);
      const remaining = this.bossProtection - dt;
      this.bossProtection = remaining > 1e-9 ? remaining : 0;
    }
  }

  return {
    CLARIS_LAUNCH, CLARIS_EXIT_END, GREENHOUSE, archFrame, archY, HONEY_CHANCE, honeyChanceScore, TICKS_PER_SECOND, isStageBoss,
    Game, PILOTS, WIDTH, HEIGHT, TOP, BOTTOM, TILE_HEIGHT, PLAYER_SIZE, PLAYER_RADIUS, START_LIFE, BULLET_LIMIT, POWER_HONEY_SIZE, POWER_NOTICE_SECONDS,
    SILKWOOD_ENEMIES, FLOWER_GUARD, HORNET_QUEEN, BOSS_BLAST_DURATION, BOSS_EVENT_PROTECTION_SECONDS, STREAM_TILE_HEIGHT, STREAM_PATTERN_HEIGHT, STREAM_BRIDGE_ORIGINS, DIVE_WINDOW, QUEEN_TURN_FRAME_SECONDS, VESPA_PROFILE_SECONDS, QUEEN_RETREAT_START, isBossEnraged,
  };
})();

if (typeof module !== 'undefined') module.exports = HoneyBeeGame;
