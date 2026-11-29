// Tumbleyard tuning: every number and colour lives here, in one place.
// The logical playfield is 1280x720; the renderer scales it to the window.
export const FIELD = { width: 1280, height: 720, groundY: 648 };
export const STEP = 1 / 60;
export const GRAVITY = 1500; // px/s^2 — chunky, readable motion on screen
export const MAX_PARTICLES = 420;
export const MAX_BODIES = 90;

export const PART_DEFS = {
  block: { label: 'Block', key: '1', w: 64, h: 64, color: '#c98a3d', hint: 'Wooden block — stack it' },
  beam:  { label: 'Beam',  key: '2', w: 110, h: 26, color: '#8a6a3f', hint: 'Long beam — bridge gaps' },
  wheel: { label: 'Wheel', key: '3', r: 26, color: '#2f3542', hint: 'Wheel — roll it, bolt it on' },
  ball:  { label: 'Ball',  key: '4', r: 20, color: '#e5534b', hint: 'Heavy ball — wrecking ball' },
  ramp:  { label: 'Ramp',  key: '5', w: 120, h: 14, color: '#4f7fa8', hint: 'Steel ramp — launch things' },
  rope:  { label: 'Rope',  key: '6', color: '#d8c690', hint: 'Rope — click two parts to tie them' },
  grab:  { label: 'Grab',  key: '7', color: '#4fc3f7', hint: 'Grab and drag any part' },
  erase: { label: 'Erase', key: '8', color: '#ff7a7a', hint: 'Click a part to remove it' },
};

export const CHALLENGES = [
  { id: 'star',   label: 'Reach the Star',   key: 'F1', desc: 'Build a tower tall enough to touch the golden star.' },
  { id: 'flag',   label: 'Reach the Flag',   key: 'F2', desc: 'Build a rolling vehicle and drive it to the flag.' },
  { id: 'knock',  label: 'Knock the Tower',  key: 'F3', desc: 'Topple the red tower with balls — fewest balls wins.' },
  { id: 'bridge', label: 'Bridge the Gap',   key: 'F4', desc: 'Span the pit so a wheel can roll across.' },
];

export const PALETTE = {
  skyTop: '#1d2b45', skyMid: '#2c4266', skyBot: '#3d5a80',
  ground: '#3a2f26', groundTop: '#5a4632', pit: '#141a26',
  panel: 'rgba(16,22,36,0.88)', panelEdge: '#4a5a78',
  text: '#eef1f5', muted: '#9aa7bd', accent: '#f2c94c',
  star: '#ffd94d', flag: '#37d67a', wood: '#c98a3d', woodDark: '#8a5a24',
  metal: '#7d8aa0', rubber: '#2f3542', rope: '#d8c690', ball: '#e5534b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'tumbleyard.best';
