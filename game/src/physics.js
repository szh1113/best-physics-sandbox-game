// Tumbleyard physics: a small original Verlet engine, written for this game.
// Bodies are point particles joined by distance constraints, so a box can
// hold its shape, a rope can sag and swing, and a wheel can roll — all with
// the same code. No external library: gravity, collisions and joints live here.

/** One simulated point: position, previous position (its velocity), radius, mass. */
export function makeParticle(x, y, radius, mass, bodyId) {
  return { x, y, px: x, py: y, r: radius, invMass: mass > 0 ? 1 / mass : 0, body: bodyId, pinned: mass === 0 };
}

/** A distance constraint between two particles. `stiff` 1 = rigid bar, <1 = springy. */
export function makeConstraint(a, b, rest, stiff, kind) {
  return { a, b, rest, stiff, kind: kind || 'bar', strain: 0 };
}

/** A static line segment particles collide with (ground, ramps, platforms). */
export function makeSegment(x1, y1, x2, y2) {
  return { x1, y1, x2, y2 };
}

export function createEngine(gravity) {
  const engine = {
    gravity,
    particles: [],
    constraints: [],
    segments: [],
    bodies: [], // { id, kind, particles:[...], color, label }
    nextBody: 1,
    impacts: [], // {x, y, strength} filled by collisions, read by sound + dust
    time: 0,

    addBody(kind, particleList, color, label) {
      const id = this.nextBody++;
      for (const p of particleList) p.body = id;
      this.bodies.push({ id, kind, particles: particleList, color, label });
      return id;
    },

    addParticle(p) { this.particles.push(p); return this.particles.length - 1; },
    addConstraint(c) { this.constraints.push(c); return this.constraints.length - 1; },
    addSegment(s) { this.segments.push(s); return this.segments.length - 1; },

    removeBody(id) {
      const body = this.bodies.find((b) => b.id === id);
      if (!body) return;
      const doomed = new Set(body.particles);
      this.particles = this.particles.filter((p) => !doomed.has(p));
      this.constraints = this.constraints.filter((c) => !doomed.has(c.a) && !doomed.has(c.b));
      this.bodies = this.bodies.filter((b) => b.id !== id);
    },

    clearDynamic() {
      this.particles = this.particles.filter((p) => p.pinned);
      this.constraints = this.constraints.filter((c) => c.a.pinned && c.b.pinned);
      this.bodies = this.bodies.filter((b) => b.particles.every((p) => p.pinned));
      this.impacts.length = 0;
    },

    /** Advance the world one fixed step. `drag` is an optional mouse spring {x, y, particle}. */
    step(dt, drag) {
      this.time += dt;
      this.impacts.length = 0;
      const g = this.gravity;
      for (const p of this.particles) {
        if (p.pinned) continue;
        // Verlet velocity, damped. Clamped to 10 px/step: faster than that, a
        // small particle can tunnel through a segment in a single step, and a
        // stack of blocks slowly sinks through the floor.
        let vx = (p.x - p.px) * 0.995;
        let vy = (p.y - p.py) * 0.995;
        const sp = Math.hypot(vx, vy);
        if (sp > 10) { vx = (vx / sp) * 10; vy = (vy / sp) * 10; }
        p.px = p.x; p.py = p.y;
        p.x += vx;
        p.y += vy + g * dt * dt;
      }
      // Snapshot this step's motion: contact side tests read it, because the
      // relaxation passes below move particles and would corrupt it.
      for (const p of this.particles) {
        p._vx = p.x - p.px;
        p._vy = p.y - p.py;
      }
      if (drag && drag.particle) {
        const p = drag.particle;
        if (!p.pinned) {
          p.x += (drag.x - p.x) * 0.35;
          p.y += (drag.y - p.y) * 0.35;
        }
      }
      // Constraints and contacts are relaxed together, several times: solving
      // contacts only after the constraints lets the solver undo half of every
      // contact push (it restores the box shape by moving the pushed corner
      // back), so a stack would sink through itself one row at a time. Solved
      // together, they converge instead of fighting. Velocity effects
      // (friction, impact sounds) run only on the last pass.
      for (let iter = 0; iter < 5; iter++) {
        this.solveConstraints();
        this.resolveContacts(iter === 4);
      }
    },

    /** One relaxation pass over the distance constraints. */
    solveConstraints() {
      for (const c of this.constraints) {
        const dx = c.b.x - c.a.x;
        const dy = c.b.y - c.a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - c.rest) / dist;
        const slack = c.kind === 'rope' && dist < c.rest ? 0 : 1; // ropes only pull, never push
        if (!slack) { c.strain = 0; continue; }
        c.strain = Math.abs(dist - c.rest) / c.rest;
        const w1 = c.a.invMass, w2 = c.b.invMass, w = w1 + w2;
        if (w === 0) continue;
        const k = c.stiff * 0.5;
        const ox = dx * diff * k, oy = dy * diff * k;
        if (!c.a.pinned) { c.a.x += (ox * w1) / w; c.a.y += (oy * w1) / w; }
        if (!c.b.pinned) { c.b.x -= (ox * w2) / w; c.b.y -= (oy * w2) / w; }
      }
    },

    /** Positional collision resolution. `final` runs the velocity effects. */
    resolveContacts(final) {
      const ps = this.particles;
      const kindOf = new Map(this.bodies.map((b) => [b.id, b.kind]));
      const boxKind = (k) => k === 'block' || k === 'beam';
      // Particle vs particle (circles): push apart along the line of centres.
      for (let i = 0; i < ps.length; i++) {
        const a = ps[i];
        for (let j = i + 1; j < ps.length; j++) {
          const b = ps[j];
          if (a.body === b.body) continue; // same rigid body: constraints handle it
          // Two boxes/beams never collide corner-to-corner: their flat edges
          // (the edge pass below) are the contact, and point contacts between
          // corners are what made stacked towers jitter apart.
          if (boxKind(kindOf.get(a.body)) && boxKind(kindOf.get(b.body))) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const min = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min) continue;
          // Near-coincident particles (e.g. two stacked blocks whose corners
          // start on exactly the same point) must not explode: at d≈0 the
          // push direction is meaningless, so separate them straight up/down.
          let d = Math.sqrt(d2);
          let nx, ny;
          if (d < 0.5) { nx = 0; ny = -1; d = 0.5; }
          else { nx = dx / d; ny = dy / d; }
          const overlap = min - d;
          const w1 = a.invMass, w2 = b.invMass, w = w1 + w2;
          if (w === 0) continue;
          const ox = nx * overlap, oy = ny * overlap;
          if (!a.pinned) { a.x -= (ox * w1) / w; a.y -= (oy * w1) / w; }
          if (!b.pinned) { b.x += (ox * w2) / w; b.y += (oy * w2) / w; }
          if (final) {
            const speed = Math.abs((a.x - a.px) - (b.x - b.px)) + Math.abs((a.y - a.py) - (b.y - b.py));
            if (speed > 6) this.impacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, speed / 40) });
          }
        }
      }
      // Particle vs box/beam edges: flat contact, so blocks can actually stack.
      // One-sided: only an upward-facing edge supports weight from above. A
      // two-sided edge would push the lower block's own corners down with the
      // upper block's weight, and the stack would ratchet down through the
      // floor one row at a time. (The lower block still feels the hit from a
      // ball or wheel through the particle pass, so towers can be knocked over.)
      for (const p of ps) {
        if (p.pinned) continue;
        for (const b of this.bodies) {
          if (b.id === p.body || (b.kind !== 'block' && b.kind !== 'beam')) continue;
          const cs = b.particles;
          if (cs.length < 4) continue;
          const cx = (cs[0].x + cs[2].x) / 2, cy = (cs[0].y + cs[2].y) / 2;
          if (Math.abs(p.x - cx) > 110 || Math.abs(p.y - cy) > 110) continue;
          for (let e = 0; e < 4; e++) {
            const a = cs[e], c = cs[(e + 1) % 4];
            const vx = c.x - a.x, vy = c.y - a.y;
            const len = Math.hypot(vx, vy) || 1;
            // Outward normal of this edge (away from the body centre).
            let nx = -(vy / len), ny = vx / len;
            const mx = (a.x + c.x) / 2, my = (a.y + c.y) / 2;
            if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; }
            if (ny > -0.3) continue; // not an upward-facing edge: no support
            // Flat support: push along the edge normal by the signed distance
            // to the edge line, not radially from the nearest point. A radial
            // push from an endpoint acts like a point contact — a corner
            // balanced on a corner tips at the slightest noise. A normal push
            // keeps a block level on the flat of the edge below it.
            const s = (p.x - a.x) * nx + (p.y - a.y) * ny; // height above the edge
            if (s <= 0 || s >= 3) continue;
            const u = (p.x - a.x) * (vx / len) + (p.y - a.y) * (vy / len);
            if (u < -3 || u > len + 3) continue;
            p.x += nx * (3 - s);
            p.y += ny * (3 - s);
            if (final) {
              p.px = p.x - (p.x - p.px) * 0.5;
              p.py = p.y - (p.y - p.py) * 0.3;
            }
          }
        }
      }
      // Particle vs static segments and walls.
      for (const p of ps) {
        if (p.pinned) continue;
        // Boxes and beams grip the ground (friction); wheels and balls stay slick
        // so they can roll. Without this, stacked blocks skate apart like ice.
        const grip = boxKind(kindOf.get(p.body)) ? 0.35 : 0.9;
        for (const s of this.segments) {
          const vx = s.x2 - s.x1, vy = s.y2 - s.y1;
          const len2 = vx * vx + vy * vy || 1;
          let t = ((p.x - s.x1) * vx + (p.y - s.y1) * vy) / len2;
          t = Math.max(0, Math.min(1, t));
          const cx = s.x1 + vx * t, cy = s.y1 + vy * t;
          const dx = p.x - cx, dy = p.y - cy;
          const d = Math.hypot(dx, dy);
          if (d < p.r && d > 0.0001) {
            // Push out along the normal — but to the side the particle came
            // from. A plain radial push would shove a particle that crossed
            // the line by a hair to the far side, 6px under the floor, and the
            // whole tower would sink through it. The side is read from this
            // step's motion (snapshotted before relaxation): moving along the
            // normal means it just crossed.
            let nx = dx / d, ny = dy / d;
            if ((p._vx ?? 0) * nx + (p._vy ?? 0) * ny > 0) { nx = -nx; ny = -ny; }
            const push = p.r - d;
            const before = Math.abs(p.y - p.py);
            p.x += nx * push; p.y += ny * push;
            if (final) {
              // Friction on contact: keep only `grip` of the velocity.
              p.px = p.x - (p.x - p.px) * grip;
              p.py = p.y - (p.y - p.py) * 0.3;
              if (before > 7) this.impacts.push({ x: p.x, y: p.y, strength: Math.min(1, before / 40) });
            }
          } else if (d <= 0.0001) {
            p.y = cy - p.r;
          }
        }
        if (p.x < p.r) p.x = p.r;
        if (p.x > 1280 - p.r) p.x = 1280 - p.r;
        if (p.y > 720 - p.r) { p.y = 720 - p.r; }
      }
    },

    /** Nearest particle within `radius` of a point, for grabbing / erasing. */
    pick(x, y, radius) {
      let best = null, bestD = radius;
      for (const p of this.particles) {
        if (p.pinned) continue;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; best = p; }
      }
      return best;
    },

    /** Total kinetic energy, for the chaos meter. */
    energy() {
      let e = 0;
      for (const p of this.particles) {
        if (p.pinned) continue;
        const vx = p.x - p.px, vy = p.y - p.py;
        e += (vx * vx + vy * vy) / Math.max(p.invMass, 0.05);
      }
      return e;
    },
  };
  return engine;
}
