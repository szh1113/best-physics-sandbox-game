// Renderer: draws the whole scene on one canvas — sky, ground and pit,
// every body with a material look, ropes as sagging lines, the toolbar,
// the HUD and the challenge banner. All art is drawn in code; no image files.
import { FIELD, PALETTE, PART_DEFS, CHALLENGES } from './config.js';
import { STAR, FLAG } from './challenges.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

const TOOLS = ['block', 'beam', 'wheel', 'ball', 'ramp', 'rope', 'grab', 'erase'];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let dust = [];

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(canvas.clientWidth * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function addDust(impacts) {
    for (const im of impacts) {
      if (im.strength < 0.35) continue;
      for (let i = 0; i < 5; i++) {
        dust.push({ x: im.x, y: im.y, vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 90,
          life: 0.5 + Math.random() * 0.4, max: 0.9, size: 2 + Math.random() * 4 });
      }
    }
    if (dust.length > 300) dust = dust.slice(-300);
  }

  function drawBody(body, engine) {
    const ps = body.particles;
    if (body.kind === 'wheel' || body.kind === 'ball') {
      const p = ps[0];
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = body.color; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.stroke();
      // Hub + spokes so spin is visible.
      const a = engine.time * (body.kind === 'wheel' ? 2 : 1) + body.id;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = body.kind === 'wheel' ? '#f2c94c' : '#ffd9d4'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const ang = a + (i * Math.PI * 2) / 3;
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(ang) * p.r * 0.9, p.y + Math.sin(ang) * p.r * 0.9); ctx.stroke();
      }
      return;
    }
    if (body.kind === 'anchor') {
      const p = ps[0];
      ctx.fillStyle = '#f2c94c';
      ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a6a1f'; ctx.lineWidth = 2; ctx.stroke();
      return;
    }
    if (body.kind === 'ramp') {
      const [a, b] = ps;
      ctx.strokeStyle = body.color; ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(a.x, a.y - 3); ctx.lineTo(b.x, b.y - 3); ctx.stroke();
      return;
    }
    if (body.kind === 'rope') return; // ropes are drawn as constraints below
    // Boxes and beams: filled quad with wood grain and a dark edge.
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.closePath();
    const grad = ctx.createLinearGradient(ps[0].x, ps[0].y, ps[2].x, ps[2].y);
    grad.addColorStop(0, body.color); grad.addColorStop(1, shade(body.color, -28));
    ctx.fillStyle = grad; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.stroke();
    // Grain lines across the face.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo((ps[0].x + ps[3].x) / 2, (ps[0].y + ps[3].y) / 2);
    ctx.lineTo((ps[1].x + ps[2].x) / 2, (ps[1].y + ps[2].y) / 2);
    ctx.stroke();
    // Bolts at the corners.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (const p of ps) { ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill(); }
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (n >> 16) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return `rgb(${r},${g},${b})`;
  }

  function drawToolbar(state, mouse) {
    const x0 = 16, y0 = 16, w = 62, h = 56, gap = 8;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x0 - 8, y0 - 8, TOOLS.length * (w + gap) - gap + 16, h + 16, 12); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
    TOOLS.forEach((key, i) => {
      const x = x0 + i * (w + gap), y = y0;
      const active = state.tool === key;
      ctx.fillStyle = active ? '#3d5a80' : '#232c40';
      roundRect(x, y, w, h, 8); ctx.fill();
      if (active) { ctx.strokeStyle = PALETTE.accent; ctx.lineWidth = 2.5; ctx.stroke(); }
      ctx.fillStyle = PALETTE.text; ctx.font = 'bold 11px ' + 'system-ui, sans-serif';
      ctx.textAlign = 'center';
      drawToolIcon(key, x + w / 2, y + 20);
      ctx.fillText(PART_DEFS[key].label, x + w / 2, y + 48);
      ctx.fillStyle = PALETTE.muted; ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(PART_DEFS[key].key, x + w - 8, y + 12);
    });
    // Hint line under the toolbar.
    ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.muted; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(PART_DEFS[state.tool].hint + '  •  Space pause  •  G gravity  •  C clear  •  R rotate', 16, y0 + h + 30);
    return { x0, y0, w, h, gap, count: TOOLS.length };
  }

  function drawToolIcon(key, cx, cy) {
    ctx.save(); ctx.translate(cx, cy);
    if (key === 'block') { ctx.fillStyle = '#c98a3d'; ctx.fillRect(-13, -13, 26, 26); ctx.strokeStyle = '#5a3a14'; ctx.strokeRect(-13, -13, 26, 26); }
    else if (key === 'beam') { ctx.fillStyle = '#8a6a3f'; ctx.fillRect(-16, -5, 32, 10); }
    else if (key === 'wheel') { ctx.fillStyle = '#2f3542'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f2c94c'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); }
    else if (key === 'ball') { ctx.fillStyle = '#e5534b'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); }
    else if (key === 'ramp') { ctx.strokeStyle = '#4f7fa8'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-15, 8); ctx.lineTo(15, -8); ctx.stroke(); }
    else if (key === 'rope') { ctx.strokeStyle = '#d8c690'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-14, -8); ctx.quadraticCurveTo(0, 12, 14, -8); ctx.stroke(); }
    else if (key === 'grab') { ctx.fillStyle = '#4fc3f7'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center'; ctx.fillText('✥', 0, 6); }
    else if (key === 'erase') { ctx.strokeStyle = '#ff7a7a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-9, -9); ctx.lineTo(9, 9); ctx.moveTo(9, -9); ctx.lineTo(-9, 9); ctx.stroke(); }
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawStar(x, y, r, fill) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.45;
      ctx[i === 0 ? 'moveTo' : 'lineTo'](x + Math.cos(ang) * rad, y + Math.sin(ang) * rad);
    }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = '#a87e00'; ctx.lineWidth = 2; ctx.stroke();
  }

  function draw(state, screen, best) {
    const engine = state.engine;
    addDust(engine.impacts);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0e1420'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);

    // Sky.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop); sky.addColorStop(0.55, PALETTE.skyMid); sky.addColorStop(1, PALETTE.skyBot);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun, clouds, distant hills. The sun sits low on the right, clear of the HUD text.
    ctx.fillStyle = 'rgba(255,220,130,0.9)'; ctx.beginPath(); ctx.arc(1140, 185, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    for (const [cx, cy, w] of [[220, 110, 150], [700, 70, 190], [980, 150, 130]]) {
      ctx.beginPath(); ctx.ellipse(cx, cy, w / 2, 18, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(20,30,50,0.55)';
    ctx.beginPath(); ctx.moveTo(0, FIELD.groundY); ctx.quadraticCurveTo(320, 560, 640, FIELD.groundY);
    ctx.quadraticCurveTo(960, 580, 1280, FIELD.groundY); ctx.closePath(); ctx.fill();

    // Ground + pit.
    ctx.fillStyle = PALETTE.groundTop; ctx.fillRect(0, FIELD.groundY, 560, 8);
    ctx.fillRect(720, FIELD.groundY, 560, 8);
    ctx.fillStyle = PALETTE.ground; ctx.fillRect(0, FIELD.groundY + 8, 560, FIELD.height - FIELD.groundY);
    ctx.fillRect(720, FIELD.groundY + 8, 560, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.pit; ctx.fillRect(560, FIELD.groundY, 160, FIELD.height - FIELD.groundY);
    ctx.fillStyle = '#7d8aa0'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('THE PIT', 640, FIELD.groundY + 44);
    // Ground texture ticks.
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
    for (let x = 20; x < 1280; x += 46) {
      ctx.beginPath(); ctx.moveTo(x, FIELD.groundY + 18); ctx.lineTo(x + 14, FIELD.groundY + 18); ctx.stroke();
    }

    // Challenge markers.
    if (state.challenge === 'star') {
      const bob = Math.sin(engine.time * 2) * 6;
      drawStar(STAR.x, STAR.y + bob, STAR.r, PALETTE.star);
      ctx.fillStyle = PALETTE.star; ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText('REACH ME', STAR.x, STAR.y + 52);
    }
    if (state.challenge === 'flag') {
      ctx.strokeStyle = '#dfe6f2'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(FLAG.x, FLAG.y + 90); ctx.lineTo(FLAG.x, FLAG.y); ctx.stroke();
      ctx.fillStyle = PALETTE.flag;
      ctx.beginPath(); ctx.moveTo(FLAG.x, FLAG.y); ctx.lineTo(FLAG.x + 44, FLAG.y + 13); ctx.lineTo(FLAG.x, FLAG.y + 26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = PALETTE.text; ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'right'; ctx.fillText('FINISH', FLAG.x - 10, FLAG.y + 112);
    }

    // Ropes first (under bodies), coloured red when strained.
    for (const c of engine.constraints) {
      if (c.kind !== 'rope') continue;
      ctx.strokeStyle = c.strain > 0.25 ? '#ff6b5e' : PALETTE.rope;
      ctx.lineWidth = c.strain > 0.25 ? 3.5 : 2.5;
      ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.lineTo(c.b.x, c.b.y); ctx.stroke();
    }
    // Axle bars (car joints) as dark rods.
    for (const c of engine.constraints) {
      if (c.kind !== 'bar') continue;
      const sameBody = c.a.body === c.b.body;
      if (sameBody) continue;
      ctx.strokeStyle = '#222a38'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.lineTo(c.b.x, c.b.y); ctx.stroke();
    }
    for (const body of engine.bodies) drawBody(body, engine);

    // Drag line from the mouse to the grabbed particle.
    if (state.drag && state.drag.particle) {
      ctx.strokeStyle = 'rgba(79,195,247,0.8)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(state.drag.x, state.drag.y); ctx.lineTo(state.drag.particle.x, state.drag.particle.y); ctx.stroke();
      ctx.setLineDash([]);
    }
    // Ghost preview of the part about to be placed.
    if (state.ghost && screen === SCREEN_PLAY) {
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(state.ghost.x, state.ghost.y, 14, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Dust: fade and drift, then drop the dead ones.
    for (const d of dust) {
      ctx.globalAlpha = Math.max(0, d.life / d.max) * 0.7;
      ctx.fillStyle = '#d8c9a8';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const d of dust) { d.life -= 1 / 60; d.x += d.vx / 60; d.y += d.vy / 60; d.vy += 1; }
    dust = dust.filter((d) => d.life > 0);

    // Toolbar + HUD.
    const bar = drawToolbar(state);
    state.toolbarRect = bar;
    ctx.textAlign = 'right'; ctx.fillStyle = PALETTE.text; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`Parts ${engine.bodies.length}   •   Energy ${Math.round(engine.energy() / 1000)}`, FIELD.width - 16, 40);
    ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Gravity ${state.gravityOn ? 'ON' : 'OFF'}   •   Best ${best}   •   Sound ${state.soundOn ? 'ON' : 'OFF'}`, FIELD.width - 16, 62);
    // Challenge progress bar (below the toolbar hint line so nothing overlaps).
    if (state.challenge) {
      const ch = CHALLENGES.find((c) => c.id === state.challenge);
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.panel; roundRect(16, 122, 420, 54, 10); ctx.fill();
      ctx.fillStyle = PALETTE.accent; ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(`★ ${ch.label}`, 28, 144);
      ctx.fillStyle = PALETTE.muted; ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(ch.desc, 28, 162);
      ctx.fillStyle = '#232c40'; roundRect(300, 132, 120, 10, 5); ctx.fill();
      ctx.fillStyle = PALETTE.flag; roundRect(300, 132, 120 * Math.max(0, Math.min(1, state.progress || 0)), 10, 5); ctx.fill();
    }
    // Win banner.
    if (state.winText) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(16,22,36,0.9)'; roundRect(390, 250, 500, 110, 14); ctx.fill();
      ctx.strokeStyle = PALETTE.accent; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = PALETTE.accent; ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText('🏆 CHALLENGE COMPLETE!', 640, 292);
      ctx.fillStyle = PALETTE.text; ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(state.winText, 640, 326);
      ctx.fillStyle = PALETTE.muted; ctx.font = '13px system-ui, sans-serif';
      ctx.fillText('Press Enter for the next challenge, or keep building', 640, 348);
    }
    // Title / paused overlays.
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(10,14,24,0.62)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.accent; ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillText('TUMBLEYARD', 640, 240);
      ctx.fillStyle = PALETTE.text; ctx.font = '22px system-ui, sans-serif';
      ctx.fillText('A physics sandbox — build it, break it, build it better.', 640, 282);
      ctx.fillStyle = PALETTE.muted; ctx.font = '16px system-ui, sans-serif';
      ctx.fillText('Pick a part in the toolbar, click to place it, drag parts around.', 640, 316);
      ctx.fillText('Try a challenge: F1 Star tower · F2 Flag vehicle · F3 Knock the tower · F4 Bridge the gap', 640, 344);
      ctx.fillStyle = PALETTE.accent; ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText('Click or press Space to start building', 640, 400);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(10,14,24,0.55)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center'; ctx.fillStyle = PALETTE.text; ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.fillText('⏸ PAUSED', 640, 340);
      ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Space to resume', 640, 374);
    }
  }

  return { draw, resize };
}
