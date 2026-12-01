// Boot and the one loop: input is read every frame, the arena advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the garden's pattern. ?shot=start|play|wave|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.

import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createArena, EVENT_BANISH, EVENT_HIT, EVENT_MOONPETAL, EVENT_OVER, EVENT_WAVE } from './arena.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const arena = createArena(createRandom(seed));
const renderer = createRenderer(canvas);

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

/** Where the moth steers: the held keys win; otherwise the pointer steers toward the cursor. */
function readSteer(input) {
  const keys = input.keys();
  if (keys.x !== 0 || keys.y !== 0) {
    const length = Math.hypot(keys.x, keys.y);
    return { x: keys.x / length, y: keys.y / length };
  }
  const pointer = input.pointer();
  if (pointer === null) return { x: 0, y: 0 };
  const rect = canvas.getBoundingClientRect();
  const scaleX = FIELD.width / rect.width;
  const scaleY = FIELD.height / rect.height;
  const dx = pointer.x * scaleX - arena.state.moth.x;
  const dy = pointer.y * scaleY - arena.state.moth.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 24) return { x: 0, y: 0 };
  return { x: dx / distance, y: dy / distance };
}

function runShot(name) {
  const scene = stageShot(name, arena);
  let painted = 0;
  function paint() {
    renderer.draw(arena.state, scene.screen, scene.best, arena.state.elapsed);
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
  let clock = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    arena.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. Wave 1. ${arena.state.lives} lives.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (arena.state.score > best) {
      best = arena.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${arena.state.score}. Best ${best}.`);
  }

  // The one-shot presses of this frame are taken once, here, and handed to both the
  // screen handler and the first simulation step, so a dash is never lost or counted twice.
  function handleActions(actions) {
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(actions, firstStep) {
    if (screen === SCREEN_TITLE) {
      arena.step(STEP, { x: 0, y: 0 }, false, true);
      return;
    }
    const dash = firstStep && Boolean(actions & ACTION_DASH);
    const events = arena.step(STEP, readSteer(input), dash, false);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) {
      announce(arena.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${arena.state.lives} lives left.`);
    } else if (events & EVENT_WAVE) announce(`Wave ${arena.state.wave}.`);
    else if (events & EVENT_MOONPETAL) announce('Moonpetal!');
    else if (events & EVENT_BANISH) announce('Wisp banished.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const delta = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    clock += delta;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += delta;
      let firstStep = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions, firstStep);
        firstStep = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(arena.state, screen, best, clock);
  }

  // Leaving the tab pauses a running game rather than letting wisps hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Mothlight. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
