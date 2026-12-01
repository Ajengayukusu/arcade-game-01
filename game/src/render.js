// Drawing only: the arena's state and the current screen in, pixels out. The 1280x720
// garden is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The night garden is drawn with canvas shapes only: a violet sky, twinkling stars,
// glowing flowers along the bottom, the gold pollen, the pink moonpetal, the purple wisps
// and the glow-moth with flapping wings. Canvas text paints the HUD and the panels.

import { FIELD, FONT, LIVES, MOTH, MOONPETAL, PALETTE, POLLEN, WAVE, WISP } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 74 };
const HEART_SIZE = 22;
const HEART_GAP = 8;
const TAU = Math.PI * 2;

function cachedLabel(prefix) {
  let value = -1;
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
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');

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
    context.fillText(value, x, y);
  }

  function glowCircle(x, y, radius, core, halo) {
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius * 3);
    gradient.addColorStop(0, halo);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(x, y, radius * 3, 0, TAU);
    context.fill();
    context.fillStyle = core;
    context.beginPath();
    context.arc(x, y, radius, 0, TAU);
    context.fill();
  }

  function drawGarden(state, time) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    for (let index = 0; index < state.stars.length; index += 1) {
      const star = state.stars[index];
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.8 + star.phase));
      context.globalAlpha = twinkle;
      context.fillStyle = '#cfc4ff';
      context.fillRect(star.x, star.y, star.size, star.size);
    }
    context.globalAlpha = 1;

    // A low hill along the bottom, with glowing flowers on it.
    context.fillStyle = PALETTE.hill;
    context.beginPath();
    context.moveTo(0, FIELD.height);
    context.lineTo(0, FIELD.height - 96);
    context.quadraticCurveTo(FIELD.width / 2, FIELD.height - 150, FIELD.width, FIELD.height - 92);
    context.lineTo(FIELD.width, FIELD.height);
    context.closePath();
    context.fill();
    for (let index = 0; index < state.flowers.length; index += 1) {
      const flower = state.flowers[index];
      const sway = Math.sin(time * 1.2 + flower.phase) * 2;
      const glow = 0.55 + 0.45 * Math.sin(time * 2 + flower.phase);
      context.globalAlpha = 0.5 + 0.3 * glow;
      context.fillStyle = PALETTE.flower;
      context.beginPath();
      context.arc(flower.x + sway, flower.y, flower.size, 0, TAU);
      context.fill();
      context.fillStyle = PALETTE.flowerCore;
      context.beginPath();
      context.arc(flower.x + sway, flower.y, flower.size * 0.38, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawPollen(state) {
    for (let index = 0; index < state.pollen.length; index += 1) {
      const orb = state.pollen[index];
      if (!orb.active) continue;
      const pulse = 1 + 0.18 * Math.sin(orb.pulse);
      glowCircle(orb.x, orb.y, POLLEN.radius * pulse, PALETTE.pollenCore, 'rgba(255,217,77,0.28)');
      context.fillStyle = PALETTE.pollen;
      context.beginPath();
      context.arc(orb.x, orb.y, POLLEN.radius * 0.55 * pulse, 0, TAU);
      context.fill();
    }
    const petal = state.moonpetal;
    if (petal.active) {
      const blink = petal.life < 1.5 ? (Math.floor(petal.life * 6) % 2 === 0 ? 0.35 : 1) : 1;
      context.globalAlpha = blink;
      const breathe = 1 + 0.22 * Math.sin(petal.phase * 4);
      glowCircle(petal.x, petal.y, MOONPETAL.radius * breathe, PALETTE.moonpetalCore, 'rgba(255,158,207,0.35)');
      context.fillStyle = PALETTE.moonpetal;
      context.beginPath();
      context.arc(petal.x, petal.y, MOONPETAL.radius * 0.5 * breathe, 0, TAU);
      context.fill();
      context.globalAlpha = 1;
    }
  }

  function drawWisps(state) {
    for (let index = 0; index < state.wisps.length; index += 1) {
      const wisp = state.wisps[index];
      if (!wisp.active) continue;
      const wobble = 1 + 0.1 * Math.sin(wisp.wobble * 3);
      glowCircle(wisp.x, wisp.y, WISP.radius * wobble, PALETTE.wisp, 'rgba(123,77,255,0.30)');
      // Two glowing eyes that face the direction it travels.
      const eyeX = Math.cos(wisp.angle) * 5;
      const eyeY = Math.sin(wisp.angle) * 5;
      context.fillStyle = PALETTE.wispEye;
      context.beginPath();
      context.arc(wisp.x + eyeX - 4, wisp.y + eyeY - 3, 2.6, 0, TAU);
      context.arc(wisp.x + eyeX + 4, wisp.y + eyeY - 3, 2.6, 0, TAU);
      context.fill();
    }
  }

  function drawMoth(state) {
    const moth = state.moth;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (moth.invulnerable > 0 && Math.floor(moth.invulnerable * 10) % 2 === 0) return;
    const dashing = moth.dashTime > 0;
    context.save();
    context.translate(moth.x, moth.y);
    context.rotate(moth.angle + Math.PI / 2);
    const flap = Math.sin(moth.flap) * 0.55;
    const wingColor = dashing ? PALETTE.dash : PALETTE.mothWing;
    // Wings, flapping.
    context.fillStyle = wingColor;
    context.beginPath();
    context.ellipse(-13, -4 - flap * 6, 11, 15 + flap * 8, -0.5 - flap * 0.4, 0, TAU);
    context.ellipse(13, -4 - flap * 6, 11, 15 + flap * 8, 0.5 + flap * 0.4, 0, TAU);
    context.fill();
    // Glow around the body.
    const glow = context.createRadialGradient(0, 0, 0, 0, 0, MOTH.radius * 2.4);
    glow.addColorStop(0, dashing ? 'rgba(155,232,255,0.45)' : 'rgba(255,237,176,0.4)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(0, 0, MOTH.radius * 2.4, 0, TAU);
    context.fill();
    // Body and head.
    context.fillStyle = PALETTE.mothBody;
    context.beginPath();
    context.ellipse(0, 2, 7, 13, 0, 0, TAU);
    context.fill();
    context.beginPath();
    context.arc(0, -12, 5, 0, TAU);
    context.fill();
    // Antennae.
    context.strokeStyle = PALETTE.mothBody;
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(-3, -15);
    context.quadraticCurveTo(-9, -24, -12, -26);
    context.moveTo(3, -15);
    context.quadraticCurveTo(9, -24, 12, -26);
    context.stroke();
    context.restore();
  }

  function drawParticles(state) {
    for (let index = 0; index < state.particles.length; index += 1) {
      const piece = state.particles[index];
      if (!piece.active) continue;
      context.globalAlpha = Math.max(0, piece.life / piece.maxLife);
      context.fillStyle = piece.color;
      context.beginPath();
      context.arc(piece.x, piece.y, piece.size, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawPopups(state) {
    for (let index = 0; index < state.popups.length; index += 1) {
      const note = state.popups[index];
      if (!note.active) continue;
      context.globalAlpha = Math.max(0, note.life / note.maxLife);
      text(note.text, note.x, note.y, 20, note.color, 'center');
    }
    context.globalAlpha = 1;
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(waveLabel(state.wave), 24, 18, 26, PALETTE.text, 'left');
    text(scoreLabel(state.score), FIELD.width / 2, 18, 28, PALETTE.text, 'center');
    // Combo meter under the score.
    if (state.combo > 1) {
      const width = 120;
      const x = FIELD.width / 2 - width / 2;
      const y = 56;
      context.fillStyle = 'rgba(255,255,255,0.15)';
      context.fillRect(x, y, width, 6);
      context.fillStyle = PALETTE.gold;
      context.fillRect(x, y, width * (state.comboTimer / 4), 6);
      text(`COMBO x${state.combo}`, FIELD.width / 2, 66, 16, PALETTE.gold, 'center');
    }
    // Lives: hearts in the top-right corner.
    const firstHeart = FIELD.width - 24 - LIVES * (HEART_SIZE + HEART_GAP) + HEART_GAP;
    text('LIVES', firstHeart - 14, 18, 26, PALETTE.text, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      const x = firstHeart + life * (HEART_SIZE + HEART_GAP);
      const y = 24;
      const filled = life < state.lives;
      context.fillStyle = filled ? PALETTE.danger : 'rgba(255,255,255,0.14)';
      context.beginPath();
      context.moveTo(x + HEART_SIZE / 2, y + HEART_SIZE * 0.85);
      context.bezierCurveTo(x, y + HEART_SIZE * 0.45, x + HEART_SIZE * 0.12, y, x + HEART_SIZE * 0.32, y);
      context.bezierCurveTo(x + HEART_SIZE * 0.45, y, x + HEART_SIZE / 2, y + HEART_SIZE * 0.18, x + HEART_SIZE / 2, y + HEART_SIZE * 0.18);
      context.bezierCurveTo(x + HEART_SIZE / 2, y + HEART_SIZE * 0.18, x + HEART_SIZE * 0.55, y, x + HEART_SIZE * 0.68, y);
      context.bezierCurveTo(x + HEART_SIZE * 0.88, y, x + HEART_SIZE, y + HEART_SIZE * 0.45, x + HEART_SIZE / 2, y + HEART_SIZE * 0.85);
      context.fill();
    }
    // Dash cooldown pip under the hearts.
    const dashReady = state.moth.dashCooldown === 0;
    text(dashReady ? 'DASH READY' : 'DASH...', FIELD.width - 24, 56, 15, dashReady ? PALETTE.dash : PALETTE.muted, 'right');
    // Wave progress: pollen gathered toward the quota.
    text(`POLLEN ${state.quota} / ${WAVE.baseQuota + WAVE.perWave * (state.wave - 1)}`, 24, 56, 16, PALETTE.muted, 'left');
  }

  function drawBanner(state) {
    if (state.waveBanner > 0) {
      const alpha = Math.min(1, state.waveBanner);
      context.globalAlpha = alpha;
      text(`WAVE ${state.wave}`, FIELD.width / 2, 130, 52, PALETTE.gold, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Guide the glow-moth through the night garden.',
    'Gather pollen to clear each wave. Chain pickups for a combo.',
    'Gloom wisps chase you. Dash through one to banish it.',
    'Move with WASD or arrows, or steer with the mouse.',
    'Dash with Space or Shift. Pause with P.',
    '',
  ];
  const PAUSED_LINES = ['The wisps will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the garden, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGarden(state, time);
    drawPollen(state);
    drawWisps(state);
    drawMoth(state);
    drawParticles(state);
    drawPopups(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('MOTHLIGHT', TITLE_LINES, 'Press Enter or click to start');
      return;
    }
    drawHud(state);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = `WAVE ${state.wave}`;
      OVER_LINES[2] = bestLabel(best);
      drawPanel('Game over', OVER_LINES, 'Press Enter or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
