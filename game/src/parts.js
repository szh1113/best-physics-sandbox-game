// Tumbleyard — part spawners. Each spawner builds a part out of particles
// and links, registers it in world.parts (so the renderer and the eraser
// know what it is), and returns the part record.
//
// A part record: { id, kind, pts: [indices], shape, cx, cy, rot }
//   shape is 'rect' | 'wheel' | 'ball' | 'rope' | 'ramp' — how render.js
//   draws it. `rot` is the placement rotation in degrees (R key).

function tyNewPart(world, kind, shape, indices) {
  const part = {
    id: world.nextPart++,
    kind,
    shape,
    pts: indices,
    cx: 0,
    cy: 0,
    rot: 0,
  };
  world.parts.push(part);
  // Building something next to a sleeping part wakes it — but only for
  // parts that need to move it: a fresh wheel bolted onto a sleeping
  // chassis must be able to roll it, a rope tied to a sleeping block
  // must be able to pull it. A block or beam spawned on top of a
  // sleeping block must NOT wake it: the new piece just needs a rigid
  // base to settle on, and waking the base re-opens the slow drift
  // that walks a stack off its footing before it can fall asleep again.
  const wakesNeighbours = kind === 'wheel' || kind === 'ball' || kind === 'rope' || kind === 'trampoline';
  if (!wakesNeighbours) return part;
  for (const other of world.parts) {
    if (other.id === part.id || !other.asleep) continue;
    let near = false;
    for (const i of part.pts) {
      const p = world.pts[i];
      if (!p) continue;
      for (const j of other.pts) {
        const q = world.pts[j];
        if (q && Math.hypot(p.x - q.x, p.y - q.y) < 40) {
          near = true;
          break;
        }
      }
      if (near) break;
    }
    if (near) tyWakePart(world, other.id);
  }
  return part;
}

// Rotate a local offset (lx, ly) by `deg` degrees around the origin.
function tyRot(lx, ly, deg) {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: lx * c - ly * s, y: lx * s + ly * c };
}

function tySpawnBlock(world, x, y, deg) {
  const hw = 34;
  const hh = 25;
  // A 3x3 mesh of particles: corners, edge midpoints and a centre. The
  // mesh is far stiffer than a four-corner frame — the centre particle
  // ties the shape together, the load spreads over three bottom contact
  // points, and the small cells barely couple a vertical squash into a
  // sideways shove, so a stack of blocks stands instead of walking off.
  // Particles are stored row-major: [TL, TM, TR, ML, C, MR, BL, BM, BR].
  const offs = [];
  for (const oy of [-hh, 0, hh]) {
    for (const ox of [-hw, 0, hw]) offs.push(tyRot(ox, oy, deg));
  }
  const id = world.nextPart;
  const idx = offs.map((o) =>
    tyAddParticle(world, x + o.x, y + o.y, 5, 1, id, 'block'),
  );
  const at = (r, c) => idx[r * 3 + c];
  // Horizontal and vertical neighbours.
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 2; c++) tyAddLink(world, at(r, c), at(r, c + 1), 'bar');
  }
  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < 2; r++) tyAddLink(world, at(r, c), at(r + 1, c), 'bar');
  }
  // Both diagonals in each of the four cells, for shear stiffness.
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      tyAddLink(world, at(r, c), at(r + 1, c + 1), 'bar');
      tyAddLink(world, at(r, c + 1), at(r + 1, c), 'bar');
    }
  }
  const part = tyNewPart(world, 'block', 'rect', idx);
  part.cx = x;
  part.cy = y;
  part.rot = deg;
  return part;
}

