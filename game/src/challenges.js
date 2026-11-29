// Challenges: goals beyond free play. Each one stages a scene, watches the
// world every frame, and reports a win (and a score) when the player pulls it off.
import { FIELD } from './config.js';
import { buildDemoTower, spawnBlock, spawnWheel, spawnRamp } from './parts.js';

export const STAR = { x: 300, y: 150, r: 26 };
export const FLAG = { x: 1180, y: FIELD.groundY - 90 };

export function stageChallenge(engine, id) {
  engine.clearDynamic();
  if (id === 'star') {
    // A low platform to build from, under the star; the star floats high above it.
    spawnBlock(engine, 300, FIELD.groundY - 32, 0);
    spawnBlock(engine, 232, FIELD.groundY - 32, 0);
    spawnBlock(engine, 368, FIELD.groundY - 32, 0);
  } else if (id === 'flag') {
    spawnRamp(engine, 300, FIELD.groundY - 30, -0.45);
    spawnWheel(engine, 180, FIELD.groundY - 30);
    spawnWheel(engine, 240, FIELD.groundY - 30);
  } else if (id === 'knock') {
    buildDemoTower(engine);
  } else if (id === 'bridge') {
    spawnWheel(engine, 480, FIELD.groundY - 30);
    spawnBlock(engine, 300, FIELD.groundY - 32, 0);
  }
}

export function checkChallenge(engine, id, state) {
  const parts = engine.particles.filter((p) => !p.pinned);
  if (id === 'star') {
    const top = Math.min(...parts.map((p) => p.y));
    const near = parts.some((p) => Math.hypot(p.x - STAR.x, p.y - STAR.y) < 70);
    state.progress = Math.max(0, Math.min(1, (FIELD.groundY - top - 100) / 380));
    if (near) return 'Tower touched the star!';
  } else if (id === 'flag') {
    const wheels = engine.bodies.filter((b) => b.kind === 'wheel');
    const far = Math.max(0, ...wheels.map((b) => b.particles[0].x));
    state.progress = Math.max(0, Math.min(1, (far - 180) / 950));
    if (far > FLAG.x - 40) return 'Your vehicle reached the flag!';
  } else if (id === 'knock') {
    const blocks = engine.bodies.filter((b) => b.kind === 'block');
    const fallen = blocks.filter((b) => b.particles.some((p) => p.y > FIELD.groundY - 20)).length;
    state.progress = blocks.length ? fallen / blocks.length : 0;
    if (blocks.length && fallen / blocks.length > 0.6) return `Tower toppled — ${fallen} of ${blocks.length} blocks down!`;
  } else if (id === 'bridge') {
    const wheels = engine.bodies.filter((b) => b.kind === 'wheel');
    const crossed = wheels.some((b) => b.particles[0].x > 740 && b.particles[0].y < FIELD.groundY - 10);
    state.progress = Math.max(0, ...wheels.map((b) => Math.min(1, (b.particles[0].x - 480) / 300)));
    if (crossed) return 'A wheel rolled across your bridge!';
  }
  return null;
}
