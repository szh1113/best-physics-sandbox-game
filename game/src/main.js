// Tumbleyard — boot and the main loop. Fixed-timestep physics, the mouse
// spring, impact feedback (dust + thuds), challenge updates and the render
// call, every animation frame.

// The whole game state, created once at boot.
const tyState = {
  tool: 'block',
  rotDeg: 0,
  paused: false,
  soundOn: true,
  dust: [],    // { x, y, life, max, size }
  popups: [],  // { x, y, text, life, max }
};

const tyWorld = tyNewWorld();
const tyChallenges = tyNewChallenges();
const tyInput = tyNewInput();

function tyBoot() {
  const canvas = document.getElementById('yard');
  canvas.width = TY_W;
  canvas.height = TY_H;
  const ctx = canvas.getContext('2d');

  // The red tower stands from the start, so the F3 challenge is playable
  // the moment the page opens; its top block's start spot is recorded for
  // the topple progress measure.
  const redIds = tyRedTower(tyWorld);
  const topPart = tyWorld.parts.find((p) => p.id === redIds[0]);
  const centre = topPart ? tyPartCentre(tyWorld, topPart) : null;
  tyWorld.redTopStart = centre;

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  let staged = false;
  if (shot) staged = tyStageShot(tyWorld, shot);

  // A staged scene shows its own challenge, with the progress bar measured
  // once from the frozen scene, so the bar reads a real value.
  if (staged && TY_SHOT_CHALLENGE[shot] != null) {
    tyChallenges.index = TY_SHOT_CHALLENGE[shot];
    tyUpdateChallenges(tyWorld, tyChallenges);
  }

  tyBindInput(canvas, tyWorld, tyState, tyInput, {
    onPause: () => {
      tyState.paused = !tyState.paused;
      tyWorld.paused = tyState.paused;
    },
    onClear: () => {
      tyClearParts(tyWorld);
      tyWorld.segs = [];
      tyWorld.redTopStart = null;
      tyClick();
    },
    onDemoTower: () => {
      tyDemoTower(tyWorld, 300);
      tyClick();
    },
    onDemoCar: () => {
      tyDemoCar(tyWorld, 480);
      tyClick();
    },
    onToggleGravity: () => {
      tyWorld.gravityOn = !tyWorld.gravityOn;
      tyClick();
    },
    onToggleSound: () => {
      tyState.soundOn = !tyState.soundOn;
      tySetSound(tyState.soundOn);
    },
    onNextChallenge: () => {
      tyNextChallenge(tyChallenges);
      tyClick();
    },
  });

  // A staged screenshot scene is frozen: render once and stop, so the
  // capture is the same every time.
  if (staged) {
    tyState.paused = true;
    tyWorld.paused = true;
    tyRender(ctx, tyWorld, tyState, tyChallenges, tyState.dust, tyState.popups);
    return;
  }

  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    const dt = Math.min(50, now - last);
    last = now;
    if (!tyState.paused) {
      acc += dt;
      const stepMs = 1000 / 60;
      let steps = 0;
      while (acc >= stepMs && steps < 4) {
        acc -= stepMs;
        steps += 1;
        for (let s = 0; s < TY_STEPS; s++) {
          tyStep(tyWorld);
          tyHandleEvents();
        }
        // The mouse spring pulls the grabbed particle toward the cursor.
        if (tyInput.grabbed >= 0) {
          tyMouseSpring(tyWorld, tyInput.grabbed, tyInput.mouseX, tyInput.mouseY, 0.4);
        }
      }
      if (steps === 4) acc = 0;
      if (tyUpdateChallenges(tyWorld, tyChallenges)) {
        // A fresh +100 popup floats up over the yard on completion.
        tyState.popups.push({
          x: TY_W / 2,
          y: 230,
          text: '+100',
          life: 90,
          max: 90,
        });
      }
      tyTickEffects();
    }
    tyRender(ctx, tyWorld, tyState, tyChallenges, tyState.dust, tyState.popups);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Turn this step's impact events into dust puffs and thuds. Loud impacts
// make bigger dust; only the strongest few per step get a sound, so a
// collapsing tower does not become a drum solo.
function tyHandleEvents() {
  const events = tyWorld.events;
  if (!events.length) return;
  let loudest = 0;
  for (const e of events) {
    loudest = Math.max(loudest, e.strength);
    if (e.strength > 0.35 && tyState.dust.length < 60) {
      tyState.dust.push({
        x: e.x,
        y: e.y,
        life: 40,
        max: 40,
        size: 5 + e.strength * 9,
      });
    }
  }
  if (loudest > 0.3) tyThud(loudest);
}

// Age dust and popups by one frame; dead ones drop out.
function tyTickEffects() {
  for (let i = tyState.dust.length - 1; i >= 0; i--) {
    tyState.dust[i].life -= 1;
    if (tyState.dust[i].life <= 0) tyState.dust.splice(i, 1);
  }
  for (let i = tyState.popups.length - 1; i >= 0; i--) {
    tyState.popups[i].life -= 1;
    if (tyState.popups[i].life <= 0) tyState.popups.splice(i, 1);
  }
}

document.addEventListener('DOMContentLoaded', tyBoot);
