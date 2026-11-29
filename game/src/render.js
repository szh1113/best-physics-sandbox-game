// Tumbleyard — everything drawn on the one canvas: the scenery (sky,
// hills, sun, floor with its pit), the star and the flag, every part with
// material weight (wood grain, steel shine, rope), stressed ropes glowing
// red, dust puffs on hard impacts, the toolbar, the HUD and the challenge
// progress bar. Nothing here touches the physics; it only reads the world.

function tyDrawSky(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, TY_H);
  grad.addColorStop(0, TY_PALETTE.skyTop);
  grad.addColorStop(0.75, TY_PALETTE.skyBottom);
  grad.addColorStop(1, '#f3e3c2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, TY_W, TY_H);

  // Sun with a soft halo, top right.
  ctx.fillStyle = TY_PALETTE.sun;
  ctx.beginPath();
  ctx.arc(1120, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
  ctx.beginPath();
  ctx.arc(1120, 90, 62, 0, Math.PI * 2);
  ctx.fill();

  // A few drifting clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const [cx, cy, s] of [[180, 110, 1], [520, 70, 0.7], [880, 150, 0.85]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 26 * s, 0, Math.PI * 2);
    ctx.arc(cx + 28 * s, cy - 8 * s, 20 * s, 0, Math.PI * 2);
    ctx.arc(cx + 56 * s, cy, 24 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling hills behind the yard.
  ctx.fillStyle = TY_PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, TY_GROUND);
  ctx.quadraticCurveTo(320, 520, 640, TY_GROUND - 18);
  ctx.quadraticCurveTo(960, 540, TY_W, TY_GROUND - 30);
  ctx.lineTo(TY_W, TY_GROUND);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = TY_PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, TY_GROUND);
  ctx.quadraticCurveTo(420, 590, 860, TY_GROUND - 6);
  ctx.quadraticCurveTo(1100, 610, TY_W, TY_GROUND);
  ctx.lineTo(TY_W, TY_GROUND);
  ctx.closePath();
  ctx.fill();
}

function tyDrawFloor(ctx) {
  // Floor in two slabs with the pit gap between them; the pit is a dark
  // hole with its own floor at the bottom.
  ctx.fillStyle = TY_PALETTE.pit;
  ctx.fillRect(TY_PIT.x0, TY_GROUND, TY_PIT.x1 - TY_PIT.x0, TY_H - TY_GROUND);
  ctx.fillStyle = TY_PALETTE.floor;
  ctx.fillRect(0, TY_GROUND, TY_PIT.x0, TY_H - TY_GROUND);
  ctx.fillRect(TY_PIT.x1, TY_GROUND, TY_W - TY_PIT.x1, TY_H - TY_GROUND);
  ctx.fillStyle = TY_PALETTE.floorTop;
  ctx.fillRect(0, TY_GROUND, TY_PIT.x0, 10);
  ctx.fillRect(TY_PIT.x1, TY_GROUND, TY_W - TY_PIT.x1, 10);
  ctx.fillStyle = TY_PALETTE.floorEdge;
  ctx.fillRect(TY_PIT.x0 - 4, TY_GROUND, 4, TY_H - TY_GROUND);
  ctx.fillRect(TY_PIT.x1, TY_GROUND, 4, TY_H - TY_GROUND);
  // Grass tufts along the floor top.
  ctx.strokeStyle = '#5d8a4a';
  ctx.lineWidth = 2;
  for (let x = 30; x < TY_W; x += 74) {
    if (x > TY_PIT.x0 - 20 && x < TY_PIT.x1 + 20) continue;
    ctx.beginPath();
    ctx.moveTo(x, TY_GROUND + 2);
    ctx.lineTo(x - 5, TY_GROUND - 8);
    ctx.moveTo(x + 6, TY_GROUND + 2);
    ctx.lineTo(x + 10, TY_GROUND - 9);
    ctx.stroke();
  }
}

