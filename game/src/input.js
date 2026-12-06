// HELIOS DRIFT — input.js
// One job: keyboard and pointer input. WASD / arrows thrust, Shift or
// Space boosts, E scans, R repairs, P pauses, Enter starts and
// restarts. Clicking also starts, and clicking a nearby target scans it.

export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
    // Edge-triggered actions, consumed once by the main loop.
    scanPressed: false,
    repairPressed: false,
    pausePressed: false,
    confirmPressed: false,
    clickX: null,
    clickY: null,
    clicked: false,
  };
}

const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
  Space: 'boost',
};

export function attachInput(input, canvas, callbacks) {
  window.addEventListener('keydown', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) {
      input[mapped] = true;
      if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'KeyE') input.scanPressed = true;
    else if (event.code === 'KeyR') input.repairPressed = true;
    else if (event.code === 'KeyP') input.pausePressed = true;
    else if (event.code === 'Enter') input.confirmPressed = true;
  });

  window.addEventListener('keyup', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) input[mapped] = false;
  });

  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.boost = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clickX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.clickY = (event.clientY - rect.top) * (canvas.height / rect.height);
    input.clicked = true;
    if (callbacks.onPointerDown) callbacks.onPointerDown();
  });
}

// Clear the one-shot flags after the main loop has read them.
export function clearEdgeInput(input) {
  input.scanPressed = false;
  input.repairPressed = false;
  input.pausePressed = false;
  input.confirmPressed = false;
  input.clicked = false;
  input.clickX = null;
  input.clickY = null;
}
