// Sunny Plot: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. The gardening game is built around its beds: crops at several
// stages of growth, a watering can in hand, a seed and harvest inventory, and the
// season's calendar on screen.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One garden day in real seconds; the player may also end the day early (N or the button). */
export const DAY_SECONDS = 30;

/** Days in a season; three seasons make one game: Spring, Summer, Autumn. */
export const DAYS_PER_SEASON = 7;
export const SEASONS = ['Spring', 'Summer', 'Autumn'];
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length;

/** Coins the gardener starts with, and the target that wins the season. */
export const START_COINS = 60;
export const WIN_COINS = 400;

/** The garden bed grid: 6 beds across, 4 down. */
export const GRID = { cols: 6, rows: 4, x: 300, y: 120, cell: 124, gap: 10 };

/**
 * The four crops, each on its own schedule: radishes pay fast and cheap, strawberries
 * pay again after every harvest, carrots are steady, pumpkins are slow and rich. A crop
 * harvested in its favourite season sells for half as much again, so what to plant now
 * is a real choice against what the season rewards.
 */
export const CROPS = {
  radish: { name: 'Radish', days: 2, seedCost: 5, sellPrice: 12, season: 0, regrows: 0, sprout: '#7ec850', leaf: '#3f9e3f', fruit: '#e5484d', seed: '#f2c94c' },
  strawberry: { name: 'Strawberry', days: 3, seedCost: 12, sellPrice: 16, season: 1, regrows: 2, sprout: '#7ec850', leaf: '#2f7d32', fruit: '#e5396b', seed: '#f2c94c' },
  carrot: { name: 'Carrot', days: 3, seedCost: 8, sellPrice: 20, season: 2, regrows: 0, sprout: '#7ec850', leaf: '#43a047', fruit: '#ef7d1a', seed: '#f2c94c' },
  pumpkin: { name: 'Pumpkin', days: 5, seedCost: 15, sellPrice: 45, season: 2, regrows: 0, sprout: '#8bc34a', leaf: '#2e7d32', fruit: '#f57c00', seed: '#f2c94c' },
};
export const CROP_ORDER = ['radish', 'strawberry', 'carrot', 'pumpkin'];

/** Growth stages a crop shows: seed, sprout, growing, mature. */
export const STAGES = 4;

/** Chance a plot sprouts a weed at dawn, and what a weed costs the crop that day. */
export const WEED_CHANCE = 0.08;

/** Weather: rain waters every bed at dawn. */
export const RAIN_CHANCE = 0.22;

/** How many plots can be weedy or watered at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 24;

export const PALETTE = {
  backdrop: '#1d2b1f',
  sky: '#bfe3ec',
  skyWarm: '#f6e3b4',
  soilDry: '#8a6b4a',
  soilWet: '#6b4e33',
  soilDark: '#5d4128',
  bedEdge: '#4c3a26',
  grass: '#7cb342',
  grassDark: '#689f38',
  leaf: '#43a047',
  panel: '#fff8e7',
  panelEdge: '#d7c9a3',
  text: '#2e2a1e',
  muted: '#7a6f5a',
  coin: '#f2c94c',
  water: '#4fc3f7',
  heart: '#e5484d',
  button: '#558b2f',
  buttonHover: '#689f38',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best harvest is kept between visits (this browser only). */
export const BEST_KEY = 'sunny-plot.best';
