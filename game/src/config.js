// Every tuning number and colour for Mothlight, in one place. The garden is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const MOTH = {
  radius: 16,
  speed: 350,
  dashSpeed: 980,
  dashTime: 0.18,
  dashCooldown: 1.1,
  dashInvulnerable: 0.28,
  hitInvulnerable: 1.6,
  turn: 14,
};

export const LIVES = 3;

/** Pollen orbs drift and glow; collecting them is the wave's work. */
export const POLLEN = {
  radius: 10,
  points: 10,
  baseCount: 6,
  perWave: 1,
  maxCount: 12,
  drift: 26,
  comboWindow: 4,
  maxCombo: 5,
};

/** A moonpetal is rare, golden and worth a lot; it fades after a few seconds. */
export const MOONPETAL = {
  radius: 16,
  points: 100,
  spawnEvery: 17,
  lifetime: 6,
};

/** Gloom wisps chase the moth. Their speed and number grow with the wave. */
export const WISP = {
  radius: 15,
  baseSpeed: 92,
  speedPerWave: 13,
  maxSpeed: 260,
  turn: 2.6,
  baseCount: 2,
  perWave: 1,
  maxCount: 8,
  banishPoints: 25,
};

/** Pollen to gather before the wave clears; the bonus grows with the wave. */
export const WAVE = {
  baseQuota: 8,
  perWave: 2,
  clearBonus: 50,
  max: 99,
};

/** Floating score popups and sparkle bursts; the pools are allocated once, at boot. */
export const PARTICLES = 96;
export const POPUPS = 24;

export const PALETTE = {
  backdrop: '#0a0618',
  skyTop: '#171233',
  skyBottom: '#241a4d',
  hill: '#120d2b',
  flower: '#3a2a6e',
  flowerCore: '#8f7bd8',
  mothBody: '#ffe9a8',
  mothWing: '#ffd166',
  mothGlow: '#ffedb0',
  pollen: '#ffd94d',
  pollenCore: '#fff3b0',
  moonpetal: '#ffe9f5',
  moonpetalCore: '#ff9ecf',
  wisp: '#2a1b4d',
  wispEye: '#ff5d73',
  wispGlow: '#7b4dff',
  dash: '#9be8ff',
  text: '#f4f0ff',
  muted: '#b3a8d8',
  panel: '#1c1440',
  panelEdge: '#4a3694',
  danger: '#ff5d73',
  gold: '#ffd94d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'mothlight.best';
