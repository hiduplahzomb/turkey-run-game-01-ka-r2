// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 648 };

// The simulation's fixed step, in seconds: 60 updates a second whatever the
// display's rate.
export const STEP = 1 / 60;

// One run: 1000 metres from the dinner table to the forest gate. The world
// scrolls at PX_PER_M pixels per metre; a clean run takes about 50 seconds
// against a 60-second dinner countdown.
export const PX_PER_M = 22;
export const RUN_LENGTH_M = 1000;
export const DINNER_SECONDS = 60;

// Tilly runs at a fixed screen x; the world scrolls past her.
export const PLAYER_X = 320;

export const PLAYER = {
  width: 64,
  height: 72,
  jumpVelocity: 1150,
  gravity: 2600,
  baseSpeed: 440, // px/s of world scroll = 20 m/s
  dashSpeed: 980,
  dashTime: 0.38,
  dashCooldown: 0.15,
  slideTime: 0.55,
  stumbleTime: 0.7,
  invulnerable: 1.2,
};

export const CHEF = {
  startGapPx: 210, // chef starts 210px behind Tilly
  creepPerSecond: 2.5, // the chef slowly gains on a clean run
  hitLossPx: 40, // gap lost when Tilly stumbles into an obstacle
  slipLossPx: 25, // gap lost slipping on a gravy puddle
  sabotageGainPx: 75, // gap won when a sabotage trips the chef
  dashGainPx: 55, // gap won across one dash burst
};

export const FEATHERS_MAX = 3;

export const SCORE = {
  corn: 10,
  pie: 25,
  feather: 15,
  sabotageBase: 50, // times the current combo
  metre: 1,
};

// Three zones in order: the chaotic kitchen and dining room, the farmyard,
// then the forest gate. Each zone tints the background and picks its props.
export const ZONES = [
  { from: 0, to: 350, name: 'kitchen', sky: ['#ffcf8a', '#ff9d5c', '#e86a4a'] },
  { from: 350, to: 700, name: 'farmyard', sky: ['#ffd98a', '#f7a55c', '#dd7a48'] },
  { from: 700, to: 1000, name: 'forest', sky: ['#ffc27a', '#ef8f52', '#c96a44'] },
];

export function zoneAt(distanceM) {
  for (const zone of ZONES) {
    if (distanceM < zone.to) return zone;
  }
  return ZONES[ZONES.length - 1];
}

// Fixed set-pieces (metres) so the run always has its big moments: golden
// feathers to find, and the final gauntlet just before the gate — a swinging
// carving knife over a pumpkin stack and a serving table, the climax of the
// escape.
export const SET_PIECES = [
  { at: 120, kind: 'table' },
  { at: 200, kind: 'feather' },
  { at: 285, kind: 'knife' },
  { at: 430, kind: 'barrel' },
  { at: 500, kind: 'feather' },
  { at: 610, kind: 'knife' },
  { at: 760, kind: 'pot' },
  { at: 800, kind: 'feather' },
  { at: 880, kind: 'knife' },
  { at: 952, kind: 'gauntlet' },
];

// How many things of each kind can exist at once; pools are allocated once.
export const POOL_SIZE = 96;

export const PALETTE = {
  skyTop: '#ffd98a',
  skyMid: '#ff9d5c',
  skyLow: '#e86a4a',
  sun: '#fff3c4',
  hillFar: '#c98a52',
  hillNear: '#a8653a',
  barn: '#7a4530',
  barnRoof: '#5e3222',
  windmill: '#6b3f2a',
  fence: '#8a5a33',
  fenceDark: '#6e4525',
  ground: '#8a5a2e',
  groundDark: '#6e4525',
  grass: '#c98a3f',
  leaf: ['#e8702a', '#d94f1e', '#f2a33c', '#b83a1e'],
  tillyBody: '#8a5a2b',
  tillyBelly: '#c99a5b',
  tillyTail: ['#a0522d', '#d2691e', '#e8a33c', '#7a3a1e'],
  tillyHead: '#d8c9a8',
  tillyWattle: '#e5534b',
  tillyBeak: '#f2a33c',
  chefSkin: '#e8a07a',
  chefFace: '#e0705a',
  chefHat: '#f5f0e6',
  chefShirt: '#f5f0e6',
  chefApron: '#4a6a8a',
  chefPants: '#3a3a44',
  dog: '#7a4a26',
  knifeBlade: '#dfe6ee',
  knifeHandle: '#3a2a1a',
  oven: '#4a4a52',
  ovenGlow: '#ff7a2a',
  gravy: '#a83232',
  gravyShine: '#d95f5f',
  pumpkin: '#e8702a',
  pumpkinDark: '#b84e14',
  corn: '#f2c94c',
  cornHusk: '#7a9a3a',
  pie: '#c98a4a',
  featherGold: '#ffd94a',
  wood: '#8a5a33',
  woodDark: '#6e4525',
  woodLight: '#b98a5a',
  panel: '#2e2118',
  text: '#fff6e8',
  textDark: '#3a2418',
  muted: '#d8b89a',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'not-on-the-menu.best';
