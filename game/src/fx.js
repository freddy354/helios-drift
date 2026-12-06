// HELIOS DRIFT — fx.js
// One job: juice. Thruster and explosion particles, plus procedural
// WebAudio sound effects (thruster hum, sonar ping, pickup chime,
// alarm). No audio files: every sound is synthesized. Audio starts
// only after the first user gesture.

export function createParticles() {
  return [];
}

export function spawnThruster(particles, x, y, angle, boosting) {
  const spread = 0.5;
  const dir = angle + Math.PI; // exhaust trails behind the nose
  particles.push({
    x,
    y,
    vx: Math.cos(dir + (Math.random() - 0.5) * spread) * (boosting ? 190 : 130),
    vy: Math.sin(dir + (Math.random() - 0.5) * spread) * (boosting ? 190 : 130),
    life: 0.45,
    maxLife: 0.45,
    size: boosting ? 5 : 3.5,
    color: boosting ? '#ffd94d' : '#ff9a3c',
  });
}

export function spawnExplosion(particles, x, y) {
  for (let i = 0; i < 42; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 260;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.7 + Math.random() * 0.6,
      maxLife: 1.3,
      size: 2 + Math.random() * 4,
      color: ['#ff9a3c', '#ffd94d', '#ff5d5d', '#ffffff'][i % 4],
    });
  }
}

export function spawnSparkle(particles, x, y, color) {
  for (let i = 0; i < 14; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 90;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.5 + Math.random() * 0.4,
      maxLife: 0.9,
      size: 2 + Math.random() * 2.5,
      color,
    });
  }
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 1.6 * dt;
    p.vy *= 1 - 1.6 * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

// ---- Procedural sound ----

export function createAudio() {
  return { ctx: null, thrusterGain: null, thrusterOsc: null, muted: false };
}

function ensureAudio(audio) {
  if (audio.ctx) return audio.ctx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  audio.ctx = new Ctx();
  // Looping thruster hum, gain kept at zero until thrusting.
  audio.thrusterOsc = audio.ctx.createOscillator();
  audio.thrusterOsc.type = 'sawtooth';
  audio.thrusterOsc.frequency.value = 52;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  audio.thrusterGain = audio.ctx.createGain();
  audio.thrusterGain.gain.value = 0;
  audio.thrusterOsc.connect(filter).connect(audio.thrusterGain).connect(audio.ctx.destination);
  audio.thrusterOsc.start();
  return audio.ctx;
}

// Call from a user gesture (Enter / click) so the browser allows audio.
export function unlockAudio(audio) {
  const ctx = ensureAudio(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function setThruster(audio, on, boosting) {
  if (!audio.ctx || !audio.thrusterGain) return;
  const target = on ? (boosting ? 0.09 : 0.05) : 0;
  audio.thrusterGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
  audio.thrusterOsc.frequency.setTargetAtTime(boosting ? 78 : 52, audio.ctx.currentTime, 0.1);
}

function blip(audio, freqStart, freqEnd, duration, type, volume) {
  const ctx = ensureAudio(audio);
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), ctx.currentTime + duration);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration + 0.02);
}

export function playSonar(audio) {
  blip(audio, 880, 440, 0.5, 'sine', 0.16);
  blip(audio, 1320, 660, 0.35, 'sine', 0.08);
}

export function playPickup(audio) {
  blip(audio, 523, 523, 0.09, 'triangle', 0.14);
  setTimeout(() => blip(audio, 784, 784, 0.12, 'triangle', 0.14), 90);
  setTimeout(() => blip(audio, 1046, 1046, 0.18, 'triangle', 0.14), 180);
}

export function playAlarm(audio) {
  blip(audio, 220, 180, 0.3, 'square', 0.07);
}

export function playWarp(audio) {
  blip(audio, 200, 2400, 0.9, 'sine', 0.18);
}
