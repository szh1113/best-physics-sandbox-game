// Sound: tiny synthesized thuds and clicks through WebAudio — no audio files.
// Created lazily on the first user gesture so browsers allow it.
export function createSound() {
  let ctx = null;
  let enabled = true;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function thud(strength) {
    if (!enabled) return;
    const ac = ensure(); if (!ac) return;
    const dur = 0.09 + strength * 0.08;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140 + strength * 40, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(55, ac.currentTime + dur);
    gain.gain.setValueAtTime(0.12 + strength * 0.25, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(gain); gain.connect(ac.destination);
    osc.start(); osc.stop(ac.currentTime + dur);
  }
  function click() {
    if (!enabled) return;
    const ac = ensure(); if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'square'; osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.06, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.06);
    osc.connect(gain); gain.connect(ac.destination);
    osc.start(); osc.stop(ac.currentTime + 0.06);
  }
  function fanfare() {
    if (!enabled) return;
    const ac = ensure(); if (!ac) return;
    [523, 659, 784, 1047].forEach((f, i) => {
      const osc = ac.createOscillator(); const gain = ac.createGain();
      osc.type = 'triangle'; osc.frequency.value = f;
      const t = ac.currentTime + i * 0.11;
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(t); osc.stop(t + 0.35);
    });
  }
  return {
    thud, click, fanfare,
    toggle() { enabled = !enabled; return enabled; },
    get on() { return enabled; },
  };
}
