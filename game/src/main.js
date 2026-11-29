// Tumbleyard boot and game loop: fixed-step simulation, tool handling,
// challenge tracking and the title / play / pause screens.
// ?seed=N fixes the demo scenes. ?shot=start|play|collapse stages a screenshot.
import { BEST_KEY, FIELD, STEP, GRAVITY, MAX_BODIES } from './config.js';
import { createEngine } from './physics.js';
import { spawnBlock, spawnBeam, spawnWheel, spawnBall, spawnRamp, spawnRope, spawnAnchor, buildWorld, buildDemoTower, buildDemoCar } from './parts.js';
import { stageChallenge, checkChallenge } from './challenges.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED } from './render.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_GRAVITY, ACTION_CLEAR, ACTION_ROTATE, ACTION_SOUND, ACTION_DEMO_TOWER, ACTION_DEMO_CAR } from './input.js';
import { createSound } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const engine = createEngine(GRAVITY);
buildWorld(engine);
const renderer = createRenderer(canvas);
const sound = createSound();

const state = {
  engine, tool: 'block', angle: 0, gravityOn: true, soundOn: true,
  challenge: null, progress: 0, winText: null, ballsUsed: 0,
  drag: null, ghost: null, toolbarRect: null, score: 0, ropeFirst: null,
};

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(v) {
  try { window.localStorage.setItem(BEST_KEY, String(v)); } catch { /* private mode */ }
}

function runShot(name) {
  const scene = stageShot(name, engine, state);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, state);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastThud = 0;

  function announce(msg) { status.textContent = msg; }

  function startGame() {
    engine.clearDynamic();
    buildWorld(engine);
    buildDemoTower(engine);
    state.challenge = null; state.winText = null; state.score = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Pick a part and click to place it.');
  }

  function placePart(p) {
    if (engine.bodies.length >= MAX_BODIES) { announce('Too many parts — erase some first.'); return; }
    const a = state.angle;
    if (state.tool === 'block') spawnBlock(engine, p.x, p.y, a);
    else if (state.tool === 'beam') spawnBeam(engine, p.x, p.y, a);
    else if (state.tool === 'wheel') spawnWheel(engine, p.x, p.y);
    else if (state.tool === 'ball') spawnBall(engine, p.x, p.y);
    else if (state.tool === 'ramp') spawnRamp(engine, p.x, p.y, a);
    else if (state.tool === 'rope') {
      const hit = engine.pick(p.x, p.y, 40);
      if (!hit) { spawnAnchor(engine, p.x, p.y); state.ropeFirst = engine.particles[engine.particles.length - 1]; return; }
      if (!state.ropeFirst) { state.ropeFirst = hit; return; }
      spawnRope(engine, state.ropeFirst, hit);
      state.ropeFirst = null;
    }
    state.score += 5;
    sound.click();
  }

  function handlePointer() {
    // A click anywhere on the title screen starts the game (the title says so).
    if (screen === SCREEN_TITLE) {
      if (input.placeAt || input.grabAt || input.eraseAt || input.ropeAt || input.toolPicked) {
        input.placeAt = null; input.grabAt = null; input.eraseAt = null; input.ropeAt = null;
        input.toolPicked = null;
        startGame();
      }
      return;
    }
    if (input.toolPicked) {
      state.tool = input.toolPicked;
      state.ropeFirst = null;
      input.toolPicked = null;
      sound.click();
      return;
    }
    if (input.challenge) {
      state.challenge = input.challenge;
      state.winText = null; state.progress = 0; state.ballsUsed = 0;
      stageChallenge(engine, state.challenge);
      input.challenge = null;
      announce(`Challenge: ${state.challenge}`);
      return;
    }
    if (input.grabAt) {
      const p = engine.pick(input.grabAt.x, input.grabAt.y, 60);
      if (p) state.drag = { x: input.grabAt.x, y: input.grabAt.y, particle: p };
      input.grabAt = null;
    }
    if (input.eraseAt) {
      const p = engine.pick(input.eraseAt.x, input.eraseAt.y, 50);
      if (p) {
        const body = engine.bodies.find((b) => b.id === p.body);
        if (body && body.kind === 'ramp' && body.segment) {
          engine.segments = engine.segments.filter((s) => s !== body.segment);
        }
        engine.removeBody(p.body);
        sound.click();
      }
      input.eraseAt = null;
    }
    if (input.ropeAt) { placePart(input.ropeAt); input.ropeAt = null; }
    if (input.placeAt) { placePart(input.placeAt); input.placeAt = null; }
    if (input.grabEnd) {
      state.drag = null;
      input.grabEnd = false;
    }
    if (state.drag) {
      state.drag.x = input.mouse.x;
      state.drag.y = input.mouse.y;
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else if (state.winText) {
        const order = ['star', 'flag', 'knock', 'bridge'];
        const next = order[(order.indexOf(state.challenge) + 1) % order.length];
        state.challenge = next; state.winText = null; state.progress = 0;
        stageChallenge(engine, next);
      }
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    if (actions & ACTION_GRAVITY) {
      state.gravityOn = !state.gravityOn;
      engine.gravity = state.gravityOn ? GRAVITY : 0;
      announce(state.gravityOn ? 'Gravity on.' : 'Gravity off — everything floats.');
    }
    if (actions & ACTION_CLEAR) { engine.clearDynamic(); state.winText = null; announce('Cleared.'); }
    if (actions & ACTION_ROTATE) { state.angle += Math.PI / 4; }
    if (actions & ACTION_SOUND) { state.soundOn = sound.toggle(); }
    if (actions & ACTION_DEMO_TOWER) { buildDemoTower(engine); }
    if (actions & ACTION_DEMO_CAR) { buildDemoCar(engine, 300, FIELD.groundY); }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    engine.step(STEP, state.drag);
    const now = performance.now();
    for (const im of engine.impacts) {
      if (im.strength > 0.4 && now - lastThud > 90) { sound.thud(im.strength); lastThud = now; }
    }
    if (state.challenge && !state.winText) {
      const win = checkChallenge(engine, state.challenge, state);
      if (win) {
        state.winText = win;
        state.score += 100;
        if (state.score > best) { best = state.score; saveBest(best); }
        sound.fanfare();
        announce(win);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handlePointer();
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) { step(); accumulator -= STEP; }
    } else {
      accumulator = 0;
      if (screen === SCREEN_TITLE) engine.step(STEP, null); // gentle idle motion behind the title
    }
    renderer.draw(state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
  });

  announce('Tumbleyard. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
