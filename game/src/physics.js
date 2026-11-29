// Tumbleyard — the Verlet physics engine. No libraries: every part is a
// cloud of particles (current + previous position) held together by distance
// constraints. The same few rules make a block hold its shape, a rope sag
// and swing, and a wheel roll.

// A particle: { x, y, ox, oy, r, inv, fixed, part, kind }
//   x,y = position now; ox,oy = position last step (so velocity is implied)
//   r = collision radius; inv = inverse mass (0 = immovable)
//   part = id of the part it belongs to, kind = what it is part of
// A link: { a, b, rest, kind } where kind is 'bar' | 'rope' | 'axle' | 'spoke'
//   bars and spokes always hold their length; ropes only pull when taut.
// A static segment: { x1, y1, x2, y2, bounce } — ramps and trampolines.
// A world: { pts, links, segs, parts, nextPart, events, gravityOn, time }

function tyNewWorld() {
  return {
    pts: [],
    links: [],
    segs: [],
    parts: [],
    nextPart: 1,
    events: [], // impact events for this step: { x, y, strength }
    gravityOn: true,
    time: 0,
  };
}

function tyAddParticle(world, x, y, radius, mass, partId, kind) {
  const p = {
    x, y, ox: x, oy: y,
    r: radius,
    inv: mass > 0 ? 1 / mass : 0,
    fixed: false,
    part: partId,
    kind,
  };
  world.pts.push(p);
  return world.pts.length - 1;
}

function tyAddLink(world, a, b, kind) {
  const pa = world.pts[a];
  const pb = world.pts[b];
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const link = { a, b, rest: Math.hypot(dx, dy) || 1, kind: kind || 'bar', strain: 0 };
  world.links.push(link);
  return world.links.length - 1;
}

function tyAddSegment(world, x1, y1, x2, y2, bounce) {
  world.segs.push({ x1, y1, x2, y2, bounce: bounce || 0 });
  return world.segs.length - 1;
}

// A deterministic shuffle of 0..n-1 (Fisher-Yates with a tiny LCG seeded
// by `seed`), so a fresh random link order can be drawn every step without
// touching Math.random — the simulation stays reproducible.
function tyShuffledOrder(n, seed) {
  const order = new Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  let s = (seed * 2654435761 + 40503) >>> 0;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    const t = order[i];
    order[i] = order[j];
    order[j] = t;
  }
  return order;
}

// One fixed-timestep physics step: integrate, solve constraints, collide.
function tyStep(world) {
  world.time += 1;
  world.events.length = 0;
  const g = world.gravityOn ? TY_GRAV : 0;

  // --- integrate: Verlet, velocity implied by (pos - prevPos) ---
  for (const p of world.pts) {
    if (p.inv === 0 || p.fixed || p.asleep) continue;
    let vx = (p.x - p.ox) * TY_AIR;
    let vy = (p.y - p.oy) * TY_AIR + g;
    // Terminal velocity: cap the per-step displacement, so a long fall
    // cannot drive a particle deep into the floor in a single step and
    // squash the part it belongs to hard enough to tip it over.
    const cap = 8;
    if (vx > cap) vx = cap;
    else if (vx < -cap) vx = -cap;
    if (vy > cap) vy = cap;
    else if (vy < -cap) vy = -cap;
    p.ox = p.x;
    p.oy = p.y;
    p.x += vx;
    p.y += vy;
  }

  // --- solve constraints, several passes for stiffness ---
  // The sweep direction reverses every step: solving the links in a
  // fixed order builds a systematic sideways bias into the solver, and
  // a block on the floor amplifies that bias until it tips over and
  // rolls away. Reversing the sweep each step makes the bias alternate
  // and cancel, while keeping each step's passes in one consistent
  // order so a settling stack can go quiet and fall asleep.
  const links = world.time % 2 === 0 ? world.links : [...world.links].reverse();
  for (let pass = 0; pass < TY_ITER; pass++) {
    for (const l of links) {
      const a = world.pts[l.a];
      const b = world.pts[l.b];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0) continue;
      // A rope only pulls when stretched past its rest length; slack ropes
      // do nothing, which is what makes them sag and swing.
      if (l.kind === 'rope' && dist <= l.rest) {
        l.strain = 0;
        continue;
      }
      const diff = (dist - l.rest) / dist;
      l.strain = Math.abs(dist - l.rest) / l.rest;
      // An asleep particle is immovable for the solver's purposes.
      const wa = a.asleep ? 0 : a.inv;
      const wb = b.asleep ? 0 : b.inv;
      const sum = wa + wb;
      if (sum === 0) continue;
      const ka = wa / sum;
      const kb = wb / sum;
      a.x += dx * diff * ka;
      a.y += dy * diff * ka;
      b.x -= dx * diff * kb;
      b.y -= dy * diff * kb;
    }
  }

  // --- collisions ---
  tyCollideWorld(world);

  // --- sleep: freeze parts that have come to rest ---
  tyUpdateSleep(world);
}

