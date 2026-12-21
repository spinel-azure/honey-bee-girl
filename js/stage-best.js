// One atomic snapshot per stage. The legacy honey-best is a whole-run score.
const HbgStageBest = (() => {
  const points = n => Number.isSafeInteger(n) && n >= 0;
  const format = n => n === null ? '---' : n.toLocaleString('en-US');

  // Read before writing so a blocked read cannot overwrite a previous run.
  function saveRun(score, padded) {
    try {
      const key = 'honey-best';
      const raw = localStorage.getItem(key);
      const best = Number(raw);
      if (!points(best) || !points(score)) return 'NOT SAVED';
      if (raw === null || score > best) localStorage.setItem(key, String(score));
      return padded(Math.max(score, best));
    } catch {
      return 'NOT SAVED';
    }
  }

  function settle(stage, pilot, score, eligible) {
    return compare(stage, pilot, score, eligible, false);
  }

  // A single-stage debug run and inconsistent mode flags must never write.
  function settlePlay(stage, pilot, score, debugRun, seamless) {
    const isolated = debugRun && seamless;
    const normal = !debugRun && !seamless && stage !== 'run';
    return compare(stage, pilot, score, isolated || normal, isolated);
  }

  function compare(stage, pilot, score, eligible, isolated) {
    const result = { stage, pilot, score, isolated, values: [null, null, null], updated: [], gain: null };
    if (!eligible || ![0, 1].includes(pilot) || !points(score)) {
      return { ...result, status: 'NO RECORD' };
    }
    const key = (isolated ? 'hbg-debug-seamless-v1-' : 'hbg-stage-best-v1-') + stage;
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        const old = JSON.parse(raw);
        if (!Array.isArray(old) || old.length !== 3 || !old.every(n => n === null || points(n))) {
          throw Error('Invalid stage record');
        }
        result.values = old;
      }
      const next = result.values.slice();
      const personal = pilot + 1;
      const updated = [0, personal].filter(i => next[i] === null || score > next[i]);
      if (!updated.length) return result;
      for (const i of updated) next[i] = score;
      localStorage.setItem(key, JSON.stringify(next));
      const previous = result.values[personal];
      const gain = previous !== null && updated.includes(personal) ? score - previous : null;
      return { ...result, values: next, updated, gain };
    } catch {
      return { ...result, status: 'NOT SAVED' };
    }
  }

  function render(root, result, includeScore = true) {
    root.replaceChildren();
    root.hidden = !result;
    if (!result) return;
    const { stage, pilot, score, values, updated, gain, status } = result;
    const row = (kind, ...cells) => {
      const line = document.createElement('span');
      line.className = 'best-line ' + kind;
      for (const text of cells) {
        const cell = document.createElement('span');
        cell.textContent = text;
        line.append(cell);
      }
      root.append(line);
    };
    if (result.isolated && stage !== 'run') row('best-mode', 'DEBUG / SEAMLESS');
    if (includeScore) row('best-score', '', stage === 'run' ? 'TOTAL SCORE' : 'STAGE 0' + stage, format(score), '');
    if (status) row('best-status', status);
    if (status === 'NO RECORD') return;
    ['ALL BEST', 'HONEY BEST', 'SISTER BEST'].forEach((label, i) => {
      const active = i === pilot + 1;
      const fresh = updated.includes(i);
      row('best-' + i + (fresh ? ' fresh' : ''), active ? '▶' : '', label, format(values[i]), fresh ? 'NEW!' : '');
      if (active && gain !== null) row('best-' + i + ' best-gain', '', 'GAIN', '+' + format(gain), '');
    });
  }
  return { settle, settlePlay, render, saveRun };
})();
