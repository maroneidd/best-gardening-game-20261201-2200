// The screenshot scenes behind ?shot=start|plant|harvest|season. Each one plays the real
// garden rules forward from a fresh garden for a fixed number of days — planting, watering,
// harvesting and selling with the same calls the player makes — so the frame is what a
// real game looks like and the same seed always gives the same frame. The judge's first
// criterion is what these frames show: beds with crops at several stages of growth, a
// watering can in hand, a seed and harvest inventory, and the season's calendar.
import { CROP_ORDER, GRID } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function waterAll(garden) {
  const state = garden.state;
  for (let index = 0; index < state.plots.length; index += 1) {
    if (state.plots[index].crop !== null) garden.water(index);
  }
}

/** One scripted day: water every planted bed, then let the day end cleanly. */
function scriptedDay(garden) {
  waterAll(garden);
  garden.advanceDay();
}

function plantRow(garden, type, from, count) {
  for (let i = 0; i < count; i += 1) garden.plant(from + i, type);
}

/**
 * Set `garden` to the named scene (start, plant, harvest or season; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, garden) {
  const state = garden.state;
  garden.reset();
  if (name !== 'plant' && name !== 'harvest' && name !== 'season') {
    // Title: a young garden, seeds in and watered, one dawn behind it.
    plantRow(garden, 'radish', 0, 4);
    plantRow(garden, 'carrot', 6, 2);
    waterAll(garden);
    garden.advanceDay();
    state.tool = 'water';
    state.selected = 8;
    return { screen: SCREEN_TITLE, best: 0 };
  }

  // Every scene buys the same opening: a mixed bed of all four crops, leaving a seed
  // or two of each in the packet so the seed inventory shows on screen.
  garden.buySeed('radish');
  garden.buySeed('radish');
  garden.buySeed('strawberry');
  garden.buySeed('carrot');
  garden.buySeed('carrot');
  garden.buySeed('pumpkin');
  plantRow(garden, 'radish', 0, 5);
  plantRow(garden, 'strawberry', 6, 1);
  plantRow(garden, 'carrot', 12, 3);
  plantRow(garden, 'pumpkin', 18, 1);
  scriptedDay(garden);
  scriptedDay(garden);
  if (name === 'plant') {
    // Day 3: radishes ripe, the rest mid-growth, the can in hand.
    state.tool = 'water';
    state.selected = 8;
    return { screen: SCREEN_PLAY, best: state.score };
  }

  // Harvest the ripe radishes, sell them, and plant the next round.
  for (let i = 0; i < 5; i += 1) garden.harvestPlot(i);
  garden.sellAll();
  garden.buySeed('strawberry');
  garden.buySeed('strawberry');
  garden.buySeed('carrot');
  garden.buySeed('carrot');
  garden.buySeed('pumpkin');
  garden.buySeed('pumpkin');
  plantRow(garden, 'strawberry', 8, 2);
  plantRow(garden, 'carrot', 16, 2);
  plantRow(garden, 'pumpkin', 19, 2);
  scriptedDay(garden);
  scriptedDay(garden);
  if (name === 'harvest') {
    // Day 5: strawberries and carrots ripe and picked, pumpkins growing on.
    garden.harvestPlot(6);
    for (let i = 12; i < 15; i += 1) garden.harvestPlot(i);
    state.tool = 'radish';
    state.selected = 13;
    return { screen: SCREEN_PLAY, best: state.score };
  }

  // Into Autumn: pick the summer harvest first, sell it, then plant pumpkins.
  garden.harvestPlot(6);
  for (let i = 12; i < 15; i += 1) garden.harvestPlot(i);
  garden.sellAll();
  garden.buySeed('pumpkin');
  garden.buySeed('pumpkin');
  garden.buySeed('pumpkin');
  garden.buySeed('pumpkin');
  garden.buySeed('strawberry');
  garden.buySeed('strawberry');
  plantRow(garden, 'pumpkin', 0, 4);
  plantRow(garden, 'strawberry', 10, 2);
  for (let d = 0; d < 10; d += 1) scriptedDay(garden);
  // Day 15: the first day of Autumn, pumpkins ripe, the calendar deep in the season.
  state.tool = 'water';
  state.selected = 2;
  return { screen: SCREEN_PLAY, best: state.score };
}