function tyCollideWorld(world) {
  const pts = world.pts;

  // Walls, floor (with the pit gap) and pit floor.
  for (const p of pts) {
    if (p.inv === 0 || p.fixed || p.asleep) continue;
    if (p.x < p.r + 4) { p.x = p.r + 4; }
    if (p.x > TY_W - p.r - 4) { p.x = TY_W - p.r - 4; }
    if (p.y < p.r + 4) { p.y = p.r + 4; }
    const overPit = p.x > TY_PIT.x0 && p.x < TY_PIT.x1;
    const floorY = overPit ? TY_PIT.floor : TY_GROUND;
    if (p.y > floorY - p.r) {
      const impact = p.y - p.oy;
      if (impact > 3.5) {
        world.events.push({ x: p.x, y: floorY, strength: Math.min(1, impact / 9) });
      }
      p.y = floorY - p.r;
      // A little bounce off the floor when the impact is hard; a gentle
      // landing settles dead. And static friction: a particle creeping
      // sideways slower than 1 px/step stops dead instead of sliding —
      // without it the solver's microscopic sideways bias walks a resting
      // block across the floor until it tips over and rolls away.
      const vx = p.x - p.ox;
      if (Math.abs(vx) < 1) {
        p.ox = p.x;
      } else {
        p.ox = p.x - vx * 0.08;
      }
      p.oy = p.y + (p.y - p.oy) * -0.18;
    }
  }

  // Static segments (ramps, trampolines): push the particle out along the
  // segment normal, with a bounce when the segment is bouncy.
  for (const p of pts) {
    if (p.inv === 0 || p.fixed || p.asleep) continue;
    for (const s of world.segs) {
      const cx = tyClosestOnSegment(p, s);
      const dx = p.x - cx.x;
      const dy = p.y - cx.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= p.r || dist === 0) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const push = p.r - dist;
      // Measure the velocity BEFORE the push-out moves the particle:
      // the push itself would otherwise pollute the velocity and steal
      // most of the bounce.
      const vx = p.x - p.ox;
      const vy = p.y - p.oy;
      p.x += nx * push;
      p.y += ny * push;
      const vn = vx * nx + vy * ny;
      if (vn < 0) {
        const bounce = s.bounce || 0;
        const along = -vn * (1 + bounce);
        p.ox = p.x - (vx + nx * along);
        p.oy = p.y - (vy + ny * along);
        if (-vn > 3.5) {
          world.events.push({ x: p.x, y: p.y, strength: Math.min(1, -vn / 9) });
        }
      }
    }
  }

  // Particle against particle: soft spheres, split the overlap by mass.
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    for (let j = i + 1; j < pts.length; j++) {
      const b = pts[j];
      if (a.asleep && b.asleep) continue;
      const minD = a.r + b.r;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minD * minD || d2 === 0) continue;
      // A hard hit on a sleeping part wakes its whole part; a gentle
      // settling bounce does not (the threshold is high on purpose — a
      // stack settling onto itself must not keep waking itself up: a
      // block landing on a sleeping tower arrives at under 3 px/step).
      const relSpeed = Math.hypot(
        (b.x - b.ox) - (a.x - a.ox),
        (b.y - b.oy) - (a.y - a.oy),
      );
      if (relSpeed > 6) {
        if (a.asleep) tyWakePart(world, a.part);
        if (b.asleep) tyWakePart(world, b.part);
      }
      // A slow, sustained shove also wakes a sleeping part: something
      // leaning on it for a while (a car nosing into a tower, a block
      // placed on top) should eventually move it.
      if (a.asleep !== b.asleep) {
        const asleepPart = world.parts.find((pt) => pt.id === (a.asleep ? a.part : b.part));
        // Count once per step, not once per contacting pair (a block
        // touches its neighbour at three points — counting per pair
        // would wake the base after a few steps of ordinary settling).
        if (asleepPart && !asleepPart.pushedThisStep) {
          asleepPart.pushedThisStep = true;
          asleepPart.pushTimer = (asleepPart.pushTimer || 0) + 1;
          if (asleepPart.pushTimer > 20) tyWakePart(world, asleepPart.id);
        }
      }
      const dist = Math.sqrt(d2);
      const overlap = (minD - dist) / dist;
      const wa = a.asleep ? 0 : a.inv;
      const wb = b.asleep ? 0 : b.inv;
      const sum = wa + wb;
      if (sum === 0) continue;
      const ka = wa / sum;
      const kb = wb / sum;
      a.x -= dx * overlap * ka;
      a.y -= dy * overlap * ka;
      b.x += dx * overlap * kb;
      b.y += dy * overlap * kb;
      // Tangential grip: pull the two particles toward alignment along
      // the contact's tangent, so a particle resting on another stays
      // put instead of walking off it. A bare normal push leaves a
      // stack in neutral equilibrium — any microscopic offset grows —
      // while this grip is negative feedback: the further a resting
      // particle drifts sideways, the harder the contact pulls it back.
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const ed = Math.hypot(ex, ey) || 1;
      const enX = ex / ed;
      const enY = ey / ed;
      const along = ex * enX + ey * enY;
      const tx = ex - enX * along;
      const ty = ey - enY * along;
      const grip = 0.6;
      a.x += tx * grip * ka;
      a.y += ty * grip * ka;
      b.x -= tx * grip * kb;
      b.y -= ty * grip * kb;
      // Contact friction: kill most of the two particles' RELATIVE
      // tangential velocity, so stacked parts grip instead of sliding.
      // Without this a stack is an unstable equilibrium — any microscopic
      // tilt grows until the top block walks off its base.
      const rvx = (b.x - b.ox) - (a.x - a.ox);
      const rvy = (b.y - b.oy) - (a.y - a.oy);
      const nx = dx / dist;
      const ny = dy / dist;
      const vn = rvx * nx + rvy * ny;
      const tvx = rvx - vn * nx;
      const tvy = rvy - vn * ny;
      const mu = 0.6;
      const ix = (mu * tvx) / sum;
      const iy = (mu * tvy) / sum;
      a.ox -= ix * wa;
      a.oy -= iy * wa;
      b.ox += ix * wb;
      b.oy += iy * wb;
      const rel = Math.abs((b.x - b.ox) - (a.x - a.ox)) + Math.abs((b.y - b.oy) - (a.y - a.oy));
      if (rel > 5) {
        world.events.push({
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          strength: Math.min(1, rel / 12),
        });
      }
    }
  }
}

