const HoneyBeeRenderer = (() => {
  const { WIDTH, HEIGHT, TILE_HEIGHT, POWER_HONEY_SIZE, POWER_NOTICE_SECONDS, PLAYER_SIZE, PLAYER_RADIUS, HORNET_QUEEN, BOSS_BLAST_DURATION, DIVE_WINDOW, QUEEN_TURN_FRAME_SECONDS, QUEEN_RETREAT_START } = HoneyBeeGame;
  const art = './assets/images/avif/';
  const GEM_DISPLAY_SIZE = 18 * 1.25;

  // Preserve the prototype's padding and body alignment when cutting the AVIF sheets.
  const FLIGHT = [
    { source: [157, 13, 236, 455], target: [27, 4, 47, 92] },
    { source: [619, 16, 306, 452], target: [20, 5, 61, 90] },
    { source: [1080, 15, 380, 453], target: [12, 5, 76, 90] },
    { source: [105, 528, 333, 452], target: [17, 5, 66, 90] },
    { source: [626, 528, 285, 453], target: [22, 5, 57, 90] },
    { source: [1155, 528, 220, 454], target: [27, 5, 44, 91] },
  ];
  const TURN = [
    [126, 13, 286, 452], [615, 15, 288, 455], [1128, 14, 253, 455],
    [151, 526, 241, 455], [636, 528, 257, 453], [1119, 528, 289, 453],
  ];
  const { VESPA_PROFILE_SECONDS } = HoneyBeeGame;
  const QUEEN_HOVER_FRAME_SECONDS = .057;
  const QUEEN_REAR_FLAP_FRAME_SECONDS = .052;
  const BLAST = [
    [323, 478, 71, 72], [399, 464, 122, 98], [2, 567, 150, 104],
    [157, 562, 167, 109], [334, 571, 137, 103], [478, 581, 142, 87],
  ];

  const HONEY_FLIGHT_INTERVAL = .06;
  const SISTER_FLIGHT_INTERVAL = .08;
  function flightFrame(seconds) {
    return Math.floor(seconds / HONEY_FLIGHT_INTERVAL) % FLIGHT.length;
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Image load failed: ' + url));
      image.src = url;
    });
  }

  function rasterize(image, source, width, height, target = [0, 0, width, height]) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, ...source, ...target);
    return canvas;
  }

  function centered(source, size, scale, top) {
    const width = Math.round(source[2] * scale);
    const height = Math.round(source[3] * scale);
    return [Math.round((size - width) / 2), top ?? Math.round((size - height) / 2), width, height];
  }

  async function createRenderer({ field, backdrop, titleHoney, bossPortrait, honeyPortrait, onAsset, bridgeEnabled = true, bridgeGuide = false }) {
    const load = name => loadImage(art + name).finally(onAsset);
    const [pilotSheet, turnSheet, enemySheet, queenSheet, queenRetreatSheet, effectSheet, garden, blinkSheet, titleSheet, vespa, itemSheet, gemArt, hpHoneyImage] = await Promise.all([
      load('honey_bee_girl.avif'),
      load('honey_bee_girl_02.avif'),
      loadImage('./assets/images/stage01-flight.webp').finally(onAsset),
      load('vespa_motion_01.avif'),
      load('vespa_motion_02.avif'),
      load('effects_01.avif'),
      load('background_01.avif'),
      load('honey_blink_01.avif'),
      load('honey_title_blink.avif'),
      loadBossFaces('vespa').finally(onAsset),
      load('item_01.avif'),
      load('honey_gem.avif'),
      loadImage('./assets/bonus/sky-dash/hp_honey_rotation_64.png').catch(() => null),
    ]);
    const [sisterSheet, sisterBlinkSheet] = await Promise.all([
      load('sister_player.avif').catch(() => null),
      load('sister_blink_01.avif').catch(() => null),
    ]);
    const hpHoneyArt = hpHoneyImage?.naturalWidth === 768 && hpHoneyImage.naturalHeight === 384
      ? { image: hpHoneyImage, rotating: true } : null;
    const sisterCell = i => [i % 5 * 388, Math.floor(i / 5) * 512, 388, 512];
    const sisterFlight = sisterSheet && Array.from({length:6}, (_,i) =>
      rasterize(sisterSheet, sisterCell(9+i), 100, 100, [13,1,74,98]));
    const skyFlights = [null, null];
    let powerHoneyArt;
    let powerHoneyLoad;
    function loadPowerHoney() {
      const root = './assets/images/power-honey/';
      async function loadSized(name, width, height) {
        const image = await loadImage(root + name);
        if (image.naturalWidth !== width || image.naturalHeight !== height) throw new Error('Invalid POWER HONEY image');
        return image;
      }
      powerHoneyLoad ??= loadSized('power_honey_rotation_64.png', 768, 384)
        .then(image => ({ image, rotating: true }))
        .catch(() => loadSized('power_honey_front.png', 64, 64).then(image => ({ image, rotating: false })))
        .then(art => { powerHoneyArt = art; return true; }, () => false);
      return powerHoneyLoad;
    }

    let skyFlightLoad;
    function loadSkyPilots() {
      skyFlightLoad ??= Promise.all(['honey', 'sister'].map(async (name, id) => {
        try {
          const image = await loadImage('./assets/bonus/sky-dash/' + name + '-flight.png');
          if (image.naturalWidth !== 448 || image.naturalHeight !== 224) throw new Error('Invalid Sky Dash flight atlas');
          skyFlights[id] = Array.from({ length: 8 }, (_, i) => rasterize(image,
            [i % 4 * 112, Math.floor(i / 4) * 112, 112, 112], PLAYER_SIZE, PLAYER_SIZE));
        } catch (error) {
          console.warn('Using pixel flight art for ' + name, error);
        }
      }));
      return skyFlightLoad;
    }
    function playerImage(game, time, frames) {
      if (frames) return frames[Math.floor(time * 25) % frames.length];
      if (game.characterId === 1) return sisterFlight[Math.floor(time / SISTER_FLIGHT_INTERVAL) % 6];
      return playerFrames[flightFrame(time)];
    }
    function flightCacheBytes(game, frames) {
      return ((frames || (game.characterId === 1 ? sisterFlight : playerFrames))?.length || 0) * PLAYER_SIZE ** 2 * 4;
    }
    const playerFrames = FLIGHT.map(({ source, target }) => rasterize(pilotSheet, source, PLAYER_SIZE, PLAYER_SIZE, target));
    const enemyShadowMasks = new WeakMap();
    const enemies = createEnemyFlight(enemySheet, 1, enemyShadowMasks);
    let stageTwo, stageTwoLoad;
    async function loadStreamBridge() {
      if (!bridgeEnabled) return null;
      try {
        const folder = './assets/stage02/';
        const [back, deck] = await Promise.all([loadImage(folder + 'bridge_back_piers.png'),
          loadImage(folder + 'bridge_front_deck.png')]);
        const views = await Promise.all([loadImage(folder + 'bridge_pier_views.png'),
          loadImage(folder + 'bridge_deck_views.png')]).catch(() => null);
        return createStreamBridge(back, deck, views);
      } catch (error) {
        console.warn('Stage 2 bridge unavailable', error);
        return null;
      }
    }
    async function loadBossFaces(name, suffix = '') {
      async function frames(pose) {
        const sheet = await loadImage(art + name + '_hud_' + pose + suffix + '.avif');
        const size = sheet.naturalHeight;
        if (sheet.naturalWidth !== size * 3) throw new Error('Invalid boss HUD sheet');
        return Array.from({ length: 3 }, (_, i) => rasterize(sheet, [i * size, 0, size, size], 512, 512));
      }
      const [blink, hit] = await Promise.all([frames('blink'), frames('hit').catch(() => null)]);
      return { blink, hit };
    }

    // Both levels share the flight atlas and portraits. The hive needs no greenhouse scenery.
    let blumeArt, blumeLoad;
    function loadBlume() {
      blumeLoad ??= Promise.all([
        loadImage('./assets/stage04/blume.webp'), loadBossFaces('mantis', '_01'),
      ]).then(([flight, faces]) => {
        blumeArt = { ...createBlumeArt(flight), faces };
        return true;
      }).catch(error => {
        blumeLoad = null;
        throw error;
      });
      return blumeLoad;
    }

    let greenhouse, greenhouseLoad;
    function loadGreenhouse() {
      greenhouseLoad ??= Promise.all([
        loadImage(art + 'greenhouse_bg_01.avif'),
        loadImage('./assets/stage04/arch_shadow.png'),
        loadImage('./assets/stage04/arch_views.png'),
        loadImage(art + 'greenhouse_enemy_01.avif'),
        loadImage(art + 'greenhouse_enemy_02.avif'),
        loadImage('./assets/stage04/fleischfresser.avif'),
        loadImage('./assets/stage04/fleischfresser_02.avif'),
        loadImage('./assets/stage04/fleischfresser_03.avif'),
        loadBlume(),
        loadImage('./assets/stage04/lilies.webp'),
        loadImage('./assets/stage04/pot_lurker.png'),
        loadImage('./assets/stage04/pot_lurker_vine.png'),
      ]).then(([map, shadow, steel, small, medium, core, buds, grip, , lilies, potEyes, potVine]) => {
        const beam = document.createElement('canvas');
        beam.width = WIDTH;
        beam.height = shadow.height;
        if (steel.width !== 7 * WIDTH || steel.height !== 7 * beam.height) throw new Error('Invalid arch atlas');
        const vines = createVineArt(core, buds, grip);
        greenhouse = { map, lilies, potEyes, potVine, shadow, steel, beam: beam.getContext('2d'),
          ...createGreenhouseArt(small, medium, vines, blumeArt.blume) };
        return true;
      }).catch(error => {
        console.warn('Greenhouse load failed', error);
        greenhouseLoad = null;
        return false;
      });
      return greenhouseLoad;
    }

    function drawArch(y) {
      const { steel, beam } = greenhouse;
      const height = beam.canvas.height;
      const view = HoneyBeeGame.archFrame(y);
      const frame = Math.floor(view);
      const mix = view - frame;
      // Blend premultiplied colours on a transparent surface, keeping both anchors fixed.
      beam.clearRect(0, 0, WIDTH, height);
      beam.globalCompositeOperation = 'lighter';
      for (let i = frame; i <= frame + 1 && i < 49; i++) {
        beam.globalAlpha = i === frame ? 1 - mix : mix;
        beam.drawImage(steel, i % 7 * WIDTH, Math.floor(i / 7) * height, WIDTH, height, 0, 0, WIDTH, height);
      }
      ctx.drawImage(beam.canvas, 0, y);
    }

    // Five patches from the 540 x 863 tile. Each of the 192 frames spans five 80 x 60 cells.
    const lilyPatches = [[74,58], [398,222], [414,450], [50,517], [465,748]];
    function drawGreenhouse(game) {
      const { tile, top } = HoneyBeeGame.GREENHOUSE;
      const distance = Math.round(game.streamDistance);
      const frame = Math.floor(game.elapsed * 24) % 192;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      for (let y = (top + distance) % tile - tile; y < HEIGHT; y += tile) {
        ctx.drawImage(greenhouse.map, 0, y, WIDTH, tile);
        if (reducedMotion.matches) continue;
        for (const [index, [x, offset]] of lilyPatches.entries()) {
          const dest = y + offset;
          if (dest >= HEIGHT || dest + 60 <= 0) continue;
          ctx.drawImage(greenhouse.lilies, (frame % 8 * 5 + index) * 80, Math.floor(frame / 8) * 60,
            80, 60, x, dest, 80, 60);
        }
      }
      ctx.restore();
      if (game.pot) PotLurker.draw(ctx, game.pot, greenhouse.potEyes, greenhouse.potVine);
      const arches = [];
      for (const pass of game.bridgePasses) {
        const y = pass.origin + distance;
        if (y >= HEIGHT || y + greenhouse.shadow.height <= 0) continue;
        ctx.drawImage(greenhouse.shadow, 0, y);
        arches.push(y);
      }
      return arches;
    }

    let silkwood, silkwoodLoad;
    function loadSilkwood() {
      if (!silkwoodLoad) {
        const names = ['silkwood_bg', 'mist_moth', 'thread_spider', 'arachne_guardian',
          'silk_weaver_motion_01', 'silk_weaver_motion_02'];
        silkwoodLoad = Promise.all([...names.map(name => loadImage(art + name + '.avif')), loadBossFaces('weaver', '_02')])
          .then(async ([map, moth, spider, guard, battle, escape, faces]) => {
          const specs = HoneyBeeGame.SILKWOOD_ENEMIES;
          silkwood = createSilkwoodLandscape(map, [moth, spider, guard], specs.map(spec => spec.size));
          const size = specs[HORNET_QUEEN].size;
          function sequence(sheet) {
            const width = sheet.width / 6;
            const target = Math.round(size * width / sheet.height);
            return Array.from({length: 6}, (_, i) => {
              const frame = document.createElement('canvas');
              frame.width = frame.height = size;
              const brush = frame.getContext('2d');
              brush.imageSmoothingQuality = 'high';
              brush.drawImage(sheet, i * width, 0, width, sheet.height,
                Math.round((size - target) / 2), 0, target, size);
              return frame;
            });
          }
          silkwood.web = await createSilkWebArt(loadImage, spider, field, reducedMotion);
          silkwood.weaver = sequence(battle);
          silkwood.escape = sequence(escape);
          silkwood.faces = faces;
          for (const image of [...silkwood.frames.flat(), ...silkwood.weaver, ...silkwood.escape]) {
            shadowMask(image, enemyShadowMasks, '#1b1028');
          }
          return true;
        }).catch(error => {
          silkwoodLoad = null;
          console.warn('Silkwood load failed', error);
          return false;
        });
      }
      return silkwoodLoad;
    }

    function loadStageTwo() {
      stageTwoLoad ??= Promise.all([
        loadImage(art + 'stage2_forest_stream_loop.webp'),
        loadImage(art + 'stage2_forest_trees_overlay.avif'),
        loadImage('./assets/images/stage02-flight.webp'),
        loadImage(art + 'dragonfly_ace.avif'),
        loadStreamBridge(),
        loadImage(art + 'dragonfly_ace_02.avif').catch(() => null),
        loadBossFaces('ace').catch(() => null),
      ]).then(([tile, trees, streamSheet, aceSheet, bridge, aceRetreatSheet, ace]) => {
        const streamEnemies = createEnemyFlight(streamSheet, 2, enemyShadowMasks);
        const aceFrames = Array.from({ length: 6 }, (_, i) => {
          const rect = [362 * i, 84, 362, 572];
          return rasterize(aceSheet, rect, 190, 190, centered(rect, 190, 184 / rect[3]));
        });
        const retreatFrames = aceRetreatSheet ? Array.from({ length: 6 }, (_, i) => {
          const rect = [362 * i, 84, 362, 572];
          return rasterize(aceRetreatSheet, rect, 190, 190, centered(rect, 190, 184 / rect[3]));
        }) : aceFrames;
        stageTwo = { streamEnemies, aceFrames, retreatFrames, bridge, draw: createStreamLandscape(tile, trees),
          ace: ace ?? { blink: [rasterize(aceSheet, [61, 81, 238, 238], 240, 240)] } };
        return true;
      }).catch(error => {
        console.warn('Stage 2 assets could not load', error);
        stageTwoLoad = null;
        return false;
      });
      return stageTwoLoad;
    }
    let hive, hiveLoad, hive2D;
    function loadHive(original = false) {
      if (hiveLoad && hive2D === original) return hiveLoad;
      hive2D = original;
      const files = ['hall','room','seat','body','wings', ...Array.from({length:12}, (_, i) => 'queen-' + i)];
      // The lightweight setting overrides all three individual preview flags.
      const options = new URLSearchParams(location.search);
      const shaftMode = original ? 'original' : options.get('shaft');
      const shaftReady = shaftMode === 'original' || (reducedMotion.matches && !shaftMode)
        ? null : globalThis.HBGShaft?.prepare(shaftMode === 'half');
      const originalRoom = original || options.get('throne') === 'original';
      const hallReady = original || options.get('hall') === 'original' ? null : globalThis.RoyalHall?.load().catch(error => {
        console.warn('Using original corridors', error);
        return null;
      });
      const throneReady = originalRoom ? null : globalThis.HBGThroneV3?.prepare();
      const pending = hiveLoad = Promise.all([
        loadStageTwo(), loadSilkwood(), loadBlume(), loadImage(art + 'hornet_queen_02.avif'),
        loadBossFaces('queen', '_01'),
        Promise.all(['01','02'].map(id => loadImage(art + 'queen_portrait_' + id + '.avif'))),
        loadImage('./assets/stage05/hornet_guard.png'), ...files.map(name => loadImage('./assets/stage05/' + name + '.png'))
      ]).then(async ([aceReady, weaverReady, , queen, queenFaces, portraits, guard, ...images]) => {
        if (!aceReady || !weaverReady) throw new Error('Missing rematch assets');
        let audienceMotion;
        if (location.protocol !== 'file:' && !reducedMotion.matches) {
          try {
            const { createQueenAudienceMotion } = await import('./queen-event-portrait.mjs?v=20261222-9');
            audienceMotion = portraits.map((sheet, i) => createQueenAudienceMotion(sheet, i === 1));
          } catch (error) {
            console.warn('Queen audience motion unavailable', error);
          }
        }
        const royal = Array.from({length:6}, (_, i) =>
          rasterize(queen, [i*362,45,362,650],180,180,[43,6,94,168]));
        const [room, hall, shaft] = await Promise.all([throneReady, hallReady, shaftReady]);
        if (pending !== hiveLoad) return false;
        hive = {
          draw: createHiveLandscape(ctx, images, room, hall, reducedMotion, shaft),
          guards: [0,1,2].map(pose => {
            const frame = document.createElement('canvas');
            const size = frame.width = frame.height = HIVE_ROUTE.guard.size;
            const brush = frame.getContext('2d');
            brush.imageSmoothingQuality = 'high';
            const w = guard.width / 3;
            for (const i of [0,1,2].filter(i => i !== pose).concat(pose)) {
              brush.globalAlpha = i === pose ? 1 : i === 1 ? .24 : pose === 1 ? .15 : .055;
              brush.drawImage(guard,i*w,0,w,w,0,Math.round(size*.07),size,size);
            }
            return frame;
          }),
          frames: [queenFrames,stageTwo.aceFrames,silkwood.weaver,royal],
          portraits, audienceMotion, queen: queenFaces
        };
        for (const frame of [...hive.guards,...hive.frames.flat()]) shadowMask(frame, enemyShadowMasks, '#190e2a');
        return true;
      }).catch(error => {
        console.warn('Stage 5 assets could not load', error);
        if (pending === hiveLoad) hiveLoad = null;
        return false;
      });
      return hiveLoad;
    }
    function vespaFrames(sheet) {
      const w = sheet.width / 3, h = sheet.height / 2;
      return Array.from({length: 6}, (_, i) => rasterize(sheet,
        [i % 3 * w, Math.floor(i / 3) * h, w, h], 180, 180, [39, 3, 107, 178]));
    }
    const queenFrames = vespaFrames(queenSheet);
    const queenRetreatFrames = vespaFrames(queenRetreatSheet);
    function gridFrames(sheet, size) {
      const w = sheet.width / 3, h = sheet.height / 2;
      const scale = size / Math.max(w, h);
      return Array.from({ length: 6 }, (_, n) => {
        const rect = [(n % 3) * w, Math.floor(n / 3) * h, w, h];
        return rasterize(sheet, rect, size, size, centered(rect, size, scale));
      });
    }
    const items = gridFrames(itemSheet, 54);
    const gemSprite = rasterize(gemArt, [0, 0, gemArt.width, gemArt.height], 18, 18);
    // Cache the narrow diagonal reflection inside the original silhouette.
    const gemGlints = Array.from({ length: 8 }, (_, step) => {
      const frame = rasterize(gemSprite, [0, 0, 18, 18], 18, 18);
      const brush = frame.getContext('2d');
      brush.globalCompositeOperation = 'source-atop';
      for (let y = 0; y < 18; y++) {
        const x = step * 4 - Math.floor(y / 2);
        brush.fillStyle = '#fff8c866';
        brush.fillRect(x - 1, y, 4, 1);
        brush.fillStyle = '#fffff5db';
        brush.fillRect(x, y, 2, 1);
      }
      return frame;
    });
    let gemAtlas;
    const liveGemDraw = HoneyGemArt.createLiveDrawer(GEM_DISPLAY_SIZE);
    try { gemAtlas = HoneyGemArt.bake(); }
    catch (error) { console.warn('Using honey gem image fallback', error); }
    const blasts = BLAST.map(source => rasterize(effectSheet, source, 180, 180, centered(source, 180, 180 / Math.max(source[2], source[3]))));
    const background = rasterize(garden, [0, 342, garden.width, 1098], WIDTH, TILE_HEIGHT);
    // Paint enough repeats to cover the field throughout a whole scroll cycle.
    backdrop.height = Math.ceil((HEIGHT + TILE_HEIGHT) / TILE_HEIGHT) * TILE_HEIGHT;
    backdrop.style.height = (backdrop.height / HEIGHT * 100) + '%';
    const scenery = backdrop.getContext('2d', { alpha: false });
    scenery.imageSmoothingEnabled = false;
    for (let y = 0; y < backdrop.height; y += TILE_HEIGHT) scenery.drawImage(background, 0, y);
    scenery.fillStyle = 'rgba(25,20,44,.10)';
    scenery.fillRect(0, 0, WIDTH, backdrop.height);
    const ctx = field.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const titleContext = titleHoney.getContext('2d');
    titleContext.imageSmoothingEnabled = false;
    const titleFrames = Array.from({ length: 6 }, (_, index) => {
      const left = [58, 541, 1023][index % 3];
      return rasterize(titleSheet, [left, Math.floor(index / 3) * 512, 448, 500], 448, 500);
    });
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let lastTitleFrame = -1;
    let lastBounce = 0;
    const portraitContext = bossPortrait.getContext('2d');
    portraitContext.imageSmoothingEnabled = false;
    const bulletSprites = new Map();
    let previousBackground = -1;
    const face = honeyPortrait.getContext('2d');
    face.imageSmoothingEnabled = false;
    // Keep the open portrait still. Only the eyes change between the six supplied poses.
    const sisterFaces = sisterBlinkSheet && Array.from({ length: 6 }, (_, i) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 362;
      const brush = canvas.getContext('2d');
      brush.imageSmoothingEnabled = true;
      brush.imageSmoothingQuality = 'high';
      // Place the eyes at Honey's HUD eye line and crop below the shoulders.
      brush.drawImage(sisterBlinkSheet, 0, 0, 512, 512, -36, 10, 452, 452);
      if (i) {
        brush.save();
        brush.beginPath();
        brush.rect(116, 182, 160, 70);
        brush.clip();
        brush.drawImage(sisterBlinkSheet, i % 3 * 512, Math.floor(i / 3) * 512, 512, 512, -36, 10, 452, 452);
        brush.restore();
      }
      return canvas;
    });
    let previousBlink = -1;
    let previousPilot = -1;

    function drawBlink(time, pilot) {
      const phase = time % 2.6;
      const frame = phase < 2.3 ? 0 : Math.min(5, 1 + Math.floor((phase - 2.3) / .06));
      const t = time % 2.64;
      const sisterFrame = t < 2.2 ? 0 : t < 2.25 ? 1 : t < 2.29 ? 2 : t < 2.37 ? 3 : t < 2.44 ? 4 : 5;
      const current = pilot === 1 ? sisterFrame : frame;
      if (pilot === previousPilot && current === previousBlink) return;
      if (pilot !== previousPilot) honeyPortrait.classList.toggle('sister', pilot === 1);
      previousPilot = pilot;
      previousBlink = current;
      face.clearRect(0, 0, 362, 362);
      if (pilot === 1) {
        if (sisterFaces) face.drawImage(sisterFaces[current], 0, 0);
        return;
      }
      face.drawImage(blinkSheet, 0, 0, 362, 362, 0, 0, 362, 362);
      if (!frame) return;
      // Align the eyes to the open pose and replace only the eyelids and irises.
      const sourceX = [0, 362, 724, 1080, 1446, 1810][frame];
      face.save();
      face.beginPath();
      face.ellipse(159, 223, 28, 22, -.18, 0, Math.PI * 2);
      face.moveTo(259, 212);
      face.ellipse(230, 212, 29, 22, -.18, 0, Math.PI * 2);
      face.clip();
      face.drawImage(blinkSheet, sourceX, 186, 362, 64, 0, 186, 362, 64);
      face.restore();
    }

    function sprite(image, x, y, size) {
      ctx.drawImage(image, Math.round(x - size / 2), Math.round(y - size / 2), size, size);
    }

    function queenImage(enemy, retreatTime = null) {
      if (retreatTime === null) return queenFrames[Math.floor(enemy.age / QUEEN_HOVER_FRAME_SECONDS) % 6];
      if (retreatTime < QUEEN_TURN_FRAME_SECONDS) return queenRetreatFrames[0];
      const rear = retreatTime - QUEEN_TURN_FRAME_SECONDS - VESPA_PROFILE_SECONDS;
      if (rear < 0) return queenRetreatFrames[1];
      const frame = retreatTime < QUEEN_RETREAT_START ? 2 + Math.floor(rear / QUEEN_TURN_FRAME_SECONDS)
        : 3 + Math.floor((retreatTime - QUEEN_RETREAT_START) / QUEEN_REAR_FLAP_FRAME_SECONDS) % 3;
      return queenRetreatFrames[Math.min(5, frame)];
    }

    function aceRetreatImage(stream, time, exit) {
      if (exit) {
        const flap = (time - 1.25) * 10 + Math.max(0, time - 1.45) * 12;
        const frame = time < .7 ? 0 : time < .97 ? 1 : time < 1.25 ? 2 : 3 + Math.floor(flap) % 3;
        return stream.retreatFrames[frame];
      }
      const frame = time < .42 ? Math.min(5, Math.floor(time / .07)) : 3 + Math.floor((time - .42) * 18) % 3;
      return stream.retreatFrames[frame];
    }

    function enemyImage(enemy, stream, stage, slot) {
      if (enemy.guard) {
        const beat = Math.cos(enemy.age * 20 * Math.PI + enemy.phase + Math.PI / 6);
        return hive.guards[beat > .43 ? 0 : beat < -.43 ? 2 : 1];
      }
      if (stage === 5 && enemy.kind === HORNET_QUEEN) {
        return hive.frames[slot][Math.floor(enemy.age * [16,15,10,38][slot]) % 6];
      }
      if (stage === 3) return enemy.kind === HORNET_QUEEN
        ? silkwood.weaver[Math.floor(enemy.age * 10) % 6] : silkwood.frame(enemy.kind, enemy.land ? enemy.age * 3 : enemy.age, enemy.phase);
      if (!stream) return enemy.kind === HORNET_QUEEN ? queenImage(enemy) : enemies.frame(enemy);
      return enemy.kind === HORNET_QUEEN
        ? stream.aceFrames[Math.floor(enemy.age * 15) % 6]
        : stream.streamEnemies.frame(enemy);
    }

    function drawQueen(enemy, retreatTime = null, image = queenImage(enemy, retreatTime)) {
      const x = Math.round(enemy.x - enemy.size / 2);
      const y = Math.round(enemy.y - enemy.size / 2);
      const profile = image === queenRetreatFrames[1];
      if (reducedMotion.matches || (retreatTime !== null && !profile)) {
        ctx.drawImage(image, x, y);
        return;
      }
      const phase = (retreatTime - QUEEN_TURN_FRAME_SECONDS) / VESPA_PROFILE_SECONDS;
      const drift = profile ? 6 * Math.sin(phase * Math.PI * 2) * (1 - .55 * phase)
        : 2.1 * Math.sin(enemy.age * Math.PI * 2 / (6 * QUEEN_HOVER_FRAME_SECONDS) - .8);
      // Draw the silhouette once, including the transparent edge of the side pose.
      const left = profile ? 66 : 78, right = profile ? 85 : 103;
      const middle = profile ? 55 : 54;
      ctx.drawImage(image, 0, 0, left, 180, x, y, left, 180);
      ctx.drawImage(image, right, 0, 180-right, 180, x+right, y, 180-right, 180);
      ctx.drawImage(image, left, 0, right-left, 42, x+left, y, right-left, 42);
      ctx.drawImage(image, left, 68, right-left, 112, x+left, y+68, right-left, 112);
      for (let col = left; col < right; col++) {
        const weight = Math.min(1, (col-left)/4, (right-1-col)/5);
        const split = middle + Math.round(drift * weight);
        ctx.drawImage(image, col, 42, 1, middle-42, x+col, y+42, 1, split-42);
        ctx.drawImage(image, col, middle, 1, 68-middle, x+col, y+split, 1, 68-split);
      }
    }

    function drawShots(target, game) {
      if (game.laserActive) {
        const x = Math.round(game.player.x), y = Math.round(game.laserEnd);
        const length = Math.max(0, Math.round(game.player.y - 38) - y);
        target.fillStyle = '#328fff';
        const width = game.laserWidth ?? 6;
        target.fillRect(x - width / 2, y, width, length);
        target.fillStyle = '#edffff';
        const core = Math.max(2, Math.round(width / 6) * 2);
        target.fillRect(x - core / 2, y, core, length);
        if (y > 0) target.fillRect(x - width / 2 - 2, y, width + 4, 2);
      }
      for (const shot of game.shots) {
        const sister = shot.sister || shot.damage === 2;
        target.fillStyle = sister ? '#5854cb' : '#b36b10';
        target.fillRect(Math.round(shot.x) - 4, Math.round(shot.y) - 10, 8, 21);
        target.fillStyle = sister ? '#dbfaff' : '#fff6a5';
        target.fillRect(Math.round(shot.x) - 2, Math.round(shot.y) - 9, 4, 17);
      }
    }

    function drawPlayer(target, image, player, lean, scale = 1) {
      if (Math.abs(lean) < .01 && scale === 1) {
        target.drawImage(image, Math.round(player.x - PLAYER_SIZE / 2), Math.round(player.y - PLAYER_SIZE / 2));
        return;
      }
      target.save();
      target.translate(Math.round(player.x), Math.round(player.y));
      target.rotate(lean * Math.PI / 30);
      if (scale !== 1) target.scale(scale, scale);
      target.drawImage(image, -PLAYER_SIZE / 2, -PLAYER_SIZE / 2);
      target.restore();
    }

    function bulletSprite({ radius, color }) {
      if (bulletSprites.has(color)) return bulletSprites.get(color);
      const image = document.createElement('canvas');
      const edge = radius + 2;
      image.width = image.height = edge * 2;
      const paint = image.getContext('2d');
      for (const [size, fill] of [[edge, '#39213d'], [radius, color], [radius * .43, '#fff1f8']]) {
        paint.beginPath();
        paint.arc(edge, edge, size, 0, Math.PI * 2);
        paint.fillStyle = fill;
        paint.fill();
      }
      bulletSprites.set(color, image);
      return image;
    }

    function announcement(text, y, color, size = 35, x = WIDTH / 2) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = size + 'px "THS VRAM", monospace';
      ctx.strokeStyle = '#321529';
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    }

    function drawEventBarrier(x, y, radius) {
      ctx.save();
      ctx.lineWidth = 2;
      ctx.fillStyle = '#96dbff12';
      ctx.strokeStyle = '#c0ecffae';
      ctx.beginPath();
      ctx.arc(Math.round(x), Math.round(y), radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function renderBackground(scroll) {
      const offset = Math.floor(scroll);
      if (offset === previousBackground) return;
      previousBackground = offset;
      backdrop.style.transform = 'translate3d(0,' + ((offset - TILE_HEIGHT) / backdrop.height * 100) + '%,0)';
    }

    function honeyFrame({ rotating }, age) {
      return !rotating || reducedMotion.matches ? 0 : Math.floor(age * 30) % 72;
    }

    function drawHoneyCell(image, frame, x, y, width, height = width) {
      ctx.drawImage(image, (frame % 12) * 64, Math.floor(frame / 12) * 64, 64, 64, x, y, width, height);
    }

    function drawHoneyPickup(art, item, size) {
      drawHoneyCell(art.image, honeyFrame(art, item.age),
        Math.round(item.x - size / 2), Math.round(item.y - size / 2), size);
    }

    function drawRecovery(item) {
      if (hpHoneyArt) {
        drawHoneyPickup(hpHoneyArt, item, 54);
        return;
      }
      ctx.save();
      ctx.translate(Math.round(item.x), Math.round(item.y));
      ctx.rotate(.13 * Math.sin(item.age * 2));
      ctx.drawImage(items[Math.floor(item.age * 8) % 6], -27, -27);
      ctx.restore();
    }

    function drawHoneyGem(target, x, y, size, age, rotationPhase = 0, glintPhase = rotationPhase) {
      const left = Math.round(x - size / 2);
      const top = Math.round(y - size / 2);
      if (gemAtlas) {
        const cell = HoneyGemArt.SIZE;
        const phase = (age / HoneyGemArt.PERIOD + rotationPhase) % 1;
        const frame = reducedMotion.matches ? 0 : Math.floor(phase * HoneyGemArt.COUNT);
        target.drawImage(gemAtlas.canvas, frame * cell, 0, cell, cell, left, top, size, size);
      } else {
        const phase = (age / 1.5 + glintPhase) % 1;
        const frame = reducedMotion.matches ? gemGlints[2] : gemGlints[Math.floor(phase * 32)] || gemSprite;
        target.drawImage(frame, left, top, size, size);
      }
    }

    let gemShadowAtlas;
    function drawGemShadows(gems) {
      if (!gemAtlas) return;
      if (!gemShadowAtlas) {
        const source = gemAtlas.canvas;
        gemShadowAtlas = rasterize(source, [0, 0, source.width, source.height], source.width, source.height);
        const paint = gemShadowAtlas.getContext('2d');
        paint.globalCompositeOperation = 'source-in';
        paint.fillStyle = '#152921';
        paint.fillRect(0, 0, source.width, source.height);
      }
      if (!gems.length) return;
      const size = HoneyGemArt.SIZE;
      const still = reducedMotion.matches;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = .23;
      for (const gem of gems) {
        const phase = (gem.age / HoneyGemArt.PERIOD + gem.rotationPhase) % 1;
        const frame = still ? 0 : Math.floor(phase * HoneyGemArt.COUNT);
        ctx.drawImage(gemShadowAtlas, frame * size, 0, size, size,
          Math.round(gem.x - 5), Math.round(gem.y + 8), 19, 9);
      }
      ctx.restore();
    }

    function drawPickups(game, debugRun) {
      if (debugRun) {
        const still = reducedMotion.matches;
        for (const gem of game.gems) liveGemDraw(ctx, gem, still);
      } else {
        for (const gem of game.gems) {
          drawHoneyGem(ctx, gem.x, gem.y, GEM_DISPLAY_SIZE, gem.age, gem.rotationPhase, gem.glintPhase);
        }
      }
      if (powerHoneyArt) {
        for (const item of game.powerHoneys) drawHoneyPickup(powerHoneyArt, item, POWER_HONEY_SIZE);
      }
      if (game.recovery) drawRecovery(game.recovery);
    }

    const pickupAndPilotShadowMasks = new WeakMap();

    function shadowMask(image, cache, color) {
      let mask = cache.get(image);
      if (!mask) {
        mask = rasterize(image, [0, 0, image.width, image.height], image.width, image.height);
        const paint = mask.getContext('2d');
        paint.globalCompositeOperation = 'source-in';
        paint.fillStyle = color;
        paint.fillRect(0, 0, mask.width, mask.height);
        cache.set(image, mask);
      }
      return mask;
    }

    function drawProjectedShadow(image, x, y, size, frame = null, lean = 0) {
      const mask = shadowMask(image, pickupAndPilotShadowMasks, '#152921');
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = .24;
      ctx.translate(Math.round(x + size * .2), Math.round(y + size * .44));
      ctx.transform(1, 0, .22, .44, 0, 0);
      if (lean) ctx.rotate(lean);
      if (frame === null) ctx.drawImage(mask, -size / 2, -size / 2, size, size);
      else drawHoneyCell(mask, frame, -size / 2, -size / 2, size);
      ctx.restore();
    }

    // Reuse a small silhouette surface for the moving wings and antennae.
    const courierMask = document.createElement('canvas');
    courierMask.width = courierMask.height = 112;
    const courierInk = courierMask.getContext('2d');
    function drawCourier(bumble, pose) {
      const high = Math.max(0, pose.altitude);
      const size = (68 - 19 * high) * courierMask.width / 84;
      courierInk.clearRect(0, 0, 112, 112);
      courierInk.save();
      bumble.draw(courierInk, { ...pose, x: 56, y: 56, size: 84 });
      courierInk.globalCompositeOperation = 'source-in';
      courierInk.fillStyle = '#152921';
      courierInk.fillRect(0, 0, 112, 112);
      courierInk.restore();
      ctx.save();
      ctx.globalAlpha = .29 - .19 * high;
      ctx.translate(pose.x + 14 + 26 * high, pose.y + 32 + 166 * high);
      ctx.transform(1, 0, .22, .44, 0, 0);
      ctx.drawImage(courierMask, -size/2, -size/2, size, size);
      ctx.restore();
      bumble.draw(ctx, pose);
    }

    function drawPickupShadows(game) {
      if (powerHoneyArt) {
        for (const item of game.powerHoneys) {
          drawProjectedShadow(powerHoneyArt.image, item.x, item.y, POWER_HONEY_SIZE, honeyFrame(powerHoneyArt, item.age));
        }
      }
      const item = game.recovery;
      if (!item) return;
      if (hpHoneyArt) drawProjectedShadow(hpHoneyArt.image, item.x, item.y, 54, honeyFrame(hpHoneyArt, item.age));
      else drawProjectedShadow(items[Math.floor(item.age * 8) % 6], item.x, item.y, 54, null, .13 * Math.sin(item.age * 2));
    }

    let gardenShadowsReady = false;
    let streamShadowsReady = false;

    function prepareEnemyShadows(stream) {
      if (stream ? streamShadowsReady : gardenShadowsReady) return;
      const frames = stream
        ? [...stream.aceFrames, ...stream.retreatFrames]
        : [...queenFrames, ...queenRetreatFrames];
      for (const image of frames) {
        shadowMask(image, enemyShadowMasks, stream ? '#102a35' : '#23351d');
      }
      if (stream) streamShadowsReady = true;
      else gardenShadowsReady = true;
    }

    // Compensate for the padding in the garden animation sheets without changing collisions.
    const gardenScales = [1.15, 1.2, 1.15];
    function enemyDrawSize(game, enemy) {
      return game.stage === 1 ? enemy.size * (gardenScales[enemy.kind] ?? 1) : enemy.size;
    }

    function drawEnemyShadow(enemy, image, opacity = 1, size = enemy.size) {
      const { x, y } = enemy;
      const width = Math.round(size * .94);
      const height = Math.round(size * .44);
      const projectedY = Math.round(y + size * .48);
      if (projectedY + height / 2 < 0 || projectedY - height / 2 > HEIGHT) return;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = .27 * opacity;
      ctx.translate(Math.round(x + size * .2), projectedY);
      ctx.transform(1, 0, .22, 1, 0, 0);
      ctx.drawImage(enemyShadowMasks.get(image), -Math.round(width / 2), -Math.round(height / 2), width, height);
      ctx.restore();
    }

    function retreatImage(game) {
      if (game.stage !== 3) return queenImage(game.defeatedQueen, game.escapeTime);
      const t = game.escapeTime || 0;
      if (game.weaverExit) {
        if (t < 2.14) return silkwood.escape[0];
        if (t < 2.52) return silkwood.escape[1];
        return silkwood.escape[2 + Math.floor((t - 2.52) * 10) % 4];
      }
      if (t < .08) return silkwood.escape[0];
      if (t < .21) return silkwood.escape[1];
      return silkwood.escape[2 + Math.floor((t - .21) * 10) % 4];
    }

    function drawEnemyShadows(game, stream) {
      if (game.stage === 4 || game.blumeRematch) {
        ctx.save();
        ctx.fillStyle = 'rgba(14,4,28,.4)';
        for (const e of game.enemies) {
          if (game.stage === 4 && !game.blumeRematch && e.kind === 2) {
            greenhouse.vineShadow(ctx, e);
            continue;
          }
          ctx.beginPath();
          const radius = e.radius * (e.kind === HORNET_QUEEN ? GreenhouseStage.blumeScale : 1);
          ctx.ellipse(e.x, e.y + radius, radius, radius * .35, 0, 0, Math.PI*2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }
      if (game.stage === 5 && game.slot === 4) return;
      prepareEnemyShadows(stream);
      for (const enemy of game.enemies) {
        const image = enemyImage(enemy, stream, game.stage, game.slot);
        if (game.stage === 3 && enemy.kind === 1) {
          silkwood.spiderShadow(ctx, enemy, shadowMask(image, pickupAndPilotShadowMasks, '#090b1a'));
        } else drawEnemyShadow(enemy, image, 1, enemyDrawSize(game, enemy));
      }
      if (game.defeatedQueen) {
        const time = game.escapeTime;
        const opacity = game.weaverExit ? Math.max(0, 1 - Math.max(0, time - 2.98) / 1.3)
          : Math.max(0, 1 - Math.max(0, time - QUEEN_RETREAT_START) / .55);
        drawEnemyShadow(game.defeatedQueen, retreatImage(game), opacity);
      }
      if (stream && game.defeatedAce) {
        const time = game.aceRetreatTime || 0;
        const opacity = Math.max(0, 1 - Math.max(0, time - (game.aceExit?.launch ?? .42)) / (game.aceExit ? .65 : .55));
        drawEnemyShadow(game.defeatedAce, aceRetreatImage(stream, time, game.aceExit), opacity);
      }
    }

    function drawEnemies(game, stream) {
      if (game.stage === 5 && game.slot === 4) return;
      for (const enemy of game.enemies) {
        if (game.blumeRematch) blumeArt.blume(ctx, game, enemy, null);
        else if (game.stage === 4) greenhouse.enemy(ctx, game, enemy);
        else {
          const image = enemyImage(enemy, stream, game.stage, game.slot);
          const hiveQueen = game.stage === 5 && (game.slot === 0 || game.slot === 3);
          if ((game.stage === 1 || hiveQueen) && enemy.kind === HORNET_QUEEN) drawQueen(enemy, null, image);
          else if (enemy.land) {
            ctx.save();
            ctx.translate(enemy.x, enemy.y);
            silkwood.spiderPose(ctx, enemy);
            sprite(image, 0, 0, enemy.size);
            ctx.restore();
          } else sprite(image, enemy.x, enemy.y, enemyDrawSize(game, enemy));
        }
        if (enemy.kind === 1) {
          const barY = enemy.y + (enemy.land ? 33 : enemy.guard ? 36 : game.stage === 1 ? 58 : 49);
          if (enemy.charge > 0) {
            const glow = ctx.createRadialGradient(enemy.x,enemy.y,0,enemy.x,enemy.y,19);
            glow.addColorStop(0,'white');
            glow.addColorStop(.35,'#fd79ff');
            glow.addColorStop(1,'#c335ff00');
            ctx.save();
            ctx.globalAlpha = enemy.charge;
            ctx.fillStyle = glow;
            ctx.fillRect(enemy.x-19,enemy.y-19,38,38);
            ctx.restore();
          }
          ctx.fillStyle = '#36243f';
          ctx.fillRect(enemy.x - 22, barY, 44, 5);
          ctx.fillStyle = '#ffce58';
          ctx.fillRect(enemy.x - 22, barY, 44 * enemy.hp / enemy.maxHp, 5);
        }
      }
    }

    // Phrase and mouth positions are relative to the start of the Queen's recording.
    const royalPhrases = [
      [['ついに', .15, .78], ['ここまで', .78, 1.32], ['来たか…。', 1.32, 1.98]],
      [['妾', 2.98, 3.46], ['自ら', 3.46, 4.06], ['手を', 4.57, 4.93],
        ['くださねば', 4.93, 5.43], ['ならぬとは…。', 5.43, 6.1]],
      [['小娘よ、', 7.12, 7.99], ['覚悟', 8.77, 9.14], ['せよ…！', 9.14, 9.68]],
    ];
    const royalLines = royalPhrases.map(row => row.map(([text]) => text).join(''));
    const royalLetters = royalPhrases.flat().flatMap(([text, start, end]) =>
      Array.from(text, (_, i) => start + (end - start) * i / text.length));
    const royalMouth = '000002333311444444332331003333113444444113322111233203322220000000000000000000000000000003444411144331113334411233001322222220000000000000244444112224411132311444431144444411444300222222200000000000000000000000000023443411134431123333112222222000000000000000000002444441144444111344411432000000000';

    function drawRoyalMouth(time, challenge, lift) {
      const cell = royalMouth[Math.round(time * 30)];
      if (!cell || cell === '0') return;
      const h = [0, .16, .39, .65, 1][cell];
      ctx.save();
      ctx.translate(challenge ? 299 : 306, (challenge ? 227 : 230) + lift);
      ctx.rotate(.28);
      if (challenge) {
        // Keep the original clenched teeth between words.
        ctx.beginPath();
        ctx.moveTo(-21, 3);
        ctx.quadraticCurveTo(-15, -14, -3, -11);
        ctx.quadraticCurveTo(15, -14, 20, 5);
        ctx.quadraticCurveTo(2, 12 + h * 17, -21, 3);
      } else {
        ctx.beginPath();
        ctx.moveTo(-22, -1);
        ctx.quadraticCurveTo(0, -4, 21, 0);
        ctx.quadraticCurveTo(3, 5 + h * 19, -22, -1);
      }
      ctx.fillStyle = '#55162c';
      ctx.fill();
      ctx.strokeStyle = '#531225';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.clip();
      ctx.fillStyle = '#ef7885';
      ctx.beginPath();
      ctx.ellipse(1, (challenge ? 9 : 6) + h * 9, 16, 4 + h * 3, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#fff6ed';
      ctx.beginPath();
      ctx.moveTo(-18, -15);
      ctx.lineTo(-16, challenge ? 0 : .5);
      ctx.quadraticCurveTo(0, challenge ? -5 : 3, 16, challenge ? 0 : .5);
      ctx.lineTo(18, -15);
      ctx.fill();
      ctx.restore();
    }
    function drawQueenAudience(t, remaining) {
      const smooth = v => { const u = Math.max(0,Math.min(1,v)); return u*u*(3-2*u); };
      const alpha = smooth(t/.38)*smooth(remaining/.4);
      const voiceTime = t - HiveGame.queenSpeech.delay;
      const challenge = voiceTime >= 6.92;
      const sheet = hive.portraits[Number(challenge)];
      const width = sheet.naturalWidth/3;
      let frame = 0;
      if (!reducedMotion.matches) {
        for (const at of [1.42,3.88,5.4,7.85,9.64,9.89]) {
          const dt = t-at;
          if (dt>=0 && dt<.19) frame = dt<.05 || dt>=.14 ? 1 : 2;
        }
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(18,3,26,.70)';
      ctx.fillRect(0,0,540,960);
      const lift = reducedMotion.matches ? 0 : 16*(1-smooth(t/.48)) + 2*Math.sin(t*2.6);
      const motion = !reducedMotion.matches && hive.audienceMotion?.[Number(challenge)];
      const sinceLineEnd = voiceTime - (challenge ? 9.55 : 1.86);
      // Crop the same 540 × 960 area from each 543 × 965 pose without resampling.
      const portrait = motion ? motion(t, frame, sinceLineEnd) : sheet;
      const sourceX = (motion ? 0 : frame * width) + 1;
      ctx.drawImage(portrait, sourceX, 2, 540, 960, 0, Math.round(lift), 540, 960);
      if (!reducedMotion.matches) drawRoyalMouth(voiceTime, challenge, Math.round(lift));
      drawBossDialogue(ctx, t - .56, 'ホーネット・クイーン', royalLines,
        royalLetters.filter(at => at <= voiceTime).length);
      ctx.restore();
    }

    function drawBattleCue(game) {
      const final = game.stage === 5 && game.slot === 3 && game.bossProtection > 1 + 1e-9;
      if (final) announcement('FINAL BATTLE', HEIGHT / 2, '#ffdc81', 33);
      else announcement(game.bossProtection > 1 + 1e-9 ? 'READY!' : 'GO!', HEIGHT / 2, '#d7f4ff');
    }

    function drawThronePreview(preview) {
      ctx.clearRect(0,0,WIDTH,HEIGHT);
      hive.draw(preview, true);
      if (preview.audienceTime != null) drawQueenAudience(preview.audienceTime, preview.audienceRemaining);
      if (preview.boss) {
        drawEnemies(preview, null);
        drawBattleCue(preview);
      }
    }

    function battle(game, { slow, animationTime, introText, turnFrame, turnRemaining, debugRun = false, gemShadows = true, skyPilot = null, playerSample, bumble }) {
      drawBlink(animationTime, game.characterId);
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      const stream = game.stage === 2 && stageTwo;
      const slam = game.boss?.slam;
      const shake = slam && !reducedMotion.matches && slam.t >= 1.3 && slam.t < 1.94;
      if (shake) {
        ctx.save();
        GlassRainArt.shake(ctx, slam);
      }
      let arches;
      if (game.stage === 4) arches = drawGreenhouse(game);
      else if (game.stage === 5) hive.draw(game);
      else if (game.stage === 3) silkwood.draw(ctx, game);
      else if (stream) stream.draw(ctx, game.scroll, game.environmentTime);
      else renderBackground(game.scroll);
      if (game.stage === 5 && bumble) drawHiveRescues(ctx, game, bumble);
      const courier = game.powerCourier();
      const { player } = game;
      const vineState = game.stage === 4 && game.boss?.vines;
      const playerVisible = !game.capture && (Boolean(vineState?.result) || Math.floor(player.invincible * 14) % 2 === 0);
      const flightImage = playerVisible && turnFrame < 0 ? playerImage(game, animationTime, skyPilot) : null;
      const diveScale = game.phase === 'won'
        ? 1 - .52 * Math.sin(Math.PI * game.returnProgress) ** 2
        : 1 - .26 * game.diveAmount;
      const forest = game.stage === 3 && game.web && !game.boss && game.environmentTime - game.web.origin < 24 ? silkwood.web : null;
      if (forest) forest.ground(game);
      drawEnemyShadows(game, stream);
      if (slam) GlassRainArt.impact(ctx, slam);
      drawPickupShadows(game);
      if (flightImage) drawProjectedShadow(flightImage, player.x, player.y, PLAYER_SIZE * diveScale, null, player.lean);
      if (gemShadows) drawGemShadows(game.gems);
      const bridge = stream ? stream.bridge : null;
      const bridgePose = bridge?.visibleAt(game.streamDistance, game.bridgePasses) || null;
      const bridgeY = bridgePose?.y;
      let bridgeDrawMs = 0;
      // Keep shots and enemies visible in front, even on the large entry pose.
      if (!bridgePose && courier && bumble) drawCourier(bumble, courier);
      if (playerSample) playerSample.bridge = null;
      if (bridgePose) {
        const before = playerSample ? performance.now() : 0;
        bridge.drawBack(ctx, bridgeY, bridgePose.frame);
        if (playerSample) bridgeDrawMs = performance.now() - before;
      } else drawPickups(game, debugRun);
      if (game.defeatedQueen) {
        const enemy = game.defeatedQueen;
        if (game.stage === 3) sprite(retreatImage(game), enemy.x, enemy.y, enemy.size);
        else if (game.stage === 4) blumeArt.blume(ctx, game, enemy, game.escapeTime ?? 0);
        else drawQueen(enemy, game.escapeTime);
      }
      if (game.blumeExit) blumeArt.farewell(ctx, game);
      if (stream && game.defeatedAce) {
        const time = game.aceRetreatTime || 0;
        sprite(aceRetreatImage(stream, time, game.aceExit), game.defeatedAce.x, game.defeatedAce.y, 190);
      }
      drawShots(ctx, game);
      if (!bridgePose) drawEnemies(game, stream);
      if (slam) GlassRainArt.rain(ctx, slam);
      if (playerSample) playerSample.drawMs = null;
      if (game.capture && vineState) {
        greenhouse.captive(ctx, playerImage(game, animationTime, skyPilot), game);
      } else if (playerVisible) {
        if (turnFrame >= 0) {
          const ease = turnRemaining * turnRemaining * (3 - 2 * turnRemaining);
          // Draw from the full sheet so the large greeting keeps its facial detail.
          if (game.characterId === 1) {
            const scale = (90 + 180 * ease) / 470;
            ctx.drawImage(sisterSheet, ...sisterCell(turnFrame),
              Math.round(player.x - 194*scale), Math.round(player.y + 45 - 490*scale),
              Math.round(388*scale), Math.round(512*scale));
          } else {
            const [sx, sy, sw, sh] = TURN[turnFrame];
            const height = Math.round(PLAYER_SIZE * (.9 + 1.8 * ease));
            const width = Math.round(height * sw / sh);
            const feet = Math.round(player.y + PLAYER_SIZE * .45);
            ctx.drawImage(turnSheet, sx, sy, sw, sh, Math.round(player.x - width / 2), feet - height, width, height);
          }
        } else {
          const before = playerSample ? performance.now() : 0;
          drawPlayer(ctx, flightImage, player, player.lean, diveScale);
          if (playerSample) playerSample.drawMs = performance.now() - before;
        }
      }
      if (bridgePose) {
        const before = playerSample ? performance.now() : 0;
        bridge.drawFront(ctx, bridgeY, bridgePose.frame);
        if (playerSample) playerSample.bridge = { y: bridgeY, scale: bridge.scale,
          ms: bridgeDrawMs + performance.now() - before };
        // Keep pickups and collision hazards legible against the bridge.
        if (courier && bumble) drawCourier(bumble, courier);
        drawPickups(game, debugRun);
        drawEnemies(game, stream);
        if (debugRun && bridgeGuide) bridge.guide(ctx, bridgeY);
      }
      const underTree = forest && forest.foreground();
      if (arches) {
        for (const y of arches) drawArch(y);
      }
      if (game.bossProtection > 0) {
        drawEventBarrier(player.x, player.y, 49);
        if (game.boss) drawEventBarrier(game.boss.x, game.boss.y, game.boss.radius + 13);
      }
      for (const bullet of game.bullets) {
        if (bullet.flower != null) {
          blumeArt.bullet(ctx, bullet);
          continue;
        }
        const image = bulletSprite(bullet);
        sprite(image, bullet.x, bullet.y, image.width);
      }
      for (const particle of game.particles) {
        ctx.globalAlpha = Math.min(1, particle.life * 3);
        ctx.fillStyle = particle.color;
        ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
      }
      ctx.globalAlpha = 1;
      for (const blast of game.bossBlasts) {
        if (blast.age < 0) continue;
        const frame = Math.floor(blast.age / BOSS_BLAST_DURATION * blasts.length);
        sprite(blasts[frame], blast.x, blast.y, blast.size);
      }
      if (game.flash > 0) {
        ctx.fillStyle = 'rgba(255,229,115,' + game.flash * .9 + ')';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
      }
      if (!game.outcome && (slow || underTree || arches?.some(y => Math.abs(player.y - y - HoneyBeeGame.archY(player.x, y)) < 48) || (bridgePose && bridge.covers(player.x, player.y, bridgeY, bridgePose.frame)))) {
        ctx.beginPath();
        ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
        ctx.strokeStyle = '#ed3552';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.fill();
      }
      if (game.powerNoticeUntil > game.elapsed) {
        const remaining = game.powerNoticeUntil - game.elapsed;
        const x = Math.max(104, Math.min(WIDTH - 104, player.x));
        const y = Math.max(44, player.y - 50 - (POWER_NOTICE_SECONDS - remaining) * 24);
        ctx.globalAlpha = Math.min(1, remaining / .18);
        announcement(game.powerBonus ? '+10,000pts' : game.powerLevel === 4 ? 'FULL POWER!' : 'POWER UP!', y, '#fff0ac', 22, x);
        ctx.globalAlpha = 1;
      }
      const diveWarning = game.bridgePasses.find(pass => pass.state === "warning");
      if (diveWarning) {
        announcement("DIVE UNDER!", 328, "#ffdc81", 30);
        ctx.fillStyle = "#301926";
        ctx.fillRect(127, 358, 286, 22);
        ctx.fillStyle = "#ffb940";
        ctx.fillRect(131, 362, Math.round(278 * diveWarning.remaining / DIVE_WINDOW), 14);
        ctx.strokeStyle = "#ffd889";
        ctx.lineWidth = 2;
        ctx.strokeRect(128, 359, 284, 20);
      }
      if (game.warning > 0) {
        ctx.globalAlpha = reducedMotion.matches ? 1 : .55 + .45 * Math.cos(game.warning * Math.PI * 4);
        announcement('WARNING!', 410, '#ffcf77', 44);
        ctx.globalAlpha = 1;
      }
      if (((game.victory && (game.phase !== 'won' || !game.returnProgress)) || game.phase === "burst" || (game.phase === "awakening" && game.age < 1.5)) && !game.outcome && game.bossChanceText) {
        announcement(game.bossChanceText, 390, '#ffdf8b', 22);
      }
      if (game.burst > 0) announcement('HONEY BURST!', game.warning > 0 ? 459 : 410, '#fff0a5');
      if (game.specialBonusTimer > 0) {
        announcement('SPECIAL BONUS', HEIGHT / 2 + 30, '#ffdf8b', 28);
        announcement('50,000pts', HEIGHT / 2 + 68, '#fff4d0', 25);
      }
      if (shake) {
        ctx.restore();
        GlassRainArt.flash(ctx, slam);
      }
      if (forest) forest.overlay(() => drawPlayer(ctx, playerImage(game, animationTime, skyPilot), player, player.lean));
      if (vineState) greenhouse.overlay(ctx, game, announcement);
      if (game.bossProtection > 0) drawBattleCue(game);
      if (game.audienceTime != null) drawQueenAudience(game.audienceTime, game.audienceRemaining);
      if (introText) {
        if (debugRun) announcement('DEBUG MODE', HEIGHT / 2 - 127, '#ffcf56', 22);
        announcement(game.stage === 4 ? 'STAGE04' : game.stage === 5 ? 'STAGE05' : game.stage === 3 ? 'STAGE03' : stream ? 'STAGE02' : 'STAGE01', HEIGHT / 2 - 94, '#ffdf8b', 22);
        announcement(game.stage === 4 ? "VIOLET GREENHOUSE" : game.stage === 5 ? "QUEEN'S HIVE" : game.stage === 3 ? 'SILKWOOD FOREST' : stream ? 'FOREST STREAM' : 'FLOWER GARDEN', HEIGHT / 2 - 57, '#fff4d0', 29);
        announcement(introText, HEIGHT / 2, '#fff0a5');
      }
    }

    function title(time) {
      const phase = time % 2.6;
      const frame = phase < 2.25 ? 0 : Math.min(5, 1 + Math.floor((phase - 2.25) / .07));
      // The wings lift in pose three. Let the torso follow and settle across the loop.
      const sinceLift = (phase + 2.6 - 2.32) % 2.6;
      const bounce = reducedMotion.matches ? 0 : Math.round(16 * Math.exp(-5.5 * sinceLift) * Math.sin(23 * sinceLift));
      if (frame === lastTitleFrame && bounce === lastBounce) return;
      lastTitleFrame = frame;
      lastBounce = bounce;
      const image = titleFrames[frame];
      titleContext.clearRect(0, 0, titleHoney.width, titleHoney.height);
      titleContext.drawImage(image, 0, 0);
      // Taper the breathing motion to zero at the sides and anchor the collar and waist.
      for (let x = 144; x < 320; x += 4) {
        const shift = Math.round(bounce * Math.sin(Math.PI * (x + 2 - 144) / 176));
        if (shift === 0) continue;
        titleContext.drawImage(image, x, 240, 4, 50, x, 240, 4, 50 + shift);
        titleContext.drawImage(image, x, 290, 4, 50, x, 290 + shift, 4, 50 - shift);
      }
    }

    function bossPortraitFrame({ blink, hit }, age, hitAge) {
      if (hitAge !== null && hit) {
        if (reducedMotion.matches) return hit[2];
        // Play the impact once, then hold the strained face through a volley.
        return hit[hitAge < .05 ? 0 : hitAge < .11 ? 1 : 2];
      }
      if (blink.length === 3 && !reducedMotion.matches) {
        const cycle = age % 6.1;
        for (const start of [.85, 2.1, 2.38, 4.45]) {
          const t = cycle - start;
          if (t >= 0 && t < .19) return blink[t < .05 || t >= .13 ? 1 : 2];
        }
      }
      return blink[0];
    }

    let lastPortrait;
    function portrait(kind, age, stage = 1, hitAge = null, slot) {
      if (stage === 5 && slot < 3) stage = slot + 1;
      const stream = stage === 2 && stageTwo;
      const image = kind === HORNET_QUEEN
        ? bossPortraitFrame(stage === 4 ? blumeArt.faces : stage === 5 ? hive.queen : stage === 3 ? silkwood.faces : stream ? stream.ace : vespa, age, hitAge)
        : stage === 4 ? greenhouse.portrait : stage === 3 ? silkwood.frame(kind, age) : stream ? stream.streamEnemies.portrait : enemies.portrait;
      if (image === lastPortrait) return;
      lastPortrait = image;
      portraitContext.clearRect(0, 0, bossPortrait.width, bossPortrait.height);
      portraitContext.drawImage(image, 0, 0, bossPortrait.width, bossPortrait.height);
    }

    function flightDemo(target, game, seconds) {
      target.clearRect(0, 0, target.canvas.width, target.canvas.height);
      drawShots(target, game);
      drawPlayer(target, playerImage(game, seconds, skyFlights[game.characterId]), game.player, game.player.lean);
    }
    function renderStreamSnapshot(target, game) {
      stageTwo?.draw(target.getContext("2d"), game.scroll, game.environmentTime);
    }
    function renderSilkwoodSnapshot(target, game) {
      silkwood.draw(target.getContext('2d'), game);
    }
    return { battle, drawThronePreview, title, portrait, renderSilkwoodSnapshot, drawHoneyGem, loadPowerHoney, flightDemo, renderStreamSnapshot, sisterAvailable: !!sisterFlight, loadSkyPilots, skyFlights, flightCacheBytes, loadHive, loadGreenhouse, loadSilkwood, loadStageTwo, hasStreamBridge: () => !!stageTwo?.bridge };
  }

  return { createRenderer };
})();
