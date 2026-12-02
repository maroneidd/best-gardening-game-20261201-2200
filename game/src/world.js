// The garden's rules and state, with no drawing and no browser in it: the beds and their
// crops at several stages of growth, water and soil that carry between days, the seed and
// harvest inventory, the season's calendar, the weather, the coins and the win. step()
// advances one fixed step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates after
// createGarden returns.
import { CROPS, CROP_ORDER, DAYS_PER_SEASON, DAY_SECONDS, GRID, POOL_SIZE, RAIN_CHANCE, SEASONS, STAGES, START_COINS, TOTAL_DAYS, WEED_CHANCE, WIN_COINS } from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_DAY = 8;
export const EVENT_SELL = 16;
export const EVENT_WIN = 32;
export const EVENT_OVER = 64;
export const EVENT_WEED = 128;
export const EVENT_BUY = 256;

export const TOOL_WATER = 'water';
export const TOOL_SHOVEL = 'shovel';

export function seasonOf(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** The sell price of a crop today: half as much again in its favourite season. */
export function cropPrice(type, day) {
  const crop = CROPS[type];
  return seasonOf(day) === crop.season ? Math.round(crop.sellPrice * 1.5) : crop.sellPrice;
}

export function createGarden(random) {
  const plots = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    plots.push({ crop: null, moisture: 0, weed: false, splash: 0 });
  }
  const seeds = { radish: 4, strawberry: 1, carrot: 2, pumpkin: 0 };
  const harvest = { radish: 0, strawberry: 0, carrot: 0, pumpkin: 0 };
  const state = {
    plots, seeds, harvest,
    coins: START_COINS, earned: 0, day: 1, dayTimer: DAY_SECONDS,
    weather: 'sunny', target: WIN_COINS, over: null, won: false,
    tool: 'radish', selected: 7, message: '', score: 0,
  };

  function reset() {
    for (const plot of plots) {
      plot.crop = null;
      plot.moisture = 0;
      plot.weed = false;
      plot.splash = 0;
    }
    seeds.radish = 4; seeds.strawberry = 1; seeds.carrot = 2; seeds.pumpkin = 0;
    for (const type of CROP_ORDER) harvest[type] = 0;
    state.coins = START_COINS;
    state.earned = 0;
    state.day = 1;
    state.dayTimer = DAY_SECONDS;
    state.weather = 'sunny';
    state.over = null;
    state.won = false;
    state.tool = 'radish';
    state.selected = 7;
    state.message = 'Plant a seed to begin.';
    state.score = 0;
  }

  function plotAt(x, y) {
    for (let index = 0; index < plots.length; index += 1) {
      const col = index % GRID.cols;
      const row = Math.floor(index / GRID.cols);
      const px = GRID.x + col * (GRID.cell + GRID.gap);
      const py = GRID.y + row * (GRID.cell + GRID.gap);
      if (x >= px && x < px + GRID.cell && y >= py && y < py + GRID.cell) return index;
    }
    return -1;
  }

  function stageOf(crop) {
    if (crop === null) return -1;
    if (crop.grown >= CROPS[crop.type].days) return STAGES - 1;
    return Math.min(STAGES - 2, Math.floor((crop.grown * (STAGES - 1)) / CROPS[crop.type].days));
  }

  function plant(index, type) {
    const plot = plots[index];
    if (plot === undefined || plot.crop !== null || plot.weed) return 0;
    if (seeds[type] <= 0) {
      state.message = `No ${CROPS[type].name} seeds left — buy more below.`;
      return 0;
    }
    seeds[type] -= 1;
    plot.crop = { type, grown: 0, left: CROPS[type].regrows };
    state.message = `${CROPS[type].name} planted. Water it so it grows.`;
    return EVENT_PLANT;
  }

  function water(index) {
    const plot = plots[index];
    if (plot === undefined) return 0;
    plot.moisture = 1;
    plot.splash = 1;
    state.message = 'Watered. Moist soil grows crops at dawn.';
    return EVENT_WATER;
  }

  function clearWeed(index) {
    const plot = plots[index];
    if (plot === undefined || !plot.weed) return 0;
    plot.weed = false;
    state.message = 'Weed cleared.';
    return EVENT_WEED;
  }

  function harvestPlot(index) {
    const plot = plots[index];
    if (plot === undefined || plot.crop === null) return 0;
    if (stageOf(plot.crop) < STAGES - 1) {
      state.message = 'Not ripe yet — wait for the last stage.';
      return 0;
    }
    const type = plot.crop.type;
    harvest[type] += 1;
    let events = EVENT_HARVEST;
    if (plot.crop.left > 0) {
      plot.crop.left -= 1;
      plot.crop.grown = Math.max(0, CROPS[type].days - 1);
      state.message = `${CROPS[type].name} picked — the plant grows another.`;
    } else {
      plot.crop = null;
      state.message = `${CROPS[type].name} harvested. Sell it at the market.`;
    }
    return events;
  }

  function buySeed(type) {
    const cost = CROPS[type].seedCost;
    if (state.coins < cost) {
      state.message = `Not enough coins for ${CROPS[type].name} seeds.`;
      return 0;
    }
    state.coins -= cost;
    seeds[type] += 1;
    state.message = `Bought a ${CROPS[type].name} seed.`;
    return EVENT_BUY;
  }

  function harvestValue() {
    let total = 0;
    for (const type of CROP_ORDER) total += harvest[type] * cropPrice(type, state.day);
    return total;
  }

  function sellAll() {
    const value = harvestValue();
    if (value === 0) {
      state.message = 'Nothing to sell yet — harvest something first.';
      return 0;
    }
    state.coins += value;
    state.earned += value;
    for (const type of CROP_ORDER) harvest[type] = 0;
    state.message = `Sold the harvest for ${value} coins.`;
    if (state.earned >= state.target) {
      state.won = true;
      state.over = 'win';
      return EVENT_SELL | EVENT_WIN;
    }
    return EVENT_SELL;
  }

  /** Use the current tool on a plot: plant, water, clear a weed or harvest. */
  function useTool(index) {
    const plot = plots[index];
    if (plot === undefined) return 0;
    if (state.tool === TOOL_WATER) return water(index);
    if (state.tool === TOOL_SHOVEL) return clearWeed(index);
    if (plot.crop !== null && stageOf(plot.crop) === STAGES - 1) return harvestPlot(index);
    return plant(index, state.tool);
  }

  function rollWeather() {
    state.weather = random() < RAIN_CHANCE ? 'rain' : 'sunny';
    if (state.weather === 'rain') {
      for (const plot of plots) plot.moisture = 1;
    }
  }

  function advanceDay() {
    for (const plot of plots) {
      if (plot.crop !== null && !plot.weed && plot.moisture > 0) {
        plot.crop.grown += 1;
      }
      plot.moisture = Math.max(0, plot.moisture - 0.5);
    }
    state.day += 1;
    state.dayTimer = DAY_SECONDS;
    let events = EVENT_DAY;
    if (state.day > TOTAL_DAYS) {
      state.over = state.earned >= state.target ? 'win' : 'over';
      state.won = state.over === 'win';
      return events | (state.won ? EVENT_WIN : EVENT_OVER);
    }
    rollWeather();
    for (const plot of plots) {
      if (random() < WEED_CHANCE) plot.weed = true;
    }
    state.message = state.weather === 'rain'
      ? `Day ${state.day} — rain watered every bed.`
      : `Day ${state.day} — a sunny day in ${SEASONS[seasonOf(state.day)]}.`;
    return events;
  }

  /**
   * One fixed step. The day timer runs down; when it ends, the day ends cleanly:
   * watered crops grow, the season's calendar moves on, and a new day's weather rolls.
   */
  function step(dt) {
    let events = 0;
    if (state.over !== null) return events;
    for (const plot of plots) {
      if (plot.splash > 0) plot.splash = Math.max(0, plot.splash - dt * 2);
    }
    state.dayTimer -= dt;
    if (state.dayTimer <= 0) events |= advanceDay();
    state.score = state.earned + state.coins - START_COINS;
    return events;
  }

  reset();
  return { state, reset, step, plotAt, stageOf, plant, water, clearWeed, harvestPlot, buySeed, sellAll, useTool, advanceDay, harvestValue, cropPrice };
}
