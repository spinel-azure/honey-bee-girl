const HBG_EVENT_MODES = ["ALWAYS", "FIRST ONLY", "SKIP"];

function createEventScenes(storage = () => localStorage) {
  const modeKey = "hbg-event-scene-mode";
  const seenKey = "hbg-event-scenes-seen";
  let mode = "FIRST ONLY";
  const seen = new Set();
  function readSeen() {
    try {
      const saved = JSON.parse(storage().getItem(seenKey));
      if (Array.isArray(saved)) for (const key of saved) if (typeof key === "string") seen.add(key);
    } catch { /* Session history remains available. */ }
  }
  try {
    const saved = storage().getItem(modeKey);
    if (HBG_EVENT_MODES.includes(saved)) mode = saved;
  } catch { /* Session settings remain available. */ }
  readSeen();
  const keyFor = (stage, boss, phase) => JSON.stringify([stage, boss, phase]);
  return {
    get mode() { return mode; },
    cycle() {
      mode = HBG_EVENT_MODES[(HBG_EVENT_MODES.indexOf(mode) + 1) % HBG_EVENT_MODES.length];
      try { storage().setItem(modeKey, mode); } catch { /* Session only. */ }
    },
    shouldPlay(stage, boss, phase) {
      return mode === "ALWAYS" || (mode === "FIRST ONLY" && !seen.has(keyFor(stage, boss, phase)));
    },
    complete(stage, boss, phase) {
      readSeen();
      seen.add(keyFor(stage, boss, phase));
      try { storage().setItem(seenKey, JSON.stringify([...seen])); } catch { /* Session only. */ }
    },
  };
}

if (typeof module !== "undefined") module.exports = { createEventScenes };
