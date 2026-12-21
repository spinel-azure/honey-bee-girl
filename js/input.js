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

  return function bindInput({ canvas, field, slowButton, bombButton, actionButton, pauseButton, canPlay, getPilot = () => HoneyBeeGame.PILOTS[0], onMove, onHorizontal, getCapture, onPauseKey, onAutoPause, onBomb, onAction }) {
    const keys = new Set();
    let drag = null;
    let touchSlow = false;
    const isSlow = () => touchSlow || keys.has('shift');

    function setTouchSlow(value) {
      touchSlow = value;
      slowButton.setAttribute('aria-pressed', String(value));
    }

    function reset() {
      keys.clear();
      setTouchSlow(false);
      releaseDrag();
    }

    function releaseDrag() {
      const pointerId = drag?.id;
      drag = null;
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
        if (!event.repeat) {
          keys.add(key);
          if (key === 'arrowleft' || key === 'a') onHorizontal?.(-1);
          if (key === 'arrowright' || key === 'd') onHorizontal?.(1);
        }
      }
      if (key === 'x' && !event.repeat) onBomb();
      if (key === 'c' && !event.repeat) onAction?.();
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
      const touch = event.pointerType === 'touch' || event.pointerType === 'pen';
      drag = { id: event.pointerId, ...start, touch };
      if (touch) field.dataset.touch = '';
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId || !canPlay()) return;
      const current = point(event);
      const grab = getCapture?.();
      if (grab) {
        // Keep tracking the same finger through capture and release. Measure
        // each reversal from the last extreme, independent of slow mode.
        if (drag.grab !== grab) {
          drag.grab = grab;
          drag.anchor = drag.x;
        }
        const delta = current.x - drag.anchor;
        if (grab.last * delta > 0) drag.anchor = current.x;
        else if (Math.abs(delta) >= WIDTH * .045) {
          onHorizontal(Math.sign(delta));
          drag.anchor = current.x;
        }
        drag.x = current.x;
        drag.y = current.y;
        return;
      }
      const scale = drag.touch
        ? getPilot()[isSlow() ? 'slowDrag' : 'drag']
        : (isSlow() ? .48 : 1);
      onMove((current.x - drag.x) * scale, (current.y - drag.y) * scale, drag.touch);
      drag.x = current.x;
      drag.y = current.y;
    });
    for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(eventName, event => {
        if (drag?.id === event.pointerId) {
          drag = null;
        }
      });
    }

    bindPlayButton(slowButton, () => {
      if (canPlay()) setTouchSlow(!touchSlow);
    });
    bindPlayButton(bombButton, onBomb);
    if (actionButton) bindPlayButton(actionButton, onAction);
    bindPlayButton(pauseButton, onPauseKey);

    return {
      reset, releaseDrag,
      read() {
        const horizontal = Number(keys.has('arrowright') || keys.has('d')) - Number(keys.has('arrowleft') || keys.has('a'));
        const vertical = Number(keys.has('arrowdown') || keys.has('s')) - Number(keys.has('arrowup') || keys.has('w'));
        return { dx: horizontal, dy: vertical, slow: isSlow() };
      },
    };
  };
})();