function tyClosestOnSegment(p, s) {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: s.x1 + dx * t, y: s.y1 + dy * t };
}

// Wake a part: its particles move freely again.
function tyWakePart(world, partId) {
  const part = world.parts.find((p) => p.id === partId);
  if (!part || !part.asleep) return;
  part.asleep = false;
  part.sleepTimer = 0;
  for (const i of part.pts) {
    const p = world.pts[i];
    if (p) {
      p.asleep = false;
      p.ox = p.x;
      p.oy = p.y;
    }
  }
}

// Sleeping: a part whose particles are all nearly still for a while
// freezes — its particles are treated as immovable until woken. A stack
// of blocks is an unstable equilibrium in this engine (any microscopic
// tilt grows until the top block walks off), so without sleep no tower
// ever stands. An asleep part wakes the moment something fast hits it,
// the player grabs it, or whatever held it up goes away.
const TY_SLEEP_SPEED = 0.5;
const TY_SLEEP_STEPS = 8;

function tyUpdateSleep(world) {
  for (const part of world.parts) {
    if (part.asleep) {
      if (!part.pushedThisStep) part.pushTimer = 0;
      part.pushedThisStep = false;
      if (!tyPartSupported(world, part)) tyWakePart(world, part.id);
      continue;
    }
    let maxSpeed = 0;
    for (const i of part.pts) {
      const p = world.pts[i];
      if (!p) continue;
      maxSpeed = Math.max(maxSpeed, Math.hypot(p.x - p.ox, p.y - p.oy));
    }
    if (maxSpeed < TY_SLEEP_SPEED) {
      part.sleepTimer = (part.sleepTimer || 0) + 1;
      if (part.sleepTimer >= TY_SLEEP_STEPS) {
        part.asleep = true;
        for (const i of part.pts) {
          const p = world.pts[i];
          if (p) {
            p.asleep = true;
            p.ox = p.x;
            p.oy = p.y;
          }
        }
      }
    } else {
      part.sleepTimer = 0;
    }
  }
}

