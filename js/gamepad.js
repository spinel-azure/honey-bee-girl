function createHoneyBeeGamepad(getGamepads = () => navigator.getGamepads?.()) {
  // Button positions follow the Gamepad API standard mapping.
  const CONFIRM = 0;
  const SECONDARY = 1;
  const ACTION = 2;
  const SLOW = 4;
  const PAUSE = 9;
  const UP = 12;
  const DOWN = 13;
  const LEFT = 14;
  const RIGHT = 15;
  const DEADZONE = .22;
  const idle = { dx: 0, dy: 0, slow: false, action: false, pause: false, confirm: false, secondary: false, menuStep: 0 };
  let previous = idle;
  let suspended = false;
  let connected = false;

  function firstPad() {
    try {
      let unmapped = null;
      for (const pad of getGamepads() ?? []) {
        if (!pad?.connected) continue;
        if (pad.mapping === 'standard') return pad;
        // Some USB/Bluetooth pads expose a conventional left stick without a mapping.
        if (!unmapped && pad.mapping === '' && pad.axes.length >= 2 && pad.buttons.length >= 2) unmapped = pad;
      }
      return unmapped;
    } catch {
      // The browser may restrict the API in this context.
    }
    return null;
  }

  function poll(enabled = true, violet = false) {
    if (!enabled) {
      suspended = true;
      return idle;
    }
    const pad = firstPad();
    connected = Boolean(pad);
    if (!pad) {
      previous = idle;
      suspended = false;
      return idle;
    }

    const pressed = index => Boolean(pad.buttons[index]?.pressed);
    const stickX = pad.axes[0] ?? 0;
    const stickY = pad.axes[1] ?? 0;
    const length = Math.hypot(stickX, stickY);
    const strength = length > DEADZONE ? (Math.min(1, length) - DEADZONE) / (1 - DEADZONE) / length : 0;
    const dpadX = Number(pressed(RIGHT)) - Number(pressed(LEFT));
    const dpadY = Number(pressed(DOWN)) - Number(pressed(UP));
    const state = {
      horizontal: dpadX || (Math.abs(stickX) >= .55 ? Math.sign(stickX) : 0),
      action: pressed(ACTION),
      dx: dpadX || (dpadY ? 0 : stickX * strength),
      dy: dpadY || (dpadX ? 0 : stickY * strength),
      slow: pressed(SLOW),
      pause: pressed(PAUSE),
      confirm: pressed(CONFIRM),
      secondary: pressed(SECONDARY),
      menuStep: dpadY || (Math.abs(stickY) >= .6 ? Math.sign(stickY) : 0),
    };
    if (violet) {
      // Violet 0.5 applies a per-axis dead zone, including diagonal inputs.
      const axis = a => Math.sign(a) * Math.max(0, Math.min(1, (Math.abs(a)-.17)/.83));
      state.dx = dpadX || axis(stickX);
      state.dy = dpadY || axis(stickY);
      state.sound = pressed(3);
    }
    const last = previous;
    previous = state;
    if (suspended) {
      suspended = Boolean(state.dx || state.dy || state.slow || state.pause || state.action || state.confirm || state.secondary || state.menuStep);
      return idle;
    }
    return {
      ...state,
      ...(state.horizontal && state.horizontal !== last.horizontal ? { horizontalPress: state.horizontal } : {}),
      ...(violet ? {sound:state.sound && !last.sound} : {}),
      action: state.action && !last.action,
      pause: state.pause && !last.pause,
      confirm: state.confirm && !last.confirm,
      secondary: state.secondary && !last.secondary,
      menuStep: state.menuStep !== last.menuStep ? state.menuStep : 0,
    };
  }

  return {
    poll,
    get connected() { return connected; },
    suspend() { suspended = true; },
  };
}

if (typeof module !== 'undefined') module.exports = createHoneyBeeGamepad;
