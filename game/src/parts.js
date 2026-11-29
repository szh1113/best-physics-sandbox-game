// Part spawners: every buildable piece is assembled from engine particles
// and constraints. A block is four corner particles braced by six bars;
// a wheel is one fat particle; a rope is a chain of small particles.
import { makeParticle, makeConstraint, makeSegment } from './physics.js';
import { FIELD } from './config.js';

function boxParticles(engine, cx, cy, w, h, angle, radius, mass) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const corners = [
    [-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2],
  ].map(([dx, dy]) => {
    const p = makeParticle(cx + dx * cos - dy * sin, cy + dx * sin + dy * cos, radius, mass, 0);
    engine.addParticle(p);
    return p;
  });
  const link = (a, b, stiff) => engine.addConstraint(makeConstraint(corners[a], corners[b],
    Math.hypot(corners[a].x - corners[b].x, corners[a].y - corners[b].y), stiff, 'bar'));
  link(0, 1, 1); link(1, 2, 1); link(2, 3, 1); link(3, 0, 1);
  link(0, 2, 1); link(1, 3, 1); // diagonals: the brace that keeps a box square
  return corners;
}

export function spawnBlock(engine, x, y, angle) {
  const parts = boxParticles(engine, x, y, 64, 64, angle || 0, 6, 2);
  return engine.addBody('block', parts, '#c98a3d', 'Block');
}

export function spawnBeam(engine, x, y, angle) {
  const parts = boxParticles(engine, x, y, 110, 26, angle || 0, 6, 1.4);
  return engine.addBody('beam', parts, '#8a6a3f', 'Beam');
}

export function spawnWheel(engine, x, y) {
  const p = makeParticle(x, y, 26, 3, 0);
  engine.addParticle(p);
  return engine.addBody('wheel', [p], '#2f3542', 'Wheel');
}

export function spawnBall(engine, x, y) {
  const p = makeParticle(x, y, 20, 5, 0);
  engine.addParticle(p);
  return engine.addBody('ball', [p], '#e5534b', 'Ball');
}

export function spawnRamp(engine, x, y, angle) {
  // A ramp is a static segment plus a visible body so it can be erased.
  const w = 120, cos = Math.cos(angle), sin = Math.sin(angle);
  const x1 = x - (w / 2) * cos, y1 = y - (w / 2) * sin;
  const x2 = x + (w / 2) * cos, y2 = y + (w / 2) * sin;
  const seg = makeSegment(x1, y1, x2, y2);
  engine.addSegment(seg);
  const a = makeParticle(x1, y1, 4, 0, 0);
  const b = makeParticle(x2, y2, 4, 0, 0);
  engine.addParticle(a); engine.addParticle(b);
  const id = engine.addBody('ramp', [a, b], '#4f7fa8', 'Ramp');
  const body = engine.bodies.find((bb) => bb.id === id);
  body.segment = seg;
  return id;
}

export function spawnRope(engine, a, b) {
  // A rope between two particles: a chain of links, slack by nature.
  const n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 22));
  let prev = a;
  const mids = [];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const p = makeParticle(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 4, 0.3, 0);
    engine.addParticle(p);
    mids.push(p);
    engine.addConstraint(makeConstraint(prev, p, Math.hypot(p.x - prev.x, p.y - prev.y), 1, 'rope'));
    prev = p;
  }
  engine.addConstraint(makeConstraint(prev, b, Math.hypot(b.x - prev.x, b.y - prev.y), 1, 'rope'));
  return engine.addBody('rope', mids, '#d8c690', 'Rope');
}

export function spawnAnchor(engine, x, y) {
  const p = makeParticle(x, y, 6, 0, 0);
  engine.addParticle(p);
  return engine.addBody('anchor', [p], '#f2c94c', 'Anchor');
}

/** Static world: ground, side walls, and the bridge pit. */
export function buildWorld(engine) {
  engine.segments.length = 0;
  engine.addSegment(makeSegment(0, FIELD.groundY, 560, FIELD.groundY));
  engine.addSegment(makeSegment(720, FIELD.groundY, 1280, FIELD.groundY));
  // Pit walls, so things fall in and stay in.
  engine.addSegment(makeSegment(560, FIELD.groundY, 560, FIELD.groundY + 72));
  engine.addSegment(makeSegment(720, FIELD.groundY, 720, FIELD.groundY + 72));
  engine.addSegment(makeSegment(560, FIELD.groundY + 72, 720, FIELD.groundY + 72));
}

/** A neat starter tower — a brick pyramid, stable until the player knocks it
 * over. Each row's blocks straddle the row below so both bottom corners are
 * supported on the flat of an edge, never on an endpoint: 3 wide, then 2,
 * then 2. (A fourth row on top would sit on endpoints and tip itself.) */
export function buildDemoTower(engine, cx = 880) {
  const ids = [];
  const rows = [
    { centers: [-68, 0, 68] },
    { centers: [-34, 34] },
    { centers: [-34, 34] },
  ];
  rows.forEach((row, r) => {
    const y = FIELD.groundY - 32 - r * 66;
    for (const off of row.centers) ids.push(spawnBlock(engine, cx + off, y, 0));
  });
  return ids;
}

/** A little car: two wheels tied to a block chassis with axle bars. */
export function buildDemoCar(engine, x, y) {
  const chassis = spawnBlock(engine, x, y - 46, 0);
  const body = engine.bodies.find((b) => b.id === chassis);
  const w1 = spawnWheel(engine, x - 34, y - 26);
  const w2 = spawnWheel(engine, x + 34, y - 26);
  const wheelBodies = [w1, w2].map((id) => engine.bodies.find((b) => b.id === id));
  for (const wb of wheelBodies) {
    const wp = wb.particles[0];
    const cp = body.particles[2 + (wb === wheelBodies[0] ? 0 : 1)]; // lower corners
    engine.addConstraint(makeConstraint(cp, wp, Math.hypot(cp.x - wp.x, cp.y - wp.y), 0.9, 'bar'));
  }
  return [chassis, w1, w2];
}