// Does any particle of this part rest on something? A particle is
// supported when the floor, a static segment or another part's particle
// sits just below it.
function tyPartSupported(world, part) {
  for (const i of part.pts) {
    const p = world.pts[i];
    if (!p) continue;
    const overPit = p.x > TY_PIT.x0 && p.x < TY_PIT.x1;
    const floorY = overPit ? TY_PIT.floor : TY_GROUND;
    if (p.y + p.r >= floorY - 2) return true;
    for (const s of world.segs) {
      const c = tyClosestOnSegment(p, s);
      if (c.y >= p.y && c.y - p.y < 18 && Math.abs(c.x - p.x) < 18) return true;
    }
    for (let j = 0; j < world.pts.length; j++) {
      const q = world.pts[j];
      if (q.part === part.id) continue;
      if (q.y >= p.y && q.y - p.y < 18 && Math.abs(q.x - p.x) < 18) return true;
    }
  }
  return false;
}

// The mouse spring: gently pull a particle toward the cursor, as if held
// by a rubber band. Called from the main loop while the player grabs.
// Grabbing a sleeping part wakes it first.
function tyMouseSpring(world, index, mx, my, strength) {
  const p = world.pts[index];
  if (!p || p.inv === 0) return;
  if (p.asleep) tyWakePart(world, p.part);
  const k = strength == null ? 0.35 : strength;
  p.x += (mx - p.x) * k;
  p.y += (my - p.y) * k;
}

// Nearest particle to a point, within `maxDist` pixels, or -1.
function tyNearestParticle(world, x, y, maxDist) {
  let best = -1;
  let bestD = maxDist == null ? 40 : maxDist;
  for (let i = 0; i < world.pts.length; i++) {
    const p = world.pts[i];
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

// Remove a whole part (all its particles and every link touching them).
function tyRemovePart(world, partId) {
  const keepPts = [];
  const remap = new Map();
  for (let i = 0; i < world.pts.length; i++) {
    if (world.pts[i].part === partId) continue;
    remap.set(i, keepPts.length);
    keepPts.push(world.pts[i]);
  }
  world.pts = keepPts;
  world.links = world.links
    .filter((l) => remap.has(l.a) && remap.has(l.b))
    .map((l) => ({ ...l, a: remap.get(l.a), b: remap.get(l.b) }));
  world.parts = world.parts.filter((pt) => pt.id !== partId);
}

// Remove every dynamic part, leaving the static segments in place.
function tyClearParts(world) {
  world.pts = [];
  world.links = [];
  world.parts = [];
  world.events.length = 0;
}
