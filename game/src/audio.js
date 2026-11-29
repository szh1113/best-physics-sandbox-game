// Tumbleyard — synthesized sound. WebAudio only, no audio files: every
// sound is built from oscillators at the moment it plays. The audio context
// is created lazily on the first user gesture, so the page never needs a
// permission prompt before the player touches it.

let tyAudioCtx = null;
let tySoundOn = true;

function tyEnsureAudio() {
  if (tyAudioCtx) {
    if (tyAudioCtx.state === 'suspended') tyAudioCtx.resume();
    return tyAudioCtx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  tyAudioCtx = new AC();
  return tyAudioCtx;
}

function tySetSound(on) {
  tySoundOn = !!on;
}

// A low thud for impacts. `strength` 0..1 scales the volume and drops the
// pitch: a gentle tap is a soft knock, a wrecking ball is a deep boom.
function tyThud(strength) {
  if (!tySoundOn) return;
  const ctx = tyEnsureAudio();
  if (!ctx) return;
  const s = Math.max(0.05, Math.min(1, strength));
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150 - s * 70, now);
  osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.25 + s * 0.5, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.24);
  // A little filtered noise on top sells the "wood hitting wood" texture.
  const noiseLen = Math.floor(ctx.sampleRate * 0.05);
  const buf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < noiseLen; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / noiseLen);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const ng = ctx.createGain();
  ng.gain.value = s * 0.22;
  src.connect(filter);
  filter.connect(ng);
  ng.connect(ctx.destination);
  src.start(now);
}

// A short click for placing a part or switching a tool.
function tyClick() {
  if (!tySoundOn) return;
  const ctx = tyEnsureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(880, now);
  osc.frequency.setValueAtTime(660, now + 0.03);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.08);
}

// A rising arpeggio for finishing a challenge: four bright notes.
function tyFanfare() {
  if (!tySoundOn) return;
  const ctx = tyEnsureAudio();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    const now = ctx.currentTime + i * 0.11;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  });
}
