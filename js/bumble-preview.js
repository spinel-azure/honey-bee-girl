(async () => {
  const byId = id => document.getElementById(id);
  const canvas = byId('preview');
  const ctx = canvas.getContext('2d');
  const metrics = byId('metrics');
  const sprite = await HoneyBeeBumble.load();
  const controls = ['flap', 'antenna', 'size', 'count', 'hover', 'flip'].map(byId);
  const [flap, antenna, size, count, hover, flip] = controls;
  const options = {};
  let instances;
  function refresh() {
    instances = Math.min(12, Math.max(1, Math.trunc(count.valueAsNumber) || 1));
    const columns = Math.min(4, Math.ceil(Math.sqrt(instances)));
    const rows = Math.ceil(instances / columns);
    options.size = Math.min(size.valueAsNumber, canvas.width / columns * .84, canvas.height / rows * .84);
    options.flapHz = flap.valueAsNumber;
    options.antennaHz = antenna.valueAsNumber;
    options.hover = hover.checked;
    options.flipX = flip.checked;
    return [columns, rows];
  }
  let [columns, rows] = refresh();
  for (const control of controls) control.addEventListener('input', () => { [columns, rows] = refresh(); });
  let frames = 0, renderMs = 0, since = performance.now();
  const started = since;
  function frame(now) {
    if (!document.hidden) {
      const before = performance.now();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      options.time = (now - started) / 1000;
      for (let i = 0; i < instances; i++) {
        options.x = (i % columns + .5) * canvas.width / columns;
        options.y = (Math.floor(i / columns) + .5) * canvas.height / rows;
        options.phase = i * .083;
        sprite.draw(ctx, options);
      }
      renderMs += performance.now() - before;
      frames++;
      if (now - since >= 1000) {
        metrics.value = (sprite.animated ? '' : '静止画モード / ') +
          (frames * 1000 / (now - since)).toFixed(1) + ' FPS / 描画 ' +
          (renderMs / frames).toFixed(2) + ' ms/frame / ' + instances + ' 体';
        frames = renderMs = 0;
        since = now;
      }
    }
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { frames = renderMs = 0; since = performance.now(); });
  requestAnimationFrame(frame);
})().catch(error => {
  console.error(error);
  document.getElementById('metrics').value = 'プレビューを初期化できませんでした。';
});
