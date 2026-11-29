// Shot staging: ?shot=start|play|collapse (with &seed=N) builds a fixed scene,
// steps the physics a fixed number of times, paints it twice and sets
// window.__shotReady — the same deterministic trick the kit's starter uses,
// so screenshots are real renders of this game's own code.
import { FIELD } from './config.js';
import { buildWorld, buildDemoTower, buildDemoCar, spawnBlock, spawnBeam, spawnWheel, spawnBall, spawnRamp, spawnRope } from './parts.js';
import { stageChallenge } from './challenges.js';
import { STEP } from './config.js';

function settle(engine, steps) {
  for (let i = 0; i < steps; i++) engine.step(STEP, null);
}

export function stageShot(name, engine, state) {
  engine.clearDynamic();
  buildWorld(engine);
  if (name === 'start') {
    // Fresh yard: the stable brick pyramid, a beam lying beside it, a car,
    // tools visible, nothing broken yet.
    buildDemoTower(engine, 300);
    spawnBeam(engine, 470, FIELD.groundY - 14, 0.08);
    buildDemoCar(engine, 900, FIELD.groundY);
    spawnRamp(engine, 1080, FIELD.groundY - 30, -0.4);
    spawnBall(engine, 150, 200, 0);
    settle(engine, 30);
    state.challenge = null;
    return { screen: 'title', best: 0 };
  }
  if (name === 'play') {
    // Mid-action: a neat pyramid of blocks on solid ground on the right, the
    // player's car caught mid-flight over the pit on the left.
    spawnRamp(engine, 330, FIELD.groundY - 30, -0.5);
    spawnBlock(engine, 920, FIELD.groundY - 32, 0);
    spawnBlock(engine, 988, FIELD.groundY - 32, 0);
    spawnBlock(engine, 954, FIELD.groundY - 96, 0);
    settle(engine, 60); // let the ground props come to rest first
    const carIds = buildDemoCar(engine, 620, 380); // the car, already airborne over the pit
    const carParticles = engine.bodies.filter((b) => carIds.includes(b.id)).flatMap((b) => b.particles);
    for (const p of carParticles) { p.px -= 10; p.py -= 3; } // fling it right and slightly up
    settle(engine, 12);
    state.challenge = 'flag';
    state.progress = 0.55;
    return { screen: 'play', best: 120 };
  }
  // collapse: a tall tower mid-topple, ball smashing in, debris flying.
  buildDemoTower(engine);
  const ball = spawnBall(engine, 520, 180, 0);
  const bp = engine.bodies.find((b) => b.id === ball).particles[0];
  bp.px = bp.x - 10; // hurl it at the tower (10 px/step is the speed cap)
  spawnWheel(engine, 950, 150, 0);
  spawnBeam(engine, 820, 300, 0.5);
  settle(engine, 85); // the ball reaches the tower around step 75, debris flies after
  state.challenge = 'knock';
  state.progress = 0.45;
  return { screen: 'play', best: 120 };
}