function tySpawnBeam(world, x, y, deg) {
  const half = 78;
  const thick = 8;
  const offs = [
    tyRot(-half, -thick, deg),
    tyRot(0, -thick, deg),
    tyRot(half, -thick, deg),
    tyRot(half, thick, deg),
    tyRot(0, thick, deg),
    tyRot(-half, thick, deg),
  ];
  const id = world.nextPart;
  const idx = offs.map((o) =>
    tyAddParticle(world, x + o.x, y + o.y, 6, 0.8, id, 'beam'),
  );
  for (let i = 0; i < 6; i++) tyAddLink(world, idx[i], idx[(i + 1) % 6], 'bar');
  tyAddLink(world, idx[0], idx[3], 'bar');
  tyAddLink(world, idx[1], idx[4], 'bar');
  tyAddLink(world, idx[2], idx[5], 'bar');
  const part = tyNewPart(world, 'beam', 'rect', idx);
  part.cx = x;
  part.cy = y;
  part.rot = deg;
  return part;
}

function tySpawnWheel(world, x, y) {
  const R = 27;
  const N = 8;
  const id = world.nextPart;
  const hub = tyAddParticle(world, x, y, 6, 1.2, id, 'wheel-hub');
  const ring = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    ring.push(
      tyAddParticle(world, x + Math.cos(a) * R, y + Math.sin(a) * R, 7, 0.9, id, 'wheel'),
    );
  }
  for (let i = 0; i < N; i++) {
    tyAddLink(world, ring[i], ring[(i + 1) % N], 'bar'); // tyre ring
    tyAddLink(world, ring[i], hub, 'spoke'); // spokes to the hub
  }
  const part = tyNewPart(world, 'wheel', 'wheel', [hub, ...ring]);
  part.cx = x;
  part.cy = y;
  part.hub = hub;
  tyAutoAxle(world, part);
  return part;
}

// If a fresh wheel lands touching the lower corners of a block, bolt it on:
// axle links from the hub to the block's two lowest particles, so block +
// wheels becomes a car that rolls as one.
function tyAutoAxle(world, wheelPart) {
  const hub = world.pts[wheelPart.hub];
  for (const other of world.parts) {
    if (other.kind !== 'block' || other.id === wheelPart.id) continue;
    const lows = [...other.pts]
      .map((i) => world.pts[i])
      .sort((a, b) => b.y - a.y)
      .slice(0, 2);
    const near = lows.filter((p) => Math.hypot(p.x - hub.x, p.y - hub.y) < 95);
    if (near.length === 0) continue;
    for (const p of near) {
      const pi = world.pts.indexOf(p);
      tyAddLink(world, wheelPart.hub, pi, 'axle');
    }
    wheelPart.axled = true;
    return;
  }
}

function tySpawnBall(world, x, y) {
  const id = world.nextPart;
  const idx = tyAddParticle(world, x, y, 22, 6, id, 'ball');
  const part = tyNewPart(world, 'ball', 'ball', [idx]);
  part.cx = x;
  part.cy = y;
  return part;
}

// A steel ramp is a static segment, not particles: it never moves, and
// things slide and roll down it. `deg` tilts it; negative = slopes down
// to the right.
function tySpawnRamp(world, x, y, deg) {
  const half = 75;
  const a = (deg * Math.PI) / 180;
  const x1 = x - Math.cos(a) * half;
  const y1 = y - Math.sin(a) * half;
  const x2 = x + Math.cos(a) * half;
  const y2 = y + Math.sin(a) * half;
  tyAddSegment(world, x1, y1, x2, y2, 0);
  const id = world.nextPart;
  const part = tyNewPart(world, 'ramp', 'ramp', []);
  part.cx = x;
  part.cy = y;
  part.rot = deg;
  part.seg = world.segs.length - 1;
  return part;
}

// A trampoline is a static segment like a ramp, but bouncy: anything that
// lands on it is thrown back up at 85% of its impact speed.
function tySpawnTrampoline(world, x, y, deg) {
  const half = 65;
  const a = (deg * Math.PI) / 180;
  const x1 = x - Math.cos(a) * half;
  const y1 = y - Math.sin(a) * half;
  const x2 = x + Math.cos(a) * half;
  const y2 = y + Math.sin(a) * half;
  tyAddSegment(world, x1, y1, x2, y2, 0.85);
  const part = tyNewPart(world, 'trampoline', 'tramp', []);
  part.cx = x;
  part.cy = y;
  part.rot = deg;
  part.seg = world.segs.length - 1;
  return part;
}

