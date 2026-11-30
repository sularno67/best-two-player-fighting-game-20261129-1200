// Keyboard and mouse input for two players on one keyboard.
// P1: A/D move, W jump, S block/crouch, F jab, G heavy, H special, E dash.
// P2: arrows move/jump/block, , jab, . heavy, / special, Numpad0 dash
// (Numpad1/2/3 are alternates for P2's three attacks).
// Mouse: clickable on-screen buttons (start, rematch, how to play, pause).

const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', heavy: 'KeyG', special: 'KeyH', dash: 'KeyE',
};

const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'Comma', heavy: 'Period', special: 'Slash', dash: 'Numpad0',
  jabAlt: 'Numpad1', heavyAlt: 'Numpad2', specialAlt: 'Numpad3',
  dashAlt: 'ShiftRight',
};

/** An empty per-player input frame: held keys plus edge-triggered presses. */
export function emptyInput() {
  return {
    left: false, right: false, jump: false, block: false, crouch: false,
    dash: false, jab: false, heavy: false, special: false,
  };
}

/** Create the input state for a canvas; call read() once per fixed step. */
export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const buttons = []; // { x, y, w, h, onClick } in logical stage coordinates
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    // Arrow keys and space scroll the page: keep them for the game.
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    pressed.clear();
  });

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left - offsetX) / scale;
    const y = (event.clientY - rect.top - offsetY) / scale;
    for (const button of buttons) {
      if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
        button.onClick();
        return;
      }
    }
  });

  /** Tell the input where the logical stage sits on the canvas. */
  function setTransform(nextScale, nextOffsetX, nextOffsetY) {
    scale = nextScale;
    offsetX = nextOffsetX;
    offsetY = nextOffsetY;
  }

  /** Register a clickable rectangle (logical coordinates) for this frame. */
  function setButtons(list) {
    buttons.length = 0;
    for (const button of list) buttons.push(button);
  }

  function readPlayer(keys) {
    const input = emptyInput();
    input.left = held.has(keys.left);
    input.right = held.has(keys.right);
    input.jump = held.has(keys.jump);
    input.block = held.has(keys.block);
    input.crouch = held.has(keys.block);
    input.dash = pressed.has(keys.dash) || (keys.dashAlt !== undefined && pressed.has(keys.dashAlt));
    input.jab = pressed.has(keys.jab) || (keys.jabAlt !== undefined && pressed.has(keys.jabAlt));
    input.heavy = pressed.has(keys.heavy) || (keys.heavyAlt !== undefined && pressed.has(keys.heavyAlt));
    input.special = pressed.has(keys.special) || (keys.specialAlt !== undefined && pressed.has(keys.specialAlt));
    return input;
  }

  /** Read both players' inputs for one fixed step; edge presses are consumed. */
  function read() {
    const p1 = readPlayer(P1_KEYS);
    const p2 = readPlayer(P2_KEYS);
    pressed.clear();
    return { p1, p2 };
  }

  /** True if Space or Enter was just pressed (menu confirm). */
  function confirmPressed() {
    const hit = pressed.has('Space') || pressed.has('Enter');
    if (hit) pressed.delete('Space');
    return hit;
  }

  /** True if Escape or KeyP was just pressed (pause toggle). */
  function pausePressed() {
    return pressed.has('Escape') || pressed.has('KeyP');
  }

  return { read, confirmPressed, pausePressed, setButtons, setTransform };
}
