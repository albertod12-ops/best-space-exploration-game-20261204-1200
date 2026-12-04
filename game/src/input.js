// Input: keyboard thrust (WASD / arrows), E to scan, F to dock-collect, mouse
// click to set an autopilot target, P to pause, Enter to start. One place, so
// the main loop never touches a key code directly.
export const ACTION_START = 'start';
export const ACTION_PAUSE = 'pause';
export const ACTION_SCAN = 'scan';
export const ACTION_DOCK = 'dock';

export function createInput(canvas) {
  const keys = new Set();
  let clickTarget = null; // world coords, set by a click, cleared on arrival
  let clickedAt = 0;

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyE: ACTION_SCAN,
    KeyF: ACTION_DOCK,
    KeyP: ACTION_PAUSE,
    Enter: ACTION_START,
    Space: ACTION_START,
  };

  function onKeyDown(e) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'Space'].includes(action) || e.code.startsWith('Arrow')) e.preventDefault();
    keys.add(action);
  }
  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (action) keys.delete(action);
  }
  function onBlur() {
    keys.clear();
  }
  function onClick(e) {
    const rect = canvas.getBoundingClientRect();
    clickTarget = { x: e.clientX - rect.left, y: e.clientY - rect.top, at: performance.now() };
    clickedAt = performance.now();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('click', onClick);

  // Thrust vector from held keys, normalised; null when no thrust key is down.
  function thrustVector() {
    let x = 0;
    let y = 0;
    if (keys.has('left')) x -= 1;
    if (keys.has('right')) x += 1;
    if (keys.has('up')) y -= 1;
    if (keys.has('down')) y += 1;
    if (x === 0 && y === 0) return null;
    const len = Math.hypot(x, y);
    return { x: x / len, y: y / len };
  }

  return {
    thrustVector,
    scanHeld: () => keys.has(ACTION_SCAN),
    dockHeld: () => keys.has(ACTION_DOCK),
    pressed: (action) => keys.has(action),
    consumeStart: () => {
      if (keys.has(ACTION_START)) { keys.delete(ACTION_START); return true; }
      return false;
    },
    consumePause: () => {
      if (keys.has(ACTION_PAUSE)) { keys.delete(ACTION_PAUSE); return true; }
      return false;
    },
    takeClick: () => {
      const c = clickTarget;
      clickTarget = null;
      return c;
    },
    clickAgeMs: () => (clickedAt ? performance.now() - clickedAt : Infinity),
  };
}
