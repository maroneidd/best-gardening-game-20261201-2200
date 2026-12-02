// Keyboard and pointer input for the gardening game. Held keys move the plot cursor;
// one-shot presses (use a tool, end the day, sell, pause) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost and never counted
// twice. The mouse does the same work: click a bed to use the tool in hand, click a
// seed packet to pick it up.

export const ACTION_USE = 1;
export const ACTION_END_DAY = 2;
export const ACTION_SELL = 4;
export const ACTION_PAUSE = 8;
export const ACTION_BUY = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const USE = new Set(['Space', 'Enter']);
const END_DAY = new Set(['KeyN']);
const SELL = new Set(['KeyG']);
const PAUSE = new Set(['KeyP', 'Escape']);
const BUY = new Set(['KeyB']);
const SEEDS = new Set(['Digit1', 'Digit2', 'Digit3', 'Digit4']);
const WATER = new Set(['Digit5', 'KeyQ']);
const SHOVEL = new Set(['Digit6', 'KeyX']);

export function createInput(target) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let toolKey = '';
  let click = null;
  let hover = { x: -1, y: -1 };

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (USE.has(event.code)) { if (!event.repeat) actions |= ACTION_USE; }
    else if (END_DAY.has(event.code)) { if (!event.repeat) actions |= ACTION_END_DAY; }
    else if (SELL.has(event.code)) { if (!event.repeat) actions |= ACTION_SELL; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (BUY.has(event.code)) { if (!event.repeat) actions |= ACTION_BUY; }
    else if (SEEDS.has(event.code) || WATER.has(event.code) || SHOVEL.has(event.code)) {
      if (!event.repeat) toolKey = event.code;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false; right = false; up = false; down = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    hover = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });

  return {
    /** -1, 0 or 1 on each axis for the held keys. */
    move() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The tool key pressed since the last call ('' when none). */
    takeToolKey() {
      const taken = toolKey;
      toolKey = '';
      return taken;
    },
    /** The pointer click since the last call (null when none), in canvas CSS pixels. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    hover() {
      return hover;
    },
  };
}
