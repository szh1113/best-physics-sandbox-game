// Tumbleyard — deterministic screenshot staging. A ?shot= URL query picks
// one of three scenes; each scene is built from the same spawners the
// player uses, then stepped a fixed number of times, so the same scene
// renders identically on every load. The loop is frozen after staging so
// the screenshot never catches the scene mid-fall. Each scene also picks
// the challenge its progress bar shows, so the bar reads a real value.

// Which challenge index each scene shows: start = the star (tower height),
// play = the bridge (wheel over the pit), collapse = the red tower.
const TY_SHOT_CHALLENGE = { start: 0, play: 3, collapse: 2 };

function tyStageShot(world, name) {
  tyClearParts(world);
  world.segs = [];
  world.redTopStart = null;

  if (name === 'start') {
    // A fresh yard with things already built: a tower, a car and a ramp.
    tyDemoTower(world, 300);
    tyDemoCar(world, 520);
    tySpawnRamp(world, 760, TY_GROUND - 70, -25);
    tySpawnBall(world, 1140, 200);
    tySpawnWheel(world, 150, TY_GROUND - 28);
    tyStepTimes(world, 40);
    return true;
  }

  if (name === 'play') {
    // A car already airborne over the pit, the flag ahead: the ramp that
    // launched it behind, a wheel and a block on the near side.
    tySpawnRamp(world, 700, TY_GROUND - 90, -30);
    tyDemoCar(world, 930, TY_GROUND - 170);
    // A running start to the right, arcing over the pit.
    for (const p of world.pts) {
      p.ox = p.x - 5.5;
      p.oy = p.y + 1;
    }
    tySpawnBall(world, 300, 150);
    tySpawnBlock(world, 220, TY_GROUND - 26, 15);
    tyStepTimes(world, 20);
    return true;
  }

  if (name === 'collapse') {
    // The red tower mid-topple: a wrecking ball swung into its base.
    const redIds = tyRedTower(world);
    const topPart = world.parts.find((p) => p.id === redIds[0]);
    world.redTopStart = topPart ? tyPartCentre(world, topPart) : null;
    tySpawnBall(world, 780, TY_GROUND - 130);
    const ball = world.pts[world.pts.length - 1];
    ball.ox = ball.x - 13;
    ball.oy = ball.y + 1;
    tySpawnWheel(world, 150, TY_GROUND - 28);
    tyStepTimes(world, 34);
    return true;
  }

  return false;
}

function tyStepTimes(world, n) {
  for (let i = 0; i < n; i++) tyStep(world);
}
