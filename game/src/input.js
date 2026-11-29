// Tumbleyard — mouse and keyboard input. The toolbar lives at the top of
// the canvas; clicking it picks a tool, clicking the yard uses the tool.
// The rope tool needs two clicks (first anchor, then second anchor), so it
// keeps a pending anchor between clicks. Everything else is one click.

// The live input state, created by main.js and read by the loop.
function tyNewInput() {
  return {
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    grabbed: -1,      // particle index held by the mouse spring, or -1
    ropeAnchor: null, // pending first anchor for the rope tool
    hoverPart: null,
  };
}

function tyCanvasPos(canvas, evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (TY_W / rect.width),
    y: (evt.clientY - rect.top) * (TY_H / rect.height),
  };
}

// Is (x, y) on the toolbar strip at the top of the canvas?
function tyOnToolbar(x, y) {
  return y < 66 && x < 14 + TY_TOOLS.length * 80 + 14;
}

function tyToolbarToolAt(x, y) {
  if (!tyOnToolbar(x, y)) return null;
  const i = Math.floor((x - 14) / 80);
  if (i < 0 || i >= TY_TOOLS.length) return null;
  return TY_TOOLS[i].id;
}

// Handle a click on the yard with the current tool.
function tyUseTool(world, state, input, x, y) {
  const tool = state.tool;
  if (tool === 'block') {
    tySpawnBlock(world, x, y, state.rotDeg);
    tyClick();
  } else if (tool === 'beam') {
    tySpawnBeam(world, x, y, state.rotDeg);
    tyClick();
  } else if (tool === 'wheel') {
    tySpawnWheel(world, x, y);
    tyClick();
  } else if (tool === 'ball') {
    tySpawnBall(world, x, y);
    tyClick();
  } else if (tool === 'ramp') {
    tySpawnRamp(world, x, y, state.rotDeg - 25);
    tyClick();
  } else if (tool === 'tramp') {
    tySpawnTrampoline(world, x, y, state.rotDeg);
    tyClick();
  } else if (tool === 'rope') {
    tyUseRope(world, input, x, y);
  } else if (tool === 'erase') {
    const part = tyPartAt(world, x, y);
    if (part) {
      // A ramp or trampoline is a static segment: removing it means
      // dropping its segment, and renumbering the segments after it.
      if (part.seg != null) {
        world.segs.splice(part.seg, 1);
        for (const p of world.parts) {
          if (p.seg != null && p.seg > part.seg) p.seg -= 1;
        }
      }
      tyRemovePart(world, part.id);
      tyClick();
    }
  }
  // 'grab' is handled by the mouse-down / mouse-move path, not by clicks.
}

// One rope click: the first click remembers an anchor (a part's particle,
// or a fixed point in empty air); the second click ties the rope.
function tyUseRope(world, input, x, y) {
  const near = tyNearestParticle(world, x, y, 30);
  const anchor = near >= 0 ? { p: near } : { x, y };
  if (!input.ropeAnchor) {
    input.ropeAnchor = anchor;
    tyClick();
    return;
  }
  const first = input.ropeAnchor;
  input.ropeAnchor = null;
  // Refuse a rope tied to the same particle twice.
  if (first.p != null && first.p === anchor.p) return;
  tySpawnRope(world, first, anchor);
  tyClick();
}

// Wire the canvas and the keyboard up. `hooks` is what main.js supplies:
// onToolClick, onPause, onClear, onDemoTower, onDemoCar, onToggleGravity,
// onToggleSound, onNextChallenge, onRotate.
function tyBindInput(canvas, world, state, input, hooks) {
  canvas.addEventListener('mousedown', (evt) => {
    tyEnsureAudio();
    const pos = tyCanvasPos(canvas, evt);
    input.mouseX = pos.x;
    input.mouseY = pos.y;
    input.mouseDown = true;
    const tool = tyToolbarToolAt(pos.x, pos.y);
    if (tool) {
      state.tool = tool;
      input.ropeAnchor = null;
      tyClick();
      return;
    }
    if (state.tool === 'grab') {
      const near = tyNearestParticle(world, pos.x, pos.y, 46);
      if (near >= 0) input.grabbed = near;
      return;
    }
    tyUseTool(world, state, input, pos.x, pos.y);
  });

  canvas.addEventListener('mousemove', (evt) => {
    const pos = tyCanvasPos(canvas, evt);
    input.mouseX = pos.x;
    input.mouseY = pos.y;
  });

  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
    input.grabbed = -1;
  });

  window.addEventListener('keydown', (evt) => {
    const k = evt.key.toLowerCase();
    const tool = TY_TOOLS.find((t) => t.key === evt.key);
    if (tool) {
      state.tool = tool.id;
      input.ropeAnchor = null;
      tyClick();
      return;
    }
    if (k === ' ') {
      evt.preventDefault();
      hooks.onPause();
    } else if (k === 'r') {
      state.rotDeg = (state.rotDeg + 45) % 360;
      tyClick();
    } else if (k === 'g') {
      hooks.onToggleGravity();
    } else if (k === 'c') {
      hooks.onClear();
    } else if (k === 't') {
      hooks.onDemoTower();
    } else if (k === 'v') {
      hooks.onDemoCar();
    } else if (k === 'm') {
      hooks.onToggleSound();
    } else if (evt.key === 'Enter') {
      hooks.onNextChallenge();
    }
  });
}
