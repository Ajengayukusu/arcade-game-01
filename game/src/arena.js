// The game's rules and state, with no drawing and no browser in it: the glow-moth, the
// drifting pollen, the rare moonpetal, the chasing gloom wisps, waves, the combo, the dash
// and the score. step() advances one fixed step and returns what happened as bit flags, so
// the caller can react without the arena knowing about screens or sound. Nothing here
// allocates after createArena returns: every pool is filled once, at boot.

import { FIELD, LIVES, MOONPETAL, MOTH, PARTICLES, POLLEN, POPUPS, WAVE, WISP } from './config.js';
import { range } from './random.js';

export const KIND_POLLEN = 0;
export const KIND_MOONPETAL = 1;

export const EVENT_COLLECT = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_BANISH = 16;
export const EVENT_MOONPETAL = 32;

const TAU = Math.PI * 2;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createArena(random) {
  const moth = {
    x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0,
    angle: -Math.PI / 2, invulnerable: 0, dashTime: 0, dashCooldown: 0,
    dashX: 0, dashY: -1, flap: 0,
  };
  const pollen = [];
  for (let index = 0; index < POLLEN.maxCount; index += 1) {
    pollen.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, phase: 0, pulse: 0 });
  }
  const wisps = [];
  for (let index = 0; index < WISP.maxCount; index += 1) {
    wisps.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, angle: 0, wobble: 0 });
  }
  const moonpetal = { active: false, x: 0, y: 0, life: 0, phase: 0 };
  const particles = [];
  for (let index = 0; index < PARTICLES; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffd94d' });
  }
  const popups = [];
  for (let index = 0; index < POPUPS; index += 1) {
    popups.push({ active: false, x: 0, y: 0, text: '', life: 0, maxLife: 1, color: '#f4f0ff' });
  }
  const flowers = [];
  for (let index = 0; index < 26; index += 1) {
    flowers.push({
      x: range(random, 30, FIELD.width - 30),
      y: range(random, FIELD.height - 150, FIELD.height - 24),
      size: range(random, 5, 11),
      phase: range(random, 0, TAU),
    });
  }
  const stars = [];
  for (let index = 0; index < 70; index += 1) {
    stars.push({
      x: range(random, 8, FIELD.width - 8),
      y: range(random, 8, FIELD.height - 180),
      size: range(random, 1, 2.4),
      phase: range(random, 0, TAU),
    });
  }

  const state = {
    moth, pollen, wisps, moonpetal, particles, popups, flowers, stars,
    score: 0, lives: LIVES, wave: 1, quota: 0, combo: 1, comboTimer: 0,
    elapsed: 0, waveBanner: 0, moonTimer: MOONPETAL.spawnEvery, pollenTimer: 0,
  };

  function quotaNeeded() {
    return WAVE.baseQuota + WAVE.perWave * (state.wave - 1);
  }

  function pollenTarget() {
    return Math.min(POLLEN.maxCount, POLLEN.baseCount + POLLEN.perWave * (state.wave - 1));
  }

  function wispTarget() {
    return Math.min(WISP.maxCount, WISP.baseCount + WISP.perWave * (state.wave - 1));
  }

  function freePollen() {
    for (let index = 0; index < pollen.length; index += 1) {
      if (!pollen[index].active) return pollen[index];
    }
    return null;
  }

  function freeWisp() {
    for (let index = 0; index < wisps.length; index += 1) {
      if (!wisps[index].active) return wisps[index];
    }
    return null;
  }

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) {
      if (!particles[index].active) return particles[index];
    }
    return null;
  }

  function freePopup() {
    for (let index = 0; index < popups.length; index += 1) {
      if (!popups[index].active) return popups[index];
    }
    return null;
  }

  function burst(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const piece = freeParticle();
      if (piece === null) return;
      const angle = range(random, 0, TAU);
      const pace = range(random, speed * 0.3, speed);
      piece.active = true;
      piece.x = x;
      piece.y = y;
      piece.vx = Math.cos(angle) * pace;
      piece.vy = Math.sin(angle) * pace;
      piece.maxLife = range(random, 0.35, 0.7);
      piece.life = piece.maxLife;
      piece.size = range(random, 2, 4.5);
      piece.color = color;
    }
  }

  function popup(x, y, text, color) {
    const note = freePopup();
    if (note === null) return;
    note.active = true;
    note.x = x;
    note.y = y;
    note.text = text;
    note.color = color;
    note.maxLife = 1.1;
    note.life = note.maxLife;
  }

  function spawnPollen() {
    const orb = freePollen();
    if (orb === null) return;
    orb.active = true;
    orb.x = range(random, 50, FIELD.width - 50);
    orb.y = range(random, 90, FIELD.height - 60);
    orb.vx = range(random, -POLLEN.drift, POLLEN.drift);
    orb.vy = range(random, -POLLEN.drift, POLLEN.drift);
    orb.phase = range(random, 0, TAU);
    orb.pulse = range(random, 0, TAU);
  }

  function spawnWisp() {
    const wisp = freeWisp();
    if (wisp === null) return;
    // Enter from a random edge, never on top of the moth.
    const edge = Math.floor(random() * 4);
    if (edge === 0) { wisp.x = range(random, 0, FIELD.width); wisp.y = -30; }
    else if (edge === 1) { wisp.x = range(random, 0, FIELD.width); wisp.y = FIELD.height + 30; }
    else if (edge === 2) { wisp.x = -30; wisp.y = range(random, 0, FIELD.height); }
    else { wisp.x = FIELD.width + 30; wisp.y = range(random, 0, FIELD.height); }
    if (dist2(wisp.x, wisp.y, moth.x, moth.y) < 260 * 260) {
      wisp.x = FIELD.width - wisp.x;
      wisp.y = FIELD.height - wisp.y;
    }
    wisp.active = true;
    wisp.vx = 0;
    wisp.vy = 0;
    wisp.angle = Math.atan2(moth.y - wisp.y, moth.x - wisp.x);
    wisp.wobble = range(random, 0, TAU);
  }

  function spawnMoonpetal() {
    moonpetal.active = true;
    moonpetal.x = range(random, 80, FIELD.width - 80);
    moonpetal.y = range(random, 110, FIELD.height - 90);
    moonpetal.life = MOONPETAL.lifetime;
    moonpetal.phase = 0;
  }

  function banishWisp(wisp, award) {
    wisp.active = false;
    burst(wisp.x, wisp.y, '#7b4dff', 14, 170);
    if (award) {
      const points = WISP.banishPoints * state.combo;
      state.score += points;
      popup(wisp.x, wisp.y - 18, `+${points}`, '#9be8ff');
    }
  }

  function clearWave() {
    state.score += WAVE.clearBonus * state.wave;
    popup(FIELD.width / 2, FIELD.height / 2 - 60, `WAVE BONUS +${WAVE.clearBonus * state.wave}`, '#ffd94d');
    state.wave = Math.min(WAVE.max, state.wave + 1);
    state.quota = 0;
    state.waveBanner = 2.2;
    for (let index = 0; index < wisps.length; index += 1) wisps[index].active = false;
    moonpetal.active = false;
    state.moonTimer = MOONPETAL.spawnEvery;
  }

  function reset() {
    moth.x = FIELD.width / 2;
    moth.y = FIELD.height / 2 + 60;
    moth.vx = 0;
    moth.vy = 0;
    moth.angle = -Math.PI / 2;
    moth.invulnerable = 0;
    moth.dashTime = 0;
    moth.dashCooldown = 0;
    moth.flap = 0;
    for (let index = 0; index < pollen.length; index += 1) pollen[index].active = false;
    for (let index = 0; index < wisps.length; index += 1) wisps[index].active = false;
    for (let index = 0; index < particles.length; index += 1) particles[index].active = false;
    for (let index = 0; index < popups.length; index += 1) popups[index].active = false;
    moonpetal.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.quota = 0;
    state.combo = 1;
    state.comboTimer = 0;
    state.elapsed = 0;
    state.waveBanner = 0;
    state.moonTimer = MOONPETAL.spawnEvery;
    state.pollenTimer = 0;
    for (let index = 0; index < pollenTarget(); index += 1) spawnPollen();
    for (let index = 0; index < wispTarget(); index += 1) spawnWisp();
  }

  /**
   * One fixed step. `steer` is a {x, y} vector (each component -1..1) and `dash` asks for a
   * dash this step. With `harmless` set (the title screen's backdrop) things drift and the
   * wisps wander, but nothing touches the moth and nothing scores.
   */
  function step(dt, steer, dash, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.waveBanner > 0) state.waveBanner -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }

    // --- the moth ---
    if (moth.invulnerable > 0) moth.invulnerable = Math.max(0, moth.invulnerable - dt);
    if (moth.dashCooldown > 0) moth.dashCooldown = Math.max(0, moth.dashCooldown - dt);
    if (!harmless && dash && moth.dashCooldown === 0) {
      const length = Math.hypot(steer.x, steer.y);
      if (length > 0.01) {
        moth.dashX = steer.x / length;
        moth.dashY = steer.y / length;
      } else {
        moth.dashX = Math.cos(moth.angle);
        moth.dashY = Math.sin(moth.angle);
      }
      moth.dashTime = MOTH.dashTime;
      moth.dashCooldown = MOTH.dashCooldown;
      moth.invulnerable = Math.max(moth.invulnerable, MOTH.dashInvulnerable);
    }
    if (moth.dashTime > 0) {
      moth.dashTime -= dt;
      moth.vx = moth.dashX * MOTH.dashSpeed;
      moth.vy = moth.dashY * MOTH.dashSpeed;
      burst(moth.x, moth.y, '#9be8ff', 1, 40);
    } else {
      const targetX = steer.x * MOTH.speed;
      const targetY = steer.y * MOTH.speed;
      const blend = Math.min(1, MOTH.turn * dt);
      moth.vx += (targetX - moth.vx) * blend;
      moth.vy += (targetY - moth.vy) * blend;
    }
    moth.x = Math.min(FIELD.width - MOTH.radius, Math.max(MOTH.radius, moth.x + moth.vx * dt));
    moth.y = Math.min(FIELD.height - MOTH.radius, Math.max(MOTH.radius + 56, moth.y + moth.vy * dt));
    const speed = Math.hypot(moth.vx, moth.vy);
    if (speed > 40) moth.angle = Math.atan2(moth.vy, moth.vx);
    moth.flap += dt * (6 + speed / 60);

    // --- pollen ---
    let activePollen = 0;
    for (let index = 0; index < pollen.length; index += 1) {
      const orb = pollen[index];
      if (!orb.active) continue;
      activePollen += 1;
      orb.phase += dt;
      orb.pulse += dt * 3;
      orb.x += (orb.vx + Math.cos(orb.phase * 0.9) * 12) * dt;
      orb.y += (orb.vy + Math.sin(orb.phase * 1.1) * 12) * dt;
      if (orb.x < 30 || orb.x > FIELD.width - 30) orb.vx = -orb.vx;
      if (orb.y < 80 || orb.y > FIELD.height - 30) orb.vy = -orb.vy;
      orb.x = Math.min(FIELD.width - 20, Math.max(20, orb.x));
      orb.y = Math.min(FIELD.height - 20, Math.max(70, orb.y));
      if (harmless) continue;
      const reach = MOTH.radius + POLLEN.radius;
      if (dist2(orb.x, orb.y, moth.x, moth.y) < reach * reach) {
        orb.active = false;
        const points = POLLEN.points * state.combo;
        state.score += points;
        state.quota += 1;
        state.combo = Math.min(POLLEN.maxCombo, state.combo + 1);
        state.comboTimer = POLLEN.comboWindow;
        burst(orb.x, orb.y, '#ffd94d', 10, 150);
        popup(orb.x, orb.y - 16, `+${points}`, '#ffd94d');
        events |= EVENT_COLLECT;
        if (state.quota >= quotaNeeded()) {
          clearWave();
          events |= EVENT_WAVE;
        }
      }
    }
    if (!harmless) {
      state.pollenTimer -= dt;
      if (activePollen < pollenTarget() && state.pollenTimer <= 0) {
        spawnPollen();
        state.pollenTimer = 0.4;
      }
    }

    // --- the moonpetal ---
    if (!harmless) {
      if (moonpetal.active) {
        moonpetal.phase += dt;
        moonpetal.life -= dt;
        if (moonpetal.life <= 0) {
          moonpetal.active = false;
          state.moonTimer = MOONPETAL.spawnEvery;
        } else {
          const reach = MOTH.radius + MOONPETAL.radius;
          if (dist2(moonpetal.x, moonpetal.y, moth.x, moth.y) < reach * reach) {
            moonpetal.active = false;
            state.moonTimer = MOONPETAL.spawnEvery;
            const points = MOONPETAL.points * state.combo;
            state.score += points;
            burst(moonpetal.x, moonpetal.y, '#ff9ecf', 22, 220);
            popup(moonpetal.x, moonpetal.y - 20, `MOONPETAL +${points}`, '#ff9ecf');
            events |= EVENT_MOONPETAL;
          }
        }
      } else {
        state.moonTimer -= dt;
        if (state.moonTimer <= 0) spawnMoonpetal();
      }
    }

    // --- the wisps ---
    let activeWisps = 0;
    for (let index = 0; index < wisps.length; index += 1) {
      const wisp = wisps[index];
      if (!wisp.active) continue;
      activeWisps += 1;
      wisp.wobble += dt;
      const wanted = harmless
        ? Math.sin(wisp.wobble * 0.7) * 0.6
        : Math.atan2(moth.y - wisp.y, moth.x - wisp.x);
      let turn = wanted - wisp.angle;
      while (turn > Math.PI) turn -= TAU;
      while (turn < -Math.PI) turn += TAU;
      const maxTurn = WISP.turn * dt;
      wisp.angle += Math.max(-maxTurn, Math.min(maxTurn, turn));
      const pace = harmless
        ? WISP.baseSpeed * 0.4
        : Math.min(WISP.maxSpeed, WISP.baseSpeed + WISP.speedPerWave * (state.wave - 1));
      const wobbleX = Math.cos(wisp.wobble * 1.7) * 24;
      const wobbleY = Math.sin(wisp.wobble * 1.3) * 24;
      wisp.vx = Math.cos(wisp.angle) * pace + wobbleX;
      wisp.vy = Math.sin(wisp.angle) * pace + wobbleY;
      wisp.x += wisp.vx * dt;
      wisp.y += wisp.vy * dt;
      wisp.x = Math.min(FIELD.width + 40, Math.max(-40, wisp.x));
      wisp.y = Math.min(FIELD.height + 40, Math.max(20, wisp.y));
      if (harmless) continue;
      const reach = MOTH.radius + WISP.radius - 4;
      if (dist2(wisp.x, wisp.y, moth.x, moth.y) >= reach * reach) continue;
      if (moth.dashTime > 0 || moth.invulnerable > 0) {
        banishWisp(wisp, moth.dashTime > 0);
        events |= EVENT_BANISH;
      } else {
        wisp.active = false;
        burst(wisp.x, wisp.y, '#ff5d73', 16, 200);
        state.lives -= 1;
        state.combo = 1;
        state.comboTimer = 0;
        moth.invulnerable = MOTH.hitInvulnerable;
        const away = Math.atan2(moth.y - wisp.y, moth.x - wisp.x);
        moth.vx = Math.cos(away) * 520;
        moth.vy = Math.sin(away) * 520;
        events |= EVENT_HIT;
        if (state.lives === 0) {
          events |= EVENT_OVER;
          break;
        }
      }
    }
    if (!harmless) {
      if (activeWisps < wispTarget()) {
        // Wisps arrive one at a time so the player can always read the next threat.
        if (random() < dt * 1.6) spawnWisp();
      }
    }

    // --- particles and popups fade ---
    for (let index = 0; index < particles.length; index += 1) {
      const piece = particles[index];
      if (!piece.active) continue;
      piece.life -= dt;
      if (piece.life <= 0) {
        piece.active = false;
        continue;
      }
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.vx *= 0.96;
      piece.vy *= 0.96;
    }
    for (let index = 0; index < popups.length; index += 1) {
      const note = popups[index];
      if (!note.active) continue;
      note.life -= dt;
      if (note.life <= 0) note.active = false;
      else note.y -= 34 * dt;
    }
    return events;
  }

  reset();
  return { state, reset, step, quotaNeeded };
}