// A rope is a chain of small particles between two anchor points. Each
// anchor is either a particle of an existing part (click a part) or a fixed
// point in space (click empty air). `a` and `b` are { p: index } or
// { x, y } fixed anchors.
function tySpawnRope(world, a, b) {
  const pa = a.p != null ? world.pts[a.p] : null;
  const pb = b.p != null ? world.pts[b.p] : null;
  const ax = pa ? pa.x : a.x;
  const ay = pa ? pa.y : a.y;
  const bx = pb ? pb.x : b.x;
  const by = pb ? pb.y : b.y;
  const dist = Math.hypot(bx - ax, by - ay);
  const segs = Math.max(3, Math.min(10, Math.round(dist / 26)));
  const id = world.nextPart;
  const idx = [];
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    idx.push(
      tyAddParticle(world, ax + (bx - ax) * t, ay + (by - ay) * t + 6, 4, 0.35, id, 'rope'),
    );
  }
  // Chain the middle particles with rope links; the ends tie to the anchors.
  const chain = [];
  if (pa) chain.push(a.p);
  else {
    const fixed = tyAddParticle(world, ax, ay, 3, 0, id, 'anchor');
    world.pts[fixed].fixed = true;
    chain.push(fixed);
  }
  for (const i of idx) chain.push(i);
  if (pb) chain.push(b.p);
  else {
    const fixed = tyAddParticle(world, bx, by, 3, 0, id, 'anchor');
    world.pts[fixed].fixed = true;
    chain.push(fixed);
  }
  for (let i = 0; i < chain.length - 1; i++) {
    tyAddLink(world, chain[i], chain[i + 1], 'rope');
  }
  const part = tyNewPart(world, 'rope', 'rope', idx);
  part.cx = (ax + bx) / 2;
  part.cy = (ay + by) / 2;
  part.chain = chain;
  return part;
}

// Find the part whose nearest particle is within 26 px of (x, y), or null.
function tyPartAt(world, x, y) {
  const i = tyNearestParticle(world, x, y, 26);
  if (i < 0) return null;
  const partId = world.pts[i].part;
  return world.parts.find((p) => p.id === partId) || null;
}

// Demo builders, used by the T and V keys and the screenshot staging.

// A neat tower of blocks, standing on the floor left of centre. Rows sit
// 60 px apart: the blocks are 50 tall and their corner particles rest
// 10 px apart, so a row spawns just touching the row below, with no
// overlap energy to knock the tower over. Each row is spawned only after
// the rows below have settled a little.
function tyDemoTower(world, baseX) {
  const x = baseX == null ? 300 : baseX;
  let y = TY_GROUND - 26;
  for (let row = 0; row < 6; row++) {
    const part = tySpawnBlock(world, x, y, 0);
    tyStepTimes(world, 40);
    // The next row sits 60 px above THIS row's actual centre, not above
    // a fixed grid: the tower compresses a little under its own weight,
    // and a row spawned on the grid would land with a gap, fall onto the
    // tower and knock it over.
    const c = tyPartCentre(world, part);
    y = (c ? c.y : y) - 60;
  }
  return world;
}

// A little car: a block chassis with two wheels bolted on by axles.
// `y` is the chassis centre height; without it the car sits on the floor.
function tyDemoCar(world, x, y) {
  const bx = x == null ? 480 : x;
  const by = y == null ? TY_GROUND - 52 : y;
  tySpawnBlock(world, bx, by, 0);
  tySpawnWheel(world, bx - 24, by + 24);
  tySpawnWheel(world, bx + 24, by + 24);
  return world;
}

// The red tower the F3 challenge asks the player to knock down: four red
// blocks stacked on each other, standing right of centre.
function tyRedTower(world) {
  const x = 1000;
  let y = TY_GROUND - 26;
  const ids = [];
  for (let row = 0; row < 4; row++) {
    const part = tySpawnBlock(world, x, y, 0);
    part.kind = 'redblock';
    ids.push(part.id);
    tyStepTimes(world, 40);
    const c = tyPartCentre(world, part);
    y = (c ? c.y : y) - 60;
  }
  return ids;
}
