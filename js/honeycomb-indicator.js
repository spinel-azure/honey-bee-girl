const createHoneycombIndicator = (() => {
  const HONEYCOMB_FLASH_MS = 200;

  return function createHoneycombIndicator(cells, stepButton) {
    const flashUntil = cells.map(() => 0);
    let level = 1;

    function update(nowMs) {
      for (let index = 0; index < cells.length; index++) {
        const state = index >= level - 1 ? 'off' : nowMs < flashUntil[index] ? 'flash' : 'on';
        if (cells[index].dataset.state !== state) cells[index].dataset.state = state;
      }
    }

    return {
      get level() { return level; },
      setLevel(next, { flash = false, nowMs = 0 } = {}) {
        const previous = level;
        level = Math.max(1, Math.min(cells.length + 1, next));
        for (let index = 0; index < cells.length; index++) {
          if (index >= level - 1) flashUntil[index] = 0;
          else if (index >= previous - 1) flashUntil[index] = flash ? nowMs + HONEYCOMB_FLASH_MS : 0;
        }
        stepButton.textContent = 'POWER ' + level + ' / ' + (cells.length + 1);
        stepButton.disabled = level === cells.length + 1;
        update(nowMs);
      },
      update,
    };
  };
})();

if (typeof module !== 'undefined') module.exports = { createHoneycombIndicator };
