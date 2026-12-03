const bindHoneyBeeInput = (() => {
  const { WIDTH, HEIGHT, TOP, BOTTOM } = HoneyBeeGame;

  const directions = new Set(['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's', 'shift']);

  function bindPlayButton(button, activate) {
    // Secondary touches can produce pointerdown without a synthesized click.
    button.addEventListener('pointerdown', event => {
      if (event.button === 0) {
        event.preventDefault();
        activate();
      }
    });
    button.addEventListener('click', event => {
      if (event.detail === 0) activate();
    });
  }

  return function bindInput({ canvas, field, slowButton, bombButton, pauseButton, canPlay, onMove, onPauseKey, onAutoPause, onBomb }) {
    const keys = new Set();
    let drag = null;
    const pad = field.querySelector('#touch-pad');
    const knob = pad.firstElementChild;
    let touchSlow = false;
    const isSlow = () => touchSlow || keys.has('shift');

    function setTouchSlow(value) {
      touchSlow = value;
      slowButton.setAttribute('aria-pressed', String(value));
    }

    function reset() {
      keys.clear();
      setTouchSlow(false);
      const pointerId = drag?.id;
      drag = null;
      pad.hidden = true;
      if (pointerId !== undefined && canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
    }

    window.addEventListener('keydown', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      const key = event.key.toLowerCase();
      if (key === 'p' || key === 'escape') {
        if (!event.repeat) onPauseKey();
        return;
      }
      if (!canPlay()) return;
      if (directions.has(key)) {
        event.preventDefault();
        if (!event.repeat) keys.add(key);
      }
      if (key === 'x' && !event.repeat) onBomb();
    });
    window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', onAutoPause);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) onAutoPause();
    });
    field.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch') field.dataset.touch = '';
    });

    function point(event) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) * WIDTH / rect.width,
        y: (event.clientY - rect.top) * HEIGHT / rect.height,
      };
    }

    canvas.addEventListener('pointerdown', event => {
      if (!canPlay() || drag || event.button !== 0) return;
      const start = point(event);
      if (start.y < TOP || start.y > BOTTOM) return;
      const floating = event.pointerType === 'touch' || event.pointerType === 'pen';
      drag = { id: event.pointerId, ...start, floating, dx: 0, dy: 0 };
      if (floating) {
        field.dataset.touch = '';
        pad.style.left = (start.x / WIDTH * 100) + '%';
        pad.style.top = (start.y / HEIGHT * 100) + '%';
        knob.style.transform = '';
        pad.hidden = false;
      }
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId || !canPlay()) return;
      const current = point(event);
      if (drag.floating) {
        const x = current.x - drag.x;
        const y = current.y - drag.y;
        const distance = Math.hypot(x, y);
        const radius = 36;
        const deadZone = 6;
        const magnitude = Math.min(1, Math.max(0, (distance - deadZone) / (radius - deadZone)));
        drag.dx = magnitude * x / (distance || 1);
        drag.dy = magnitude * y / (distance || 1);
        const visual = Math.min(1, radius / (distance || 1)) * 100 / WIDTH;
        knob.style.transform = 'translate(' + x * visual + 'cqw,' + y * visual + 'cqw)';
        return;
      }
      const scale = isSlow() ? .48 : 1;
      onMove((current.x - drag.x) * scale, (current.y - drag.y) * scale);
      drag.x = current.x;
      drag.y = current.y;
    });
    for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(eventName, event => {
        if (drag?.id === event.pointerId) {
          drag = null;
          pad.hidden = true;
        }
      });
    }

    bindPlayButton(slowButton, () => {
      if (canPlay()) setTouchSlow(!touchSlow);
    });
    bindPlayButton(bombButton, onBomb);
    bindPlayButton(pauseButton, onPauseKey);

    return {
      reset,
      read() {
        const horizontal = Number(keys.has('arrowright') || keys.has('d')) - Number(keys.has('arrowleft') || keys.has('a'));
        const vertical = Number(keys.has('arrowdown') || keys.has('s')) - Number(keys.has('arrowup') || keys.has('w'));
        if (!horizontal && !vertical && drag?.floating) return { dx: drag.dx, dy: drag.dy, slow: isSlow() };
        return { dx: horizontal, dy: vertical, slow: isSlow() };
      },
    };
  };
})();
