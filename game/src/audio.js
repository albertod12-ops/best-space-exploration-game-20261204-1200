// Sound: every beep is synthesised with WebAudio, no audio files, no network.
// The context starts on the first user gesture; headless runs stay silent.
export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.12;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type = 'sine', slideTo = null, when = 0) {
    if (!ensure() || ctx.state === 'suspended') return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(1, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Sound is garnish; a failure never breaks the game.
    }
  }

  return {
    unlock: ensure,
    scanTick: () => tone(880, 0.07, 'sine'),
    scanned: () => { tone(660, 0.12, 'sine'); tone(990, 0.18, 'sine', null, 0.1); },
    collected: () => { tone(523, 0.12, 'triangle'); tone(784, 0.14, 'triangle', null, 0.09); tone(1047, 0.22, 'triangle', null, 0.18); },
    docked: () => tone(220, 0.16, 'triangle', 180),
    hit: () => tone(140, 0.2, 'sawtooth', 60),
    alarm: () => { tone(440, 0.1, 'square'); tone(440, 0.1, 'square', null, 0.16); },
    complete: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', null, i * 0.12)); },
  };
}
