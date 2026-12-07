// WebAudio sound synthesis — kick thump, referee whistle, crowd cheer.
// No audio files: every sound is generated. AudioContext starts lazily on
// the first user gesture so the game never blocks on autoplay policy.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    cheerUntil: 0,
  };

  function ensureContext() {
    if (!audio.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        audio.ctx = new AC();
      } catch {
        audio.ctx = null;
      }
    }
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
    return audio.ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ctx = ensureContext();
    if (!ctx || audio.muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  function noise(dur, gain, filterFreq) {
    const ctx = ensureContext();
    if (!ctx || audio.muted) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start();
  }

  return {
    audio,
    unlock() {
      ensureContext();
    },
    toggleMute() {
      audio.muted = !audio.muted;
      return audio.muted;
    },
    kick(power = 0.5) {
      tone(120, 0.12, 'sine', 0.25 + power * 0.35, 55);
      noise(0.06, 0.12, 900);
    },
    pass() {
      tone(220, 0.07, 'triangle', 0.12, 160);
    },
    whistle(times = 1) {
      for (let i = 0; i < times; i++) {
        setTimeout(() => tone(2350, 0.28, 'square', 0.08), i * 340);
      }
    },
    cheer() {
      noise(1.6, 0.3, 1100);
      noise(1.2, 0.18, 2400);
    },
    click() {
      tone(660, 0.05, 'triangle', 0.1);
    },
    fullTime() {
      tone(2350, 0.3, 'square', 0.08);
      setTimeout(() => tone(2350, 0.3, 'square', 0.08), 380);
      setTimeout(() => tone(2350, 0.7, 'square', 0.09), 760);
    },
  };
}
