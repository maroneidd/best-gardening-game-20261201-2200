// Drawing only: the garden's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The beds are the hero: soil, crops at every stage of growth, the gardener with
// the watering can in hand, the seed and harvest inventory and the season's calendar.
import { CROPS, CROP_ORDER, DAYS_PER_SEASON, DAY_SECONDS, FIELD, FONT, GRID, PALETTE, SEASONS, TOTAL_DAYS } from './config.js';
import { cropPrice, dayInSeason, seasonOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TOOL_PANEL = { x: 16, y: 88, width: 268, row: 62, top: 132 };
const BOTTOM = { y: 676, height: 36 };
const SEASON_COLORS = ['#7cb342', '#f2c94c', '#ef7d1a'];

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const coinsLabel = cachedLabel('');
  const dayLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function ellipse(x, y, rx, ry) {
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function leaf(x, y, size, color, tilt) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, size, size * 0.45, tilt, 0, Math.PI * 2);
    context.fill();
  }

  /** A crop at one of its four stages, drawn inside its bed. */
  function drawCrop(type, stage, cx, cy, cell) {
    const crop = CROPS[type];
    const base = cy + cell * 0.28;
    if (stage === 0) {
      context.fillStyle = crop.seed;
      for (const dx of [-14, 0, 14]) ellipse(cx + dx, base - 4, 4, 3);
      return;
    }
    context.strokeStyle = crop.leaf;
    context.lineWidth = 3;
    if (stage === 1) {
      leaf(cx - 10, base - 12, 10, crop.sprout, -0.5);
      leaf(cx + 10, base - 12, 10, crop.sprout, 0.5);
      return;
    }
    // Stem and leaves for the growing and mature stages.
    context.beginPath();
    context.moveTo(cx, base);
    context.lineTo(cx, base - 34);
    context.stroke();
    leaf(cx - 16, base - 20, 14, crop.leaf, -0.6);
    leaf(cx + 16, base - 24, 14, crop.leaf, 0.6);
    leaf(cx - 8, base - 32, 12, crop.leaf, -0.4);
    leaf(cx + 8, base - 34, 12, crop.leaf, 0.4);
    if (stage < 3) return;
    // Mature: the fruit that shows what the crop is.
    context.fillStyle = crop.fruit;
    if (type === 'pumpkin') {
      ellipse(cx, base - 8, 22, 17);
      context.strokeStyle = '#d84315';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx - 10, base - 22);
      context.quadraticCurveTo(cx, base - 2, cx - 10, base + 6);
      context.moveTo(cx + 10, base - 22);
      context.quadraticCurveTo(cx, base - 2, cx + 10, base + 6);
      context.stroke();
    } else if (type === 'carrot') {
      for (const dx of [-14, 0, 14]) {
        context.beginPath();
        context.moveTo(cx + dx - 7, base - 16);
        context.lineTo(cx + dx + 7, base - 16);
        context.lineTo(cx + dx, base + 8);
        context.closePath();
        context.fill();
      }
    } else if (type === 'radish') {
      for (const dx of [-14, 0, 14]) ellipse(cx + dx, base - 2, 9, 9);
    } else {
      for (const [dx, dy] of [[-14, -14], [10, -20], [0, -6]]) ellipse(cx + dx, base + dy, 7, 8);
    }
  }

  function drawWeed(cx, cy, cell) {
    context.strokeStyle = '#33691e';
    context.lineWidth = 3;
    for (const [dx, h] of [[-12, 26], [0, 34], [12, 24]]) {
      context.beginPath();
      context.moveTo(cx + dx, cy + cell * 0.3);
      context.lineTo(cx + dx * 1.6, cy + cell * 0.3 - h);
      context.stroke();
    }
  }

  /** The gardener, standing at the selected bed with the tool in hand. */
  function drawGardener(tool, cx, cy, cell) {
    const x = cx;
    const y = cy + cell * 0.32;
    // Legs and overalls.
    context.fillStyle = '#5d4037';
    context.fillRect(x - 12, y - 26, 9, 26);
    context.fillRect(x + 3, y - 26, 9, 26);
    context.fillStyle = '#1565c0';
    context.fillRect(x - 13, y - 52, 26, 28);
    // Arms reaching for the tool.
    context.fillStyle = '#ffcc9e';
    context.fillRect(x + 10, y - 48, 16, 7);
    // Head and straw hat.
    context.fillStyle = '#ffcc9e';
    context.beginPath();
    context.arc(x, y - 62, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#f2c94c';
    context.beginPath();
    context.ellipse(x, y - 70, 20, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(x - 11, y - 82, 22, 12);
    // The tool in hand: the watering can, a seed packet or the shovel.
    if (tool === 'water') {
      context.fillStyle = PALETTE.water;
      roundRect(x + 22, y - 52, 26, 20, 5);
      context.fill();
      context.strokeStyle = PALETTE.water;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x + 48, y - 46);
      context.lineTo(x + 62, y - 58);
      context.stroke();
      context.fillStyle = '#b3e5fc';
      ellipse(x + 64, y - 58, 5, 4);
    } else if (tool === 'shovel') {
      context.strokeStyle = '#8d6e63';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x + 24, y - 50);
      context.lineTo(x + 40, y - 78);
      context.stroke();
      context.fillStyle = '#90a4ae';
      context.beginPath();
      context.moveTo(x + 40, y - 78);
      context.lineTo(x + 50, y - 64);
      context.lineTo(x + 34, y - 62);
      context.closePath();
      context.fill();
    } else {
      context.fillStyle = CROPS[tool].fruit;
      roundRect(x + 22, y - 52, 18, 22, 3);
      context.fill();
      context.fillStyle = '#fff8e7';
      context.fillRect(x + 26, y - 46, 10, 8);
    }
  }

  function drawBed(plot, index, selected, hovered) {
    const col = index % GRID.cols;
    const row = Math.floor(index / GRID.cols);
    const x = GRID.x + col * (GRID.cell + GRID.gap);
    const y = GRID.y + row * (GRID.cell + GRID.gap);
    const cx = x + GRID.cell / 2;
    const cy = y + GRID.cell / 2;
    roundRect(x, y, GRID.cell, GRID.cell, 10);
    context.fillStyle = plot.moisture > 0 ? PALETTE.soilWet : PALETTE.soilDry;
    context.fill();
    context.strokeStyle = PALETTE.bedEdge;
    context.lineWidth = 3;
    context.stroke();
    // Furrows in the soil.
    context.strokeStyle = 'rgba(0,0,0,0.18)';
    context.lineWidth = 2;
    for (const fy of [y + 34, y + 64, y + 94]) {
      context.beginPath();
      context.moveTo(x + 10, fy);
      context.lineTo(x + GRID.cell - 10, fy);
      context.stroke();
    }
    if (plot.moisture > 0) {
      context.fillStyle = 'rgba(79,195,247,0.85)';
      for (const [dx, dy] of [[-30, -20], [24, -34], [36, 18], [-18, 30]]) ellipse(cx + dx, cy + dy, 4, 3);
    }
    if (plot.crop !== null) drawCrop(plot.crop.type, plot.crop.stage, cx, cy, GRID.cell);
    if (plot.weed) drawWeed(cx, cy, GRID.cell);
    if (plot.splash > 0) {
      context.fillStyle = `rgba(79,195,247,${0.7 * plot.splash})`;
      for (const [dx, dy] of [[-20, -30], [0, -44], [20, -30]]) ellipse(cx + dx, cy + dy, 5, 6);
    }
    if (index === selected) {
      roundRect(x - 3, y - 3, GRID.cell + 6, GRID.cell + 6, 12);
      context.strokeStyle = '#fff176';
      context.lineWidth = 4;
      context.stroke();
    } else if (index === hovered) {
      roundRect(x - 3, y - 3, GRID.cell + 6, GRID.cell + 6, 12);
      context.strokeStyle = 'rgba(255,255,255,0.5)';
      context.lineWidth = 3;
      context.stroke();
    }
  }

  function draw(state, screen, best, hovered) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, hovered);
    if (screen === SCREEN_TITLE) {
      drawTools(state, false);
      drawBottom(state);
      drawTitlePanel(best);
      return;
    }
    drawTopBar(state);
    drawTools(state, true);
    drawBottom(state);
    drawHudMessage(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', ['The garden will wait for you.'], 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      const won = state.won;
      drawPanel(
        won ? 'Harvest Festival!' : 'Season Over',
        won
          ? [`You earned ${state.earned} coins — the village feasts!`, `Best harvest ${best} coins.`]
          : [`You earned ${state.earned} of ${state.target} coins.`, `Best harvest ${best} coins.`],
        'Press Space or click to play again',
      );
    }
  }

  function drawField(state, hovered) {
    // Grass and a warm sky strip behind the beds.
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 72, FIELD.width, FIELD.height - 72);
    context.fillStyle = PALETTE.grassDark;
    for (let x = 0; x < FIELD.width; x += 46) {
      context.beginPath();
      context.moveTo(x, 720);
      context.lineTo(x + 12, 690);
      context.lineTo(x + 24, 720);
      context.closePath();
      context.fill();
    }
    for (let index = 0; index < state.plots.length; index += 1) {
      drawBed(state.plots[index], index, state.selected, hovered);
    }
    // The gardener stands at the selected bed with the tool in hand.
    const sel = state.selected;
    const col = sel % GRID.cols;
    const row = Math.floor(sel / GRID.cols);
    drawGardener(state.tool, GRID.x + col * (GRID.cell + GRID.gap) + GRID.cell / 2, GRID.y + row * (GRID.cell + GRID.gap) + GRID.cell / 2, GRID.cell);
    if (state.weather === 'rain') {
      context.strokeStyle = 'rgba(179,229,252,0.7)';
      context.lineWidth = 2;
      for (let i = 0; i < 40; i += 1) {
        const rx = 300 + ((i * 173) % 900);
        const ry = 90 + ((i * 97) % 560);
        context.beginPath();
        context.moveTo(rx, ry);
        context.lineTo(rx - 8, ry + 22);
        context.stroke();
      }
    }
  }

  function drawTopBar(state) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, 72);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 70, FIELD.width, 2);
    // Title and coins.
    leaf(34, 30, 12, PALETTE.leaf, -0.5);
    leaf(48, 24, 12, PALETTE.leaf, 0.5);
    text('Sunny Plot', 62, 42, 30, PALETTE.text, 'left');
    context.fillStyle = PALETTE.coin;
    context.beginPath();
    context.arc(252, 32, 12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#8d6e63';
    text('C', 252, 37, 15, '#8d6e63', 'center');
    text(coinsLabel(`${state.coins} coins · goal ${state.target}`), 272, 40, 22, PALETTE.text, 'left');
    // Day, season and the day timer.
    const season = SEASONS[seasonOf(state.day)];
    text(dayLabel(`Day ${state.day} · ${season}`), 460, 32, 22, PALETTE.text, 'left');
    const frac = 1 - state.dayTimer / DAY_SECONDS;
    context.fillStyle = '#e0d5b8';
    roundRect(460, 44, 180, 10, 5);
    context.fill();
    context.fillStyle = PALETTE.button;
    roundRect(460, 44, Math.max(6, 180 * frac), 10, 5);
    context.fill();
    // Weather as an icon, never text: a sun, or a cloud with rain.
    if (state.weather === 'rain') {
      context.fillStyle = '#90a4ae';
      ellipse(712, 30, 16, 10);
      ellipse(700, 34, 11, 8);
      ellipse(724, 34, 11, 8);
      context.fillStyle = PALETTE.water;
      for (const dx of [-8, 0, 8]) ellipse(704 + dx, 48, 2, 4);
    } else {
      context.fillStyle = '#f9a825';
      context.beginPath();
      context.arc(712, 32, 11, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#f9a825';
      context.lineWidth = 2;
      for (let a = 0; a < 8; a += 1) {
        const ang = (a * Math.PI) / 4;
        context.beginPath();
        context.moveTo(712 + Math.cos(ang) * 15, 32 + Math.sin(ang) * 15);
        context.lineTo(712 + Math.cos(ang) * 20, 32 + Math.sin(ang) * 20);
        context.stroke();
      }
    }
    // The season's calendar: one cell per day, coloured by season.
    for (let d = 1; d <= TOTAL_DAYS; d += 1) {
      const cx = 800 + (d - 1) * 20;
      roundRect(cx, 20, 17, 26, 4);
      context.fillStyle = SEASON_COLORS[seasonOf(d)];
      context.fill();
      if (d < state.day) {
        context.strokeStyle = '#ffffff';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(cx + 4, 33);
        context.lineTo(cx + 8, 37);
        context.lineTo(cx + 13, 28);
        context.stroke();
      } else {
        text(String(d), cx + 8.5, 38, 12, '#2e2a1e', 'center');
      }
      if (d === state.day) {
        roundRect(cx - 2, 18, 21, 30, 5);
        context.strokeStyle = '#ffffff';
        context.lineWidth = 3;
        context.stroke();
      }
    }
    text(`Day ${dayInSeason(state.day)}/${DAYS_PER_SEASON}`, 800, 62, 14, PALETTE.muted, 'left');
  }

  /** The tool panel: seed packets with their counts, the watering can and the shovel. */
  function drawTools(state, active) {
    const areas = hitAreas().tools;
    context.fillStyle = PALETTE.panel;
    roundRect(TOOL_PANEL.x, TOOL_PANEL.y, TOOL_PANEL.width, 576, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    text('Tools', TOOL_PANEL.x + 18, TOOL_PANEL.y + 34, 24, PALETTE.text, 'left');
    for (let i = 0; i < areas.length; i += 1) {
      const area = areas[i];
      const y = area.y;
      const chosen = state.tool === area.tool;
      context.fillStyle = chosen ? '#e8f5d6' : '#fffdf5';
      roundRect(area.x, y, area.w, area.h, 8);
      context.fill();
      context.strokeStyle = chosen ? PALETTE.button : '#e0d5b8';
      context.lineWidth = chosen ? 3 : 1;
      context.stroke();
      if (CROPS[area.tool] !== undefined) {
        const crop = CROPS[area.tool];
        context.fillStyle = crop.fruit;
        ellipse(area.x + 26, y + 26, 11, 11);
        text(`${crop.name} seed`, area.x + 48, y + 24, 18, PALETTE.text, 'left');
        text(`x${state.seeds[area.tool]} · ${crop.seedCost} coins`, area.x + 48, y + 46, 15, PALETTE.muted, 'left');
        text(`[${i + 1}]`, area.x + area.w - 14, y + 26, 15, PALETTE.muted, 'right');
      } else if (area.tool === 'water') {
        context.fillStyle = PALETTE.water;
        roundRect(area.x + 12, y + 16, 26, 20, 5);
        context.fill();
        context.strokeStyle = PALETTE.water;
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(area.x + 38, y + 22);
        context.lineTo(area.x + 50, y + 12);
        context.stroke();
        text('Watering can', area.x + 60, y + 30, 18, PALETTE.text, 'left');
        text('[5]', area.x + area.w - 14, y + 30, 15, PALETTE.muted, 'right');
      } else {
        context.strokeStyle = '#8d6e63';
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(area.x + 20, y + 40);
        context.lineTo(area.x + 34, y + 14);
        context.stroke();
        context.fillStyle = '#90a4ae';
        context.beginPath();
        context.moveTo(area.x + 34, y + 14);
        context.lineTo(area.x + 44, y + 28);
        context.lineTo(area.x + 28, y + 30);
        context.closePath();
        context.fill();
        text('Shovel', area.x + 56, y + 24, 18, PALETTE.text, 'left');
        text('clear weeds', area.x + 56, y + 46, 15, PALETTE.muted, 'left');
        text('[6]', area.x + area.w - 14, y + 30, 15, PALETTE.muted, 'right');
      }
    }
    const hy = TOOL_PANEL.y + 500;
    text('Click a bed to use the tool.', TOOL_PANEL.x + 18, hy, 15, PALETTE.muted, 'left');
    text('Arrows move · Space uses', TOOL_PANEL.x + 18, hy + 22, 15, PALETTE.muted, 'left');
    text('B buys a seed · G sells', TOOL_PANEL.x + 18, hy + 44, 15, PALETTE.muted, 'left');
    text('N ends the day · P pauses', TOOL_PANEL.x + 18, hy + 66, 15, PALETTE.muted, 'left');
    if (!active) {
      context.fillStyle = 'rgba(29,43,31,0.25)';
      roundRect(TOOL_PANEL.x, TOOL_PANEL.y, TOOL_PANEL.width, 576, 12);
      context.fill();
    }
  }

  /** The harvest inventory, the sell and end-day buttons and the message line. */
  function drawBottom(state) {
    const areas = hitAreas();
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, BOTTOM.y, FIELD.width, BOTTOM.height);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, BOTTOM.y, FIELD.width, 2);
    let x = 300;
    text('Harvest:', x, BOTTOM.y + 24, 18, PALETTE.text, 'left');
    x += 78;
    for (const type of CROP_ORDER) {
      context.fillStyle = CROPS[type].fruit;
      ellipse(x + 8, BOTTOM.y + 18, 8, 8);
      text(`x${state.harvest[type]}`, x + 20, BOTTOM.y + 24, 17, PALETTE.text, 'left');
      x += 74;
    }
    let worth = 0;
    for (const type of CROP_ORDER) worth += state.harvest[type] * cropPrice(type, state.day);
    text(`worth ${worth} coins`, x, BOTTOM.y + 24, 15, PALETTE.muted, 'left');
    for (const [key, label] of [['sell', 'Sell harvest (G)'], ['endDay', 'End day (N)']]) {
      const b = areas[key];
      context.fillStyle = PALETTE.button;
      roundRect(b.x, b.y, b.w, b.h, 8);
      context.fill();
      text(label, b.x + b.w / 2, b.y + 22, 16, '#ffffff', 'center');
    }
  }

  function drawHudMessage(state) {
    text(state.message, 300, 668, 16, '#ffffff', 'left');
  }

  function drawPanel(title, lines, prompt) {
    const height = 200 + lines.length * 30;
    const x = (FIELD.width - 620) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(29,43,31,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, 620, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    text(title, FIELD.width / 2, y + 66, 40, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 116 + index * 30, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 20, PALETTE.coin, 'center');
  }

  function drawTitlePanel(best) {
    drawPanel(
      'Sunny Plot',
      [
        'Plant seeds, water the beds, harvest at the right time.',
        'Earn 400 coins before Autumn ends to win the festival.',
        `Best harvest ${best} coins.`,
      ],
      'Press Space or click to start',
    );
  }

  /** Clickable rectangles, in field coordinates: tool rows, sell and end-day buttons. */
  function hitAreas() {
    const tools = [];
    const rows = [...CROP_ORDER, 'water', 'shovel'];
    for (let i = 0; i < rows.length; i += 1) {
      tools.push({
        tool: rows[i],
        x: TOOL_PANEL.x + 10,
        y: TOOL_PANEL.top + i * (TOOL_PANEL.row + 8),
        w: TOOL_PANEL.width - 20,
        h: TOOL_PANEL.row,
      });
    }
    return {
      tools,
      sell: { x: 1000, y: BOTTOM.y + 3, w: 150, h: 30 },
      endDay: { x: 1160, y: BOTTOM.y + 3, w: 104, h: 30 },
    };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, hitAreas };
}
