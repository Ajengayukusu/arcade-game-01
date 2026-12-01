// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real rules
// forward from a fresh arena for a fixed number of steps, steered by a simple autopilot
// (chase the nearest pollen, keep clear of the wisps, dash through a wisp that gets too
// close), so the frame is what a short game really looks like and the same seed always
// gives the same frame. The end scene's pilot never dashes and only looks a moment ahead,
// so it is caught out once the wisps speed up, as a hurried player is.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './arena.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const WAVE_SECONDS = 55;
const END_LIMIT_SECONDS = 600;

/** The nearest active pollen or moonpetal, or null when the garden holds none. */
function nearestFood(state) {
  let food = null;
  let best = Infinity;
  const moth = state.moth;
  for (let index = 0; index < state.pollen.length; index += 1) {
    const orb = state.pollen[index];
    if (!orb.active) continue;
    const dx = orb.x - moth.x;
    const dy = orb.y - moth.y;
    const d = dx * dx + dy * dy;
    if (d < best) {
      best = d;
      food = orb;
    }
  }
  if (state.moonpetal.active) {
    const dx = state.moonpetal.x - moth.x;
    const dy = state.moonpetal.y - moth.y;
    const d = dx * dx + dy * dy;
    if (d < best * 4) food = state.moonpetal;
  }
  return food;
}

/** The nearest active wisp and its distance, or null when none is close. */
function nearestWisp(state, range) {
  const moth = state.moth;
  let found = null;
  let best = range * range;
  for (let index = 0; index < state.wisps.length; index += 1) {
    const wisp = state.wisps[index];
    if (!wisp.active) continue;
    const dx = wisp.x - moth.x;
    const dy = wisp.y - moth.y;
    const d = dx * dx + dy * dy;
    if (d < best) {
      best = d;
      found = wisp;
    }
  }
  return found === null ? null : { wisp: found, distance: Math.sqrt(best) };
}

/**
 * Steer toward the nearest food, but veer away from a wisp that is closing in. Returns
 * {x, y, dash}: a unit steering vector and whether to dash this step.
 */
function autopilot(state, canDash) {
  const moth = state.moth;
  const food = nearestFood(state);
  let tx = food === null ? FIELD.width / 2 : food.x;
  let ty = food === null ? FIELD.height / 2 : food.y;
  let steerX = tx - moth.x;
  let steerY = ty - moth.y;
  const threat = nearestWisp(state, 260);
  let dash = false;
  if (threat !== null) {
    const awayX = moth.x - threat.wisp.x;
    const awayY = moth.y - threat.wisp.y;
    const away = Math.hypot(awayX, awayY) || 1;
    // A wisp this close is a dash target when the pilot is allowed to dash.
    if (canDash && threat.distance < 70 && moth.dashCooldown === 0) dash = true;
    const push = Math.max(0, 1 - threat.distance / 260) * 1.6;
    steerX += (awayX / away) * 260 * push;
    steerY += (awayY / away) * 260 * push;
  }
  const length = Math.hypot(steerX, steerY) || 1;
  return { x: steerX / length, y: steerY / length, dash };
}

/** The end scene's pilot: always chase the nearest food, never dash, never look away. */
function naivePilot(state) {
  const food = nearestFood(state);
  const moth = state.moth;
  const tx = food === null ? FIELD.width / 2 : food.x;
  const ty = food === null ? FIELD.height / 2 : food.y;
  const length = Math.hypot(tx - moth.x, ty - moth.y) || 1;
  return { x: (tx - moth.x) / length, y: (ty - moth.y) / length, dash: false };
}

function runSteps(arena, seconds, pilot) {
  for (let index = 0; index < seconds / STEP; index += 1) {
    const move = pilot(arena.state);
    if (arena.step(STEP, { x: move.x, y: move.y }, move.dash, false) & EVENT_OVER) break;
  }
}

/**
 * Set `arena` to the named scene (start, play, wave or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, arena) {
  arena.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      arena.step(STEP, { x: 0, y: 0 }, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    runSteps(arena, END_LIMIT_SECONDS, naivePilot);
    return { screen: arena.state.lives === 0 ? SCREEN_OVER : SCREEN_PLAY, best: arena.state.score };
  }
  const seconds = name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  runSteps(arena, seconds, (state) => autopilot(state, true));
  return { screen: SCREEN_PLAY, best: arena.state.score };
}