function tyDrawStar(ctx, time) {
  const pulse = 1 + Math.sin(time / 22) * 0.08;
  const r = TY_STAR.r * pulse;
  ctx.save();
  ctx.translate(TY_STAR.x, TY_STAR.y);
  ctx.fillStyle = TY_PALETTE.gold;
  ctx.strokeStyle = '#c98f00';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function tyDrawFlag(ctx, time) {
  const wave = Math.sin(time / 14) * 4;
  const fx = TY_FLAG.x;
  const top = TY_FLAG.y - TY_FLAG.pole;
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(fx, TY_FLAG.y);
  ctx.lineTo(fx, top);
  ctx.stroke();
  ctx.fillStyle = '#3fae5a';
  ctx.beginPath();
  ctx.moveTo(fx, top);
  ctx.quadraticCurveTo(fx + 30, top + 6 + wave, fx + 58, top + 12);
  ctx.lineTo(fx, top + 26);
  ctx.closePath();
  ctx.fill();
}

// Draw one part. Rects become wooden planks with grain; wheels become
// tyres with spokes; balls become shaded steel shot; ropes become lines
// between their chain particles; ramps become thick steel beams.
function tyDrawPart(ctx, world, part) {
  const P = TY_PALETTE;
  if (part.shape === 'rect') {
    const raw = part.pts.map((i) => world.pts[i]);
    if (raw.length < 4) return;
    const red = part.kind === 'redblock' || part.kind === 'redbeam';
    // The drawn plank is inflated 15% from the part's centre: the
    // particles rest 10 px apart when stacked, so without the inflation
    // the planks would look like they float with a gap between them.
    const ccx = raw.reduce((s, p) => s + p.x, 0) / raw.length;
    const ccy = raw.reduce((s, p) => s + p.y, 0) / raw.length;
    // Draw order around the outline: a 9-particle mesh block walks its
    // boundary (row-major storage is not outline order), a 6-particle
    // beam is already in outline order.
    const order = raw.length === 9 ? [0, 1, 2, 5, 8, 7, 6, 3] : [0, 1, 2, 3, 4, 5];
    const pts = order.map((i) => {
      const p = raw[i];
      return { x: ccx + (p.x - ccx) * 1.15, y: ccy + (p.y - ccy) * 1.15 };
    });
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = red ? P.red : P.wood;
    ctx.fill();
    ctx.strokeStyle = red ? P.redDark : P.woodDark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Wood grain: two lines across the plank, following its long axis.
    const cx = ccx;
    const cy = ccy;
    const ang = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.strokeStyle = red ? 'rgba(120, 20, 16, 0.5)' : 'rgba(122, 82, 38, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-26, -8);
    ctx.lineTo(26, -8);
    ctx.moveTo(-26, 8);
    ctx.lineTo(26, 8);
    ctx.stroke();
    ctx.restore();
    // Corner bolts (the four corner particles of the outline).
    ctx.fillStyle = red ? P.redDark : P.woodDark;
    const corners = raw.length === 9 ? [raw[0], raw[2], raw[8], raw[6]] : [raw[0], raw[2], raw[3], raw[5]];
    for (const p of corners) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (part.shape === 'wheel') {
    const hub = world.pts[part.hub];
    if (!hub) return;
    const ring = part.pts.slice(1).map((i) => world.pts[i]);
    const R = Math.hypot(ring[0].x - hub.x, ring[0].y - hub.y);
    ctx.fillStyle = '#2b2f36';
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, R + 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a505c';
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, R - 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#20242b';
    ctx.lineWidth = 2;
    for (const p of ring) {
      ctx.beginPath();
      ctx.moveTo(hub.x, hub.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.fillStyle = P.steelLight;
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = P.steelDark;
    ctx.stroke();
    return;
  }

  if (part.shape === 'ball') {
    const p = world.pts[part.pts[0]];
    if (!p) return;
    const grad = ctx.createRadialGradient(p.x - 7, p.y - 8, 4, p.x, p.y, p.r + 2);
    grad.addColorStop(0, P.ballShine);
    grad.addColorStop(1, P.ball);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#22262e';
    ctx.lineWidth = 2;
    ctx.stroke();
    return;
  }

  if (part.shape === 'rope') {
    const chain = part.chain || [];
    for (const l of world.links) {
      if (l.kind !== 'rope') continue;
      const a = world.pts[l.a];
      const b = world.pts[l.b];
      if (!a || !b) continue;
      if (a.part !== part.id && b.part !== part.id) continue;
      // A rope under strain glows red-hot; slack rope is plain tan.
      const hot = l.strain > 0.12;
      ctx.strokeStyle = hot ? P.ropeHot : P.rope;
      ctx.lineWidth = hot ? 4 : 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    // Anchor pegs where the rope is tied to fixed points.
    for (const i of chain) {
      const p = world.pts[i];
      if (p && p.fixed) {
        ctx.fillStyle = P.steelDark;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  if (part.shape === 'ramp') {
    const s = world.segs[part.seg];
    if (!s) return;
    ctx.strokeStyle = P.steelDark;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    ctx.strokeStyle = P.steelLight;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1 - 2);
    ctx.lineTo(s.x2, s.y2 - 2);
    ctx.stroke();
    // Chevrons along the ramp so its slope reads at a glance.
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const len = Math.hypot(dx, dy);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    for (let t = 0.2; t < 0.9; t += 0.2) {
      const px = s.x1 + dx * t;
      const py = s.y1 + dy * t;
      const nx = (-dy / len) * 6;
      const ny = (dx / len) * 6;
      ctx.beginPath();
      ctx.moveTo(px - nx, py - ny);
      ctx.lineTo(px + nx, py + ny);
      ctx.stroke();
    }
    return;
  }

  if (part.shape === 'tramp') {
    const s = world.segs[part.seg];
    if (!s) return;
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len;
    const ny = dx / len;
    // The pad: a bright teal bar.
    ctx.strokeStyle = '#1f9d8a';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    ctx.strokeStyle = '#7fe0cf';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1 - 2);
    ctx.lineTo(s.x2, s.y2 - 2);
    ctx.stroke();
    // Spring coils underneath, zigzagging along the pad's normal.
    ctx.strokeStyle = '#e8b93e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const px = s.x1 + dx * t + nx * (i % 2 === 0 ? 4 : 16);
      const py = s.y1 + dy * t + ny * (i % 2 === 0 ? 4 : 16);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
}

// Dust puffs: each is { x, y, life, max, size } and fades as it rises.
function tyDrawDust(ctx, dust) {
  for (const d of dust) {
    const t = d.life / d.max;
    ctx.fillStyle = `rgba(190, 170, 140, ${0.55 * t})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y - (1 - t) * 14, d.size * (1.6 - t * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
}

// Score popups: each is { x, y, text, life, max } and floats upward.
function tyDrawPopups(ctx, popups) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px sans-serif';
  for (const p of popups) {
    const t = p.life / p.max;
    ctx.fillStyle = `rgba(245, 185, 13, ${Math.min(1, t * 2)})`;
    ctx.strokeStyle = 'rgba(60, 40, 0, 0.7)';
    ctx.lineWidth = 4;
    const y = p.y - (1 - t) * 46;
    ctx.strokeText(p.text, p.x, y);
    ctx.fillText(p.text, p.x, y);
  }
}

function tyDrawToolbar(ctx, toolId, rotDeg) {
  const P = TY_PALETTE;
  const x0 = 14;
  const y0 = 14;
  const bw = 74;
  const bh = 40;
  const gap = 6;
  ctx.save();
  ctx.fillStyle = P.panel;
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 1;
  const w = TY_TOOLS.length * (bw + gap) - gap + 20;
  ctx.beginPath();
  ctx.roundRect(x0 - 6, y0 - 6, w, bh + 22, 10);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  TY_TOOLS.forEach((tool, i) => {
    const x = x0 + i * (bw + gap);
    const active = tool.id === toolId;
    ctx.fillStyle = active ? P.gold : 'rgba(255, 255, 255, 0.14)';
    ctx.strokeStyle = active ? '#c98f00' : 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.roundRect(x, y0, bw, bh, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = active ? '#3a2a00' : '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(tool.label, x + bw / 2, y0 + 17);
    ctx.font = '11px sans-serif';
    ctx.fillStyle = active ? 'rgba(58, 42, 0, 0.75)' : 'rgba(255, 255, 255, 0.65)';
    ctx.fillText(`[${tool.key}]`, x + bw / 2, y0 + 33);
  });
  ctx.textAlign = 'left';
  ctx.font = '12px sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  const tool = TY_TOOLS.find((t) => t.id === toolId);
  const rot = toolId === 'block' || toolId === 'beam' || toolId === 'ramp' || toolId === 'tramp'
    ? `  ·  rotation ${rotDeg}° (R to turn)`
    : '';
  ctx.fillText(`${tool.label}: ${tool.hint}${rot}`, x0, y0 + bh + 15);
  ctx.restore();
}

function tyDrawHud(ctx, state, world) {
  const P = TY_PALETTE;
  const ch = TY_CHALLENGES[state.index];
  const x0 = TY_W - 330;
  const y0 = 14;
  ctx.save();
  ctx.fillStyle = P.panel;
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x0, y0, 316, 96, 10);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(`${ch.code} — ${ch.name}`, x0 + 14, y0 + 22);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.fillText(ch.hint, x0 + 14, y0 + 40);
  // Progress bar.
  const bx = x0 + 14;
  const by = y0 + 50;
  const bw = 288;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 14, 7);
  ctx.fill();
  ctx.fillStyle = state.done[state.index] ? '#3fae5a' : P.gold;
  const pw = Math.max(0, Math.min(1, state.progress)) * bw;
  if (pw > 0) {
    ctx.beginPath();
    ctx.roundRect(bx, by, pw, 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(state.progress * 100)}%`, x0 + 302, by + 11);
  ctx.textAlign = 'left';
  ctx.font = '12px sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText(
    `Score ${state.score}   Best ${state.best}   Enter: next challenge`,
    x0 + 14,
    y0 + 88,
  );
  ctx.restore();

  // Title + status line, bottom left.
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = P.ink;
  ctx.fillText('TUMBLEYARD', 16, TY_H - 34);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = 'rgba(34, 48, 60, 0.75)';
  const status = [
    'Space pause',
    'G gravity',
    'C clear',
    'T tower',
    'V car',
    'M sound',
  ].join('  ·  ');
  ctx.fillText(status, 16, TY_H - 16);
  ctx.restore();

  // "Challenge complete!" banner.
  if (state.doneFlash > 0) {
    const alpha = Math.min(1, state.doneFlash / 40);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillStyle = P.gold;
    ctx.strokeStyle = 'rgba(60, 40, 0, 0.8)';
    ctx.lineWidth = 6;
    ctx.strokeText('Challenge complete!  +100', TY_W / 2, 150);
    ctx.fillText('Challenge complete!  +100', TY_W / 2, 150);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.strokeText('Press Enter for the next challenge', TY_W / 2, 178);
    ctx.fillText('Press Enter for the next challenge', TY_W / 2, 178);
    ctx.restore();
  }

  // Paused stamp.
  if (world.paused) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = 'rgba(34, 48, 60, 0.85)';
    ctx.fillText('— PAUSED —', TY_W / 2, TY_H / 2);
    ctx.restore();
  }
}

// The whole frame, in draw order: scenery, scenery objects, parts, dust,
// popups, then the UI on top.
function tyRender(ctx, world, gameState, challenges, dust, popups) {
  tyDrawSky(ctx);
  tyDrawFloor(ctx);
  tyDrawStar(ctx, world.time);
  tyDrawFlag(ctx, world.time);
  for (const part of world.parts) tyDrawPart(ctx, world, part);
  tyDrawDust(ctx, dust);
  tyDrawPopups(ctx, popups);
  tyDrawToolbar(ctx, gameState.tool, gameState.rotDeg);
  tyDrawHud(ctx, challenges, world);
}
