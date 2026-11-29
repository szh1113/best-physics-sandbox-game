// Input: mouse + keyboard, converted into logical playfield coordinates.
// Clicking a toolbar button picks a tool; clicking the field places, grabs
// or erases; dragging moves parts; keys switch tools and run commands.
import { FIELD, PART_DEFS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GRAVITY = 4;
export const ACTION_CLEAR = 8;
export const ACTION_ROTATE = 16;
export const ACTION_NEXT_CHALLENGE = 32;
export const ACTION_SOUND = 64;
export const ACTION_DEMO_TOWER = 128;
export const ACTION_DEMO_CAR = 256;

export function createInput(canvas, state) {
  const input = {
    mouse: { x: 0, y: 0, down: false },
    actions: 0,
    toolPicked: null,
    placeAt: null, // {x, y} where the player clicked to place a part
    ropeAnchor: null,
  };

  function toLogical(e) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (e.clientX - rect.left - ox) / scale,
      y: (e.clientY - rect.top - oy) / scale,
    };
  }

  function toolbarHit(x, y) {
    const bar = state.toolbarRect;
    if (!bar || y < bar.y0 - 8 || y > bar.y0 + bar.h + 8) return null;
    const keys = ['block', 'beam', 'wheel', 'ball', 'ramp', 'rope', 'grab', 'erase'];
    for (let i = 0; i < keys.length; i++) {
      const bx = bar.x0 + i * (bar.w + bar.gap);
      if (x >= bx && x <= bx + bar.w) return keys[i];
    }
    return null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    const p = toLogical(e);
    input.mouse = { x: p.x, y: p.y, down: true };
    const tool = toolbarHit(p.x, p.y);
    if (tool) { input.toolPicked = tool; return; }
    if (state.tool === 'grab') { input.grabAt = p; return; }
    if (state.tool === 'erase') { input.eraseAt = p; return; }
    if (state.tool === 'rope') { input.ropeAt = p; return; }
    input.placeAt = p;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = toLogical(e);
    input.mouse = { x: p.x, y: p.y, down: input.mouse.down };
    state.ghost = p;
  });
  canvas.addEventListener('pointerup', (e) => {
    input.mouse.down = false;
    input.grabEnd = true;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    for (const [name, def] of Object.entries(PART_DEFS)) {
      if (def.key === k) { input.toolPicked = name; return; }
    }
    if (k === ' ' || k === 'enter') { input.actions |= ACTION_CONFIRM; e.preventDefault(); }
    else if (k === 'p') input.actions |= ACTION_PAUSE;
    else if (k === 'g') input.actions |= ACTION_GRAVITY;
    else if (k === 'c') input.actions |= ACTION_CLEAR;
    else if (k === 'r') input.actions |= ACTION_ROTATE;
    else if (k === 'm') input.actions |= ACTION_SOUND;
    else if (k === 't') input.actions |= ACTION_DEMO_TOWER;
    else if (k === 'v') input.actions |= ACTION_DEMO_CAR;
    else if (k === 'f1') { input.challenge = 'star'; e.preventDefault(); }
    else if (k === 'f2') { input.challenge = 'flag'; e.preventDefault(); }
    else if (k === 'f3') { input.challenge = 'knock'; e.preventDefault(); }
    else if (k === 'f4') { input.challenge = 'bridge'; e.preventDefault(); }
  });

  input.takeActions = () => { const a = input.actions; input.actions = 0; return a; };
  return input;
}
