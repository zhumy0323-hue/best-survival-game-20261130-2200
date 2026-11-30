// Saltwind Haven — keyboard and mouse. WASD or arrows to walk, E (or a
// click) to gather, Space (or a click on a wolf) to strike, 1–5 to craft,
// Q to eat, P or Esc to pause, Enter to start or restart.

export const CRAFT_KEYS = { Digit1: 'campfire', Digit2: 'torch', Digit3: 'spear', Digit4: 'shelter', Digit5: 'bandage' };

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    // Mouse position in canvas pixels; main.js converts it to world space.
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false,
  };

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function onPointerDown(e) {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = e.clientX - rect.left;
    state.mouseY = e.clientY - rect.top;
    state.mouseDown = true;
    state.clicked = true;
  }
  function onPointerUp() {
    state.mouseDown = false;
  }
  function onPointerMove(e) {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = e.clientX - rect.left;
    state.mouseY = e.clientY - rect.top;
  }

  return {
    state,
    attach() {
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      canvas.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointermove', onPointerMove);
    },
    /** Movement vector for this frame, from WASD or the arrow keys. */
    move() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      return { x, y };
    },
    /** True once per press of E. */
    gatherPressed() {
      if (keys.has('KeyE')) { keys.delete('KeyE'); return true; }
      return false;
    },
    /** True once per press of Space. */
    attackPressed() {
      if (keys.has('Space')) { keys.delete('Space'); return true; }
      return false;
    },
    /** The craft just keyed (1–5), or null. */
    craftPressed() {
      for (const [code, name] of Object.entries(CRAFT_KEYS)) {
        if (keys.has(code)) { keys.delete(code); return name; }
      }
      return null;
    },
    /** True once per press of Q. */
    eatPressed() {
      if (keys.has('KeyQ')) { keys.delete('KeyQ'); return true; }
      return false;
    },
    /** True once per press of Enter. */
    enterPressed() {
      if (keys.has('Enter')) { keys.delete('Enter'); return true; }
      return false;
    },
    /** True once per press of P or Escape. */
    pausePressed() {
      if (keys.has('KeyP') || keys.has('Escape')) {
        keys.delete('KeyP');
        keys.delete('Escape');
        return true;
      }
      return false;
    },
    /** True once per click; the caller decides gather vs. attack. */
    clickPressed() {
      if (state.clicked) { state.clicked = false; return true; }
      return false;
    },
  };
}

/** A scripted input for the autopilot: same shape as a step's input. */
export function scriptedInput(mx, my, opts = {}) {
  return {
    mx, my,
    gather: opts.gather ?? false,
    attack: opts.attack ?? false,
    craft: opts.craft ?? null,
    eat: opts.eat ?? false,
  };
}
