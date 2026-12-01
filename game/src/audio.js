// EMBERFALL sound: every noise is generated with WebAudio — no audio files.
// One job: bleeps, thuds, growls and the wind, all synthesized on the spot.

export function makeAudio() {
  return { ctx: null, master: null, muted: false, windTimer: 0 };
}

function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.35;
    audio.master.connect(audio.ctx.destination);
  } catch {
    return null;
  }
  return audio.ctx;
}

// Call from any real user gesture so the browser unlocks sound.
export function unlockAudio(audio) {
  const ctx = ensureCtx(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(audio, freq, dur, type, vol, slideTo = null, delay = 0) {
  if (audio.muted) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(audio, dur, vol, lowpass = 1200) {
  if (audio.muted) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  src.start();
}

export const sfx = {
  swing(audio) { tone(audio, 320, 0.09, 'triangle', 0.22, 140); },
  hit(audio) { noiseBurst(audio, 0.09, 0.5, 900); tone(audio, 180, 0.08, 'square', 0.16, 70); },
  hurt(audio) { tone(audio, 140, 0.22, 'sawtooth', 0.28, 60); },
  chop(audio) { noiseBurst(audio, 0.07, 0.45, 1600); tone(audio, 220, 0.06, 'square', 0.12, 110); },
  pickup(audio) { tone(audio, 660, 0.09, 'sine', 0.25, 990); },
  craft(audio) { tone(audio, 440, 0.1, 'triangle', 0.22, 660); tone(audio, 660, 0.12, 'triangle', 0.18, 880, 0.09); },
  eat(audio) { tone(audio, 300, 0.1, 'sine', 0.22, 420); tone(audio, 380, 0.08, 'sine', 0.16, 500, 0.1); },
  drink(audio) { tone(audio, 500, 0.12, 'sine', 0.2, 300); },
  build(audio) { noiseBurst(audio, 0.12, 0.4, 700); tone(audio, 180, 0.14, 'triangle', 0.2, 120); },
  growl(audio) { tone(audio, 90, 0.5, 'sawtooth', 0.2, 55); tone(audio, 70, 0.5, 'square', 0.1, 45, 0.05); },
  wolfDie(audio) { tone(audio, 300, 0.3, 'sawtooth', 0.18, 60); },
  win(audio) { [523, 659, 784, 1047].forEach((f, i) => tone(audio, f, 0.35, 'triangle', 0.22, null, i * 0.13)); },
  lose(audio) { [392, 330, 262, 196].forEach((f, i) => tone(audio, f, 0.4, 'sawtooth', 0.14, null, i * 0.16)); },
  dawn(audio) { tone(audio, 523, 0.25, 'sine', 0.18, 784); },
  night(audio) { tone(audio, 220, 0.5, 'sine', 0.12, 110); },
};

// Occasional wind gusts while playing; call once a frame with dt.
export function updateAmbient(audio, dt, weather) {
  if (audio.muted || !audio.ctx) return;
  audio.windTimer -= dt;
  if (audio.windTimer <= 0) {
    audio.windTimer = 6 + Math.random() * 9;
    if (weather !== 'clear') noiseBurst(audio, 1.4, weather === 'rain' ? 0.12 : 0.07, 500);
  }
}
