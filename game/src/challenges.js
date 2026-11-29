// Tumbleyard — the four challenges: goals beyond free play. Each one has
// a live progress value (0..1) measured from the world every frame, so the
// progress bar in the HUD moves as the player builds. Completing one scores
// 100 points and plays a fanfare; Enter moves on to the next. The best
// score is kept in the browser's local storage.

const TY_BEST_KEY = 'tumbleyard-best-score';

function tyLoadBest() {
  try {
    const v = window.localStorage.getItem(TY_BEST_KEY);
    const n = v == null ? 0 : parseInt(v, 10);
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

function tySaveBest(score) {
  try {
    window.localStorage.setItem(TY_BEST_KEY, String(score));
  } catch {
    // Private browsing can refuse storage; the game plays on regardless.
  }
}

// The challenge runtime state, created fresh by main.js on boot.
function tyNewChallenges() {
  return {
    index: 0,
    score: 0,
    best: tyLoadBest(),
    done: [false, false, false, false],
    doneFlash: 0, // frames left to show the "completed" banner
    progress: 0,
  };
}

function tyCurrentChallenge(state) {
  return TY_CHALLENGES[state.index];
}

// Measure progress for the current challenge from the live world.
function tyMeasureProgress(world, state) {
  const id = TY_CHALLENGES[state.index].id;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  if (id === 'star') {
    // How high does the tallest particle reach? 0 at the floor, 1 at the star.
    let top = TY_GROUND;
    for (const p of world.pts) top = Math.min(top, p.y);
    return clamp01((TY_GROUND - top) / (TY_GROUND - TY_STAR.y - 10));
  }

  if (id === 'flag') {
    // How far right has any wheel hub rolled? 0 at x=300, 1 at the flag.
    let far = 0;
    for (const part of world.parts) {
      if (part.kind !== 'wheel') continue;
      const hub = world.pts[part.hub];
      if (hub) far = Math.max(far, hub.x);
    }
    return clamp01((far - 300) / (TY_FLAG.x - 300));
  }

  if (id === 'topple') {
    // How far has the red tower's top block moved from its start spot?
    // The staging records the start in world.redTopStart.
    if (!world.redTopStart) return 0;
    let moved = 0;
    for (const part of world.parts) {
      if (part.kind !== 'redblock') continue;
      const c = tyPartCentre(world, part);
      if (!c) continue;
      moved = Math.max(moved, Math.hypot(c.x - world.redTopStart.x, c.y - world.redTopStart.y));
    }
    return clamp01(moved / 130);
  }

  if (id === 'bridge') {
    // How far across the pit has a wheel hub travelled?
    let far = TY_PIT.x0;
    for (const part of world.parts) {
      if (part.kind !== 'wheel') continue;
      const hub = world.pts[part.hub];
      if (hub) far = Math.max(far, hub.x);
    }
    return clamp01((far - TY_PIT.x0) / (TY_PIT.x1 - TY_PIT.x0));
  }

  return 0;
}

function tyPartCentre(world, part) {
  if (!part.pts.length) return null;
  let sx = 0;
  let sy = 0;
  for (const i of part.pts) {
    sx += world.pts[i].x;
    sy += world.pts[i].y;
  }
  return { x: sx / part.pts.length, y: sy / part.pts.length };
}

// Called every frame: update progress, and complete the challenge the
// moment progress hits 1.
function tyUpdateChallenges(world, state) {
  state.progress = tyMeasureProgress(world, state);
  if (state.progress >= 1 && !state.done[state.index]) {
    state.done[state.index] = true;
    state.score += 100;
    state.doneFlash = 150;
    if (state.score > state.best) {
      state.best = state.score;
      tySaveBest(state.best);
    }
    tyFanfare();
    return true;
  }
  if (state.doneFlash > 0) state.doneFlash -= 1;
  return false;
}

function tyNextChallenge(state) {
  state.index = (state.index + 1) % TY_CHALLENGES.length;
  state.progress = 0;
}
