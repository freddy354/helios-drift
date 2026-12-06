// HELIOS DRIFT — shots.js
// One job: the deterministic screenshot mode. ?shot=title|explore|
// scan|summary&seed=1 stages a fixed scene with no user input, so a
// screenshot is a real render of the game in a known state. The scene
// is frozen at a fixed clock, so the same URL always paints the same
// frame.

import { CONFIG } from './config.js';

export const SHOT_NAMES = ['title', 'explore', 'scan', 'summary'];

// Read ?shot=...&seed=... from the page URL. Returns null when the
// page is opened without a shot query (normal play).
export function readShotQuery() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!SHOT_NAMES.includes(shot)) return null;
  const seed = Number.parseInt(params.get('seed') || '1', 10);
  return { shot, seed: Number.isFinite(seed) ? seed : 1 };
}

function centreCameraOn(state, x, y) {
  state.camera.x = Math.max(0, Math.min(state.world.width - CONFIG.viewWidth, x - CONFIG.viewWidth / 2));
  state.camera.y = Math.max(0, Math.min(state.world.height - CONFIG.viewHeight, y - CONFIG.viewHeight / 2));
}

function ringedPlanet(world) {
  return world.planets.find((p) => p.ringed) || world.planets[0];
}

// Stage one of the four scenes. Mutates the state in place and freezes
// the simulation so the frame stays exactly as staged.
export function applyShot(state, shotName) {
  const player = state.player;
  const world = state.world;
  const planet = ringedPlanet(world);
  state.shot = shotName;
  state.frozen = true;
  state.frozenTime = 3.0; // fixed clock: identical frame every run

  if (shotName === 'title') {
    state.mode = 'title';
    player.x = planet.x + planet.radius + 180;
    player.y = planet.y - 60;
    player.angle = -Math.PI * 0.75;
    centreCameraOn(state, planet.x, planet.y);
    state.log = [
      'SECTOR CHARTED — 4 planets, 3 wrecks, 3 anomalies',
      'Ancient Jump Gate detected in the far corner',
    ];
    return;
  }

  if (shotName === 'explore') {
    state.mode = 'play';
    player.x = planet.x + planet.radius + 150;
    player.y = planet.y + 40;
    player.vx = 60;
    player.vy = -20;
    player.angle = -0.4;
    player.thrusting = true;
    player.fuel = 82;
    player.hull = 91;
    player.cores = 1;
    player.scrap = 24;
    planet.charted = true;
    centreCameraOn(state, player.x, player.y);
    state.log = [
      'SIGNAL CORE 1/4 found at Veyra',
      'SCRAP salvaged at Survey skiff wreck — +12 Scrap',
      'FUEL CELL salvaged at Kethos — Fuel +30',
      'Gravity slingshot off Veyra — saved fuel!',
    ];
    state.particles.push({
      x: player.x - 14, y: player.y + 10, vx: -60, vy: 40,
      life: 0.4, maxLife: 0.4, size: 4, color: '#ff9a3c',
    });
    return;
  }

  if (shotName === 'scan') {
    state.mode = 'play';
    const wreck = world.derelicts[0];
    wreck.charted = true;
    player.x = wreck.x - 190;
    player.y = wreck.y + 60;
    player.angle = 0.15;
    player.fuel = 64;
    player.hull = 88;
    player.cores = 2;
    player.scrap = 31;
    centreCameraOn(state, (player.x + wreck.x) / 2, (player.y + wreck.y) / 2);
    state.scan = { target: wreck, progress: 0.55 };
    state.pulses.push({
      x: player.x, y: player.y, radius: 190, maxRadius: 420, speed: 520, alpha: 0.9,
    });
    state.nearestTarget = wreck;
    state.log = [
      'SIGNAL CORE 2/4 found at ISS Kestrel wreck',
      'SCANNING ISS Kestrel wreck… 55%',
      'Pulsar radiation ahead — keep clear',
      'SCRAP salvaged at Tarnak — +9 Scrap',
    ];
    return;
  }

  // summary: the mission-complete screen over the live sector.
  state.mode = 'win';
  world.gate.active = true;
  player.x = world.gate.x - 260;
  player.y = world.gate.y + 120;
  player.angle = -0.5;
  player.cores = 4;
  player.scrap = 37;
  player.fuel = 41;
  player.hull = 78;
  player.distance = 12480;
  state.time = 187;
  state.score = 4 * 1000 + 37 * 10 + 41 * 5 + 78 * 2;
  centreCameraOn(state, world.gate.x, world.gate.y);
  state.log = [
    'SIGNAL CORE 4/4 found at Ghost beacon',
    'JUMP GATE ONLINE! Fly to the gate!',
    'Warp jump complete — HELIOS-9 is home',
    'SCRAP salvaged at Freighter husk — +14 Scrap',
  ];
}
