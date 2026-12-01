// EMBERFALL input: keyboard + mouse state, one frame of edge-triggered presses.
// One job: turn raw DOM events into the game's key/mouse picture.

export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(), // keys pressed since the last frame was consumed
    mouseX: 0, mouseY: 0, // canvas (logical 1280x720) coordinates
    mouseDown: false,
    clicked: false, // left button pressed since last consume
    rightClicked: false,
  };
  const toLogical = (clientX, clientY) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * 1280,
      y: ((clientY - r.top) / r.height) * 720,
    };
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const p = toLogical(e.clientX, e.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toLogical(e.clientX, e.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
    if (e.button === 0) { input.mouseDown = true; input.clicked = true; }
    if (e.button === 2) input.rightClicked = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('blur', () => { input.keys.clear(); input.mouseDown = false; });
  return input;
}

export function keyDown(input, code) {
  return input.keys.has(code);
}

export function keyPressed(input, code) {
  return input.pressed.has(code);
}

export function anyMoveKey(input) {
  return keyDown(input, 'KeyW') || keyDown(input, 'KeyA') || keyDown(input, 'KeyS') || keyDown(input, 'KeyD')
    || keyDown(input, 'ArrowUp') || keyDown(input, 'ArrowDown') || keyDown(input, 'ArrowLeft') || keyDown(input, 'ArrowRight');
}

export function moveVector(input) {
  let x = 0, y = 0;
  if (keyDown(input, 'KeyA') || keyDown(input, 'ArrowLeft')) x -= 1;
  if (keyDown(input, 'KeyD') || keyDown(input, 'ArrowRight')) x += 1;
  if (keyDown(input, 'KeyW') || keyDown(input, 'ArrowUp')) y -= 1;
  if (keyDown(input, 'KeyS') || keyDown(input, 'ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y };
}

// Clear edge-triggered state at the end of each frame.
export function endFrameInput(input) {
  input.pressed.clear();
  input.clicked = false;
  input.rightClicked = false;
}
