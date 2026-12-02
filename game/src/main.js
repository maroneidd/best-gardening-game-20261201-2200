// Boot and the one loop for Sunny Plot, a complete gardening game: beds with crops at
// several stages of growth, a watering can in hand, a seed and harvest inventory, and the
// season's calendar on screen. Input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between four
// screens: title, play, paused and game over.
//
// ?seed=N fixes the garden's weather and weeds. ?shot=start|plant|harvest|season (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CROP_ORDER, DAY_SECONDS, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGarden, EVENT_DAY, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT, EVENT_SELL, EVENT_WATER, EVENT_WIN, TOOL_SHOVEL, TOOL_WATER } from './world.js';
import { ACTION_BUY, ACTION_END_DAY, ACTION_PAUSE, ACTION_SELL, ACTION_USE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** How fast the plot cursor repeats while an arrow key is held, in seconds. */
const MOVE_REPEAT = 0.18;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** Canvas CSS pixels to field coordinates: the field is scaled to fit the window. */
function toField(cssX, cssY) {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  const ox = (window.innerWidth - FIELD.width * scale) / 2;
  const oy = (window.innerHeight - FIELD.height * scale) / 2;
  return { x: (cssX - ox) / scale, y: (cssY - oy) / scale };
}

function runShot(name) {
  const scene = stageShot(name, garden);
  let painted = 0;
  function paint() {
    renderer.draw(garden.state, scene.screen, scene.best, -1);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let moveTimer = 0;
  let hovered = -1;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each harvest.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    garden.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water the beds, harvest at the right time.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (garden.state.earned > best) {
      best = garden.state.earned;
      saveBest(best);
    }
    announce(garden.state.won ? `You won! Earned ${garden.state.earned} coins.` : `Season over. Earned ${garden.state.earned} coins. Best ${best}.`);
  }

  function playSound(events) {
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_WATER) audio.water();
    if (events & EVENT_HARVEST) audio.harvest();
    if (events & EVENT_SELL) audio.sell();
    if (events & EVENT_DAY) audio.day();
    if (events & EVENT_WIN) audio.win();
  }

  function useToolAt(index) {
    const events = garden.useTool(index);
    playSound(events);
    if (events & EVENT_WIN) endGame();
    else if (events) announce(garden.state.message);
  }

  function handleClick(field) {
    const areas = renderer.hitAreas();
    for (const area of areas.tools) {
      if (field.x >= area.x && field.x < area.x + area.w && field.y >= area.y && field.y < area.y + area.h) {
        garden.state.tool = area.tool;
        audio.plant();
        announce(`Picked up the ${area.tool === TOOL_WATER ? 'watering can' : area.tool === TOOL_SHOVEL ? 'shovel' : area.tool + ' seeds'}.`);
        return;
      }
    }
    const sell = areas.sell;
    if (field.x >= sell.x && field.x < sell.x + sell.w && field.y >= sell.y && field.y < sell.y + sell.h) {
      const events = garden.sellAll();
      playSound(events);
      if (events & EVENT_WIN) endGame();
      else announce(garden.state.message);
      return;
    }
    const endDay = areas.endDay;
    if (field.x >= endDay.x && field.x < endDay.x + endDay.w && field.y >= endDay.y && field.y < endDay.y + endDay.h) {
      const events = garden.advanceDay();
      playSound(events);
      if (events & (EVENT_WIN | EVENT_OVER)) endGame();
      else announce(garden.state.message);
      return;
    }
    const index = garden.plotAt(field.x, field.y);
    if (index >= 0) {
      garden.state.selected = index;
      useToolAt(index);
    }
  }

  function moveCursor(move, dt) {
    if (move.x === 0 && move.y === 0) {
      moveTimer = 0;
      return;
    }
    moveTimer -= dt;
    if (moveTimer > 0) return;
    moveTimer = MOVE_REPEAT;
    const cols = 6;
    let selected = garden.state.selected;
    if (move.x !== 0) selected = Math.min(23, Math.max(0, selected + move.x));
    if (move.y !== 0) {
      const next = selected + move.y * cols;
      if (next >= 0 && next < 24) selected = next;
    }
    garden.state.selected = selected;
  }

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    if (toolKey !== '') {
      const map = { Digit1: CROP_ORDER[0], Digit2: CROP_ORDER[1], Digit3: CROP_ORDER[2], Digit4: CROP_ORDER[3], Digit5: TOOL_WATER, KeyQ: TOOL_WATER, Digit6: TOOL_SHOVEL, KeyX: TOOL_SHOVEL };
      if (map[toolKey] !== undefined) garden.state.tool = map[toolKey];
    }
    const click = input.takeClick();
    if (click !== null) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PLAY) handleClick(toField(click.x, click.y));
      return;
    }
    if (actions & ACTION_USE && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_USE && screen === SCREEN_PLAY) useToolAt(garden.state.selected);
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_USE) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_END_DAY) {
      const events = garden.advanceDay();
      playSound(events);
      if (events & (EVENT_WIN | EVENT_OVER)) endGame();
      else announce(garden.state.message);
    }
    if (actions & ACTION_SELL) {
      const events = garden.sellAll();
      playSound(events);
      if (events & EVENT_WIN) endGame();
      else announce(garden.state.message);
    }
    if (actions & ACTION_BUY) {
      const tool = garden.state.tool;
      if (CROP_ORDER.includes(tool)) {
        const events = garden.buySeed(tool);
        if (events) audio.plant();
        announce(garden.state.message);
      }
    }
  }

  function step(dt) {
    if (screen === SCREEN_TITLE) return;
    const events = garden.step(dt);
    playSound(events);
    if (events & (EVENT_WIN | EVENT_OVER)) endGame();
    else if (events & EVENT_DAY) announce(garden.state.message);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    const hover = input.hover();
    if (hover.x >= 0) {
      const field = toField(hover.x, hover.y);
      hovered = garden.plotAt(field.x, field.y);
    }
    if (screen === SCREEN_PLAY) {
      moveCursor(input.move(), dt);
      accumulator += dt;
      while (accumulator >= STEP) {
        step(STEP);
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(garden.state, screen, best, hovered);
  }

  // Leaving the tab pauses a running game rather than letting the day run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // The play-test driver reads the live game through this handle.
  window.__garden = { get screen() { return screen; }, get state() { return garden.state; } };

  announce('Sunny Plot. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
