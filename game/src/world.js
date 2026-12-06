// HELIOS DRIFT — world.js
// Deterministic sector generator. One job: turn a seed into the same
// sector every time — planets, asteroid belt, derelicts, anomalies,
// the Ancient Jump Gate and the pulsar — plus the starfield and nebulae
// the renderer paints behind it all.
//
// mulberry32 is a tiny seeded PRNG; the same seed always yields the
// same layout, which is what makes the screenshot mode reproducible.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PLANET_NAMES = ['Veyra', 'Kethos', 'Ilyndor', 'Tarnak'];
const PLANET_COLORS = ['#c96b3a', '#4d8fd1', '#7fb069', '#b06ba8'];
const DERELICT_NAMES = ['ISS Kestrel wreck', 'Survey skiff wreck', 'Freighter husk'];
const ANOMALY_NAMES = ['Signal anomaly', 'Quantum shimmer', 'Ghost beacon'];

// Reward plan: exactly 4 Signal Cores are hidden among the scannable
// objects (planets, derelicts, anomalies). The rest hold Fuel Cells or
// Scrap, so every scan is worth doing.
function assignRewards(rand, targets) {
  const shuffled = [...targets];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  shuffled.forEach((target, index) => {
    if (index < 4) target.reward = 'core';
    else if (index % 3 === 1) target.reward = 'fuel';
    else target.reward = 'scrap';
  });
}

export function generateSector(seed, worldWidth, worldHeight) {
  const rand = mulberry32(seed);
  const pick = (min, max) => min + rand() * (max - min);

  // Planets: spread across the sector, one of them ringed.
  const planets = [];
  const planetSpots = [
    { x: 0.22, y: 0.30 },
    { x: 0.62, y: 0.20 },
    { x: 0.80, y: 0.62 },
    { x: 0.35, y: 0.74 },
  ];
  const ringedIndex = Math.floor(rand() * planetSpots.length);
  planetSpots.forEach((spot, i) => {
    planets.push({
      kind: 'planet',
      name: PLANET_NAMES[i],
      x: spot.x * worldWidth + pick(-90, 90),
      y: spot.y * worldHeight + pick(-70, 70),
      radius: pick(72, 110),
      color: PLANET_COLORS[i],
      ringed: i === ringedIndex,
      gravity: pick(9000, 14000),
      scanned: false,
      charted: false,
      reward: null,
    });
  });

  // Derelict wrecks: silent hulks worth scanning.
  const derelicts = DERELICT_NAMES.map((name, i) => ({
    kind: 'derelict',
    name,
    x: pick(0.12, 0.88) * worldWidth,
    y: pick(0.12, 0.88) * worldHeight,
    radius: 26,
    scanned: false,
    charted: false,
    reward: null,
  }));

  // Anomalies: strange readings that hide something.
  const anomalies = ANOMALY_NAMES.map((name, i) => ({
    kind: 'anomaly',
    name,
    x: pick(0.1, 0.9) * worldWidth,
    y: pick(0.1, 0.9) * worldHeight,
    radius: 20,
    scanned: false,
    charted: false,
    reward: null,
  }));

  assignRewards(rand, [...planets, ...derelicts, ...anomalies]);

  // Asteroid belt: a ring of rocks orbiting a barycentre.
  const belt = {
    cx: worldWidth * 0.55,
    cy: worldHeight * 0.5,
    inner: 300,
    outer: 560,
    rocks: [],
  };
  for (let i = 0; i < 46; i++) {
    const angle = rand() * Math.PI * 2;
    const orbit = pick(belt.inner, belt.outer);
    belt.rocks.push({
      x: belt.cx + Math.cos(angle) * orbit,
      y: belt.cy + Math.sin(angle) * orbit,
      radius: pick(8, 22),
      angle,
      orbit,
      speed: pick(0.02, 0.07) * (rand() < 0.5 ? 1 : -1),
      spin: pick(-0.6, 0.6),
      seed: rand() * Math.PI * 2,
    });
  }

  // The Ancient Jump Gate, far corner of the sector.
  const gate = {
    kind: 'gate',
    name: 'Ancient Jump Gate',
    x: worldWidth * 0.9,
    y: worldHeight * 0.16,
    radius: 78,
    active: false,
  };

  // The pulsar: a flashing hazard near the middle.
  const pulsar = {
    kind: 'pulsar',
    name: 'Pulsar VEX-7',
    x: worldWidth * 0.48,
    y: worldHeight * 0.42,
    radius: 120,
    flareRadius: 260,
  };

  // Background: three parallax star layers and soft nebula blobs,
  // all fixed to the world so the camera drift feels deep.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [90, 60, 34][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rand() * worldWidth,
        y: rand() * worldHeight,
        layer,
        size: pick(0.6, 1.8) + layer * 0.5,
        twinkle: pick(0, Math.PI * 2),
      });
    }
  }
  const nebulae = [];
  const nebulaColors = ['A', 'B', 'C'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rand() * worldWidth,
      y: rand() * worldHeight,
      radius: pick(260, 520),
      color: nebulaColors[i % 3],
    });
  }

  return {
    seed,
    width: worldWidth,
    height: worldHeight,
    planets,
    derelicts,
    anomalies,
    belt,
    gate,
    pulsar,
    stars,
    nebulae,
  };
}

// All scannable targets in one list, for the scanner and the radar.
export function scannables(world) {
  return [...world.planets, ...world.derelicts, ...world.anomalies];
}
