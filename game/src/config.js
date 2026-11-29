// Tumbleyard — tuning numbers, palette, tools and challenge definitions.
// Everything the rest of the game reads lives here so the feel of the yard
// can be retuned from one place.

const TY_W = 1280;          // yard width in pixels (canvas size)
const TY_H = 720;           // yard height in pixels
const TY_GROUND = 648;      // top of the yard floor
const TY_PIT = { x0: 884, x1: 1056, floor: 712 }; // gap in the floor
const TY_GRAV = 0.55;       // gravity added to vertical velocity each step
const TY_AIR = 0.995;       // velocity kept each step (air drag)
const TY_ITER = 40;         // constraint solver passes per step
const TY_STEPS = 2;         // physics steps per animation frame

// The golden star the tower challenge aims for, and the flag the car
// challenge drives to. Both are drawn by render.js from these spots.
const TY_STAR = { x: 640, y: 96, r: 26 };
const TY_FLAG = { x: 1196, y: TY_GROUND, pole: 118 };

const TY_PALETTE = {
  skyTop: '#8ec8ee',
  skyBottom: '#dceffb',
  sun: '#ffd94d',
  hillFar: '#9ccb8e',
  hillNear: '#7fb069',
  floor: '#8a6b4a',
  floorTop: '#a8835c',
  floorEdge: '#6b4f33',
  pit: '#3d2c1c',
  wood: '#b07a3e',
  woodDark: '#8a5c2a',
  woodLight: '#d29a5b',
  steel: '#7d8a99',
  steelDark: '#55606e',
  steelLight: '#aab6c4',
  rope: '#c9a86a',
  ropeHot: '#ff4d2e',
  ball: '#3c4450',
  ballShine: '#6b7686',
  red: '#d64541',
  redDark: '#a02c28',
  gold: '#f5b90d',
  ink: '#22303c',
  panel: 'rgba(20, 32, 44, 0.82)',
  panelEdge: 'rgba(255, 255, 255, 0.25)',
};

// The eight tools on the toolbar, in toolbar order. `key` is the keyboard
// shortcut, `label` is what the toolbar button shows.
const TY_TOOLS = [
  { id: 'block', key: '1', label: 'Block', hint: 'wooden block — stack it' },
  { id: 'beam', key: '2', label: 'Beam', hint: 'long beam — bridge gaps' },
  { id: 'wheel', key: '3', label: 'Wheel', hint: 'wheel — rolls, bolts onto blocks' },
  { id: 'ball', key: '4', label: 'Ball', hint: 'heavy ball — wrecking ball' },
  { id: 'ramp', key: '5', label: 'Ramp', hint: 'steel ramp — launch things' },
  { id: 'rope', key: '6', label: 'Rope', hint: 'click two parts to tie them' },
  { id: 'grab', key: '7', label: 'Grab', hint: 'drag any part around' },
  { id: 'erase', key: '8', label: 'Erase', hint: 'click a part to remove it' },
  { id: 'tramp', key: '9', label: 'Trampoline', hint: 'bouncy pad — launch things sky-high' },
];

// The four challenges, in the order Enter cycles through them.
const TY_CHALLENGES = [
  {
    id: 'star',
    code: 'F1',
    name: 'Reach the Star',
    hint: 'Build a tower tall enough to touch the golden star.',
  },
  {
    id: 'flag',
    code: 'F2',
    name: 'Reach the Flag',
    hint: 'Build a rolling vehicle and drive it to the flag.',
  },
  {
    id: 'topple',
    code: 'F3',
    name: 'Knock the Tower',
    hint: 'Topple the red tower with wrecking balls.',
  },
  {
    id: 'bridge',
    code: 'F4',
    name: 'Bridge the Gap',
    hint: 'Span the pit so a wheel can roll across it.',
  },
];
