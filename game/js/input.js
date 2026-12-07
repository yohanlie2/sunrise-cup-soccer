// Keyboard + mouse input. Tracks held keys, edge-triggered actions and the
// mouse position in canvas coordinates (canvas is scaled by CSS).

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 640,
    mouseY: 400,
    mouseClicked: false,
    passPressed: false, // edge: X key or mouse click
    shootHeld: false,
    shootReleased: false, // edge: Space released (charged shot)
    shootCharge: 0, // 0..1 while Space is held
    pausePressed: false,
    mutePressed: false,
    restartPressed: false,
    enterPressed: false,
    difficultyPressed: null, // 'rookie' | 'pro' | 'legend' on keys 1/2/3
    anyKey: false,
  };

  const KEY_ACTIONS = {
    KeyX: 'pass',
    KeyP: 'pause',
    KeyM: 'mute',
    KeyR: 'restart',
    Enter: 'enter',
    Space: 'shoot',
    Digit1: 'rookie',
    Digit2: 'pro',
    Digit3: 'legend',
  };

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 800,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    input.keys.add(event.code);
    input.anyKey = true;
    const action = KEY_ACTIONS[event.code];
    if (action === 'pass') input.passPressed = true;
    if (action === 'pause') input.pausePressed = true;
    if (action === 'mute') input.mutePressed = true;
    if (action === 'restart') input.restartPressed = true;
    if (action === 'enter') input.enterPressed = true;
    if (action === 'shoot') input.shootHeld = true;
    if (action === 'rookie' || action === 'pro' || action === 'legend') {
      input.difficultyPressed = action;
    }
  });

  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
    if (event.code === 'Space' && input.shootHeld) {
      input.shootHeld = false;
      input.shootReleased = true;
    }
  });

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPos(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPos(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseClicked = true;
    input.passPressed = true; // click = pass toward the cursor
    input.anyKey = true;
  });

  return input;
}

// Movement axes from WASD or arrow keys: -1..1 on each axis.
export function moveAxes(input) {
  const k = input.keys;
  const x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
  const y = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len, active: x !== 0 || y !== 0 };
}

// Clear edge-triggered flags at the end of each frame.
export function endFrameInput(input) {
  input.passPressed = false;
  input.shootReleased = false;
  input.pausePressed = false;
  input.mutePressed = false;
  input.restartPressed = false;
  input.enterPressed = false;
  input.difficultyPressed = null;
  input.mouseClicked = false;
}
