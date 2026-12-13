// audio.js — procedural WebAudio sound effects and a quiet desert music
// loop. No audio files: every sound is synthesized. Starts on first input.

let ctx = null;
let master = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

// A slow hijaz-flavoured pluck pattern (D, Eb, F#, G, A, Bb, C).
const SCALE = [146.83, 155.56, 185.0, 196.0, 220.0, 233.08, 261.63, 293.66];
const MELODY = [0, 2, 4, 3, 2, 1, 2, -1, 0, 2, 4, 7, 4, 3, 2, -1, 4, 2, 0, 2, 7, 4, 3, 2];

export function initAudio() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startMusic();
  } catch (err) {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  gain.gain.setValueAtTime(vol || 0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(gain).connect(master);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq) {
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq || 1200;
  const gain = ctx.createGain();
  gain.gain.value = vol || 0.2;
  src.connect(filter).connect(gain).connect(master);
  src.start();
}

export const sfx = {
  select() { tone(660, 0.07, "triangle", 0.12); },
  move() { noiseBurst(0.12, 0.08, 500); },
  hit() { noiseBurst(0.16, 0.28, 900); tone(140, 0.14, "square", 0.1, 70); },
  crit() { noiseBurst(0.22, 0.34, 1600); tone(880, 0.2, "sawtooth", 0.12, 220); },
  miss() { noiseBurst(0.18, 0.12, 2400); },
  heal() { tone(523, 0.18, "sine", 0.14); setTimeout(() => tone(784, 0.22, "sine", 0.14), 90); },
  buff() { tone(392, 0.2, "triangle", 0.14); setTimeout(() => tone(587, 0.24, "triangle", 0.12), 80); },
  storm() { noiseBurst(0.4, 0.22, 700); tone(196, 0.35, "sawtooth", 0.08, 98); },
  relic() { [659, 880, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.26, "sine", 0.15), i * 110)); },
  death() { tone(220, 0.4, "triangle", 0.18, 55); },
  levelUp() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, "triangle", 0.15), i * 95)); },
  victory() { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.34, "triangle", 0.16), i * 140)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, "triangle", 0.15), i * 170)); },
  turn() { tone(440, 0.09, "triangle", 0.1); },
  error() { tone(160, 0.14, "square", 0.08); },
};

function startMusic() {
  if (!ctx || musicTimer) return;
  const playStep = () => {
    if (!muted) {
      const note = MELODY[musicStep % MELODY.length];
      if (note >= 0) tone(SCALE[note], 0.55, "triangle", 0.055);
      if (musicStep % 8 === 0) tone(SCALE[0] / 2, 1.6, "sine", 0.07);
      if (musicStep % 4 === 2) noiseBurst(0.05, 0.025, 4000);
    }
    musicStep++;
  };
  playStep();
  musicTimer = setInterval(playStep, 430);
}
