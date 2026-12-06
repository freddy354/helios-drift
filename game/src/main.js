// HELIOS DRIFT — main.js
// Boot, state machine and the 60 Hz loop. One job: orchestrate the
// other modules — title / play / paused / win / loss, camera follow,
// collisions, win and loss checks — and hand each frame to render.js.
//
// State machine: title -> play -> win | loss, with paused inside play.
// Enter or click starts from the title and restarts from a summary.

import { CONFIG } from './config.js';
import { generateSector, scannables } from './world.js';
import { createPlayer, updatePlayer, hitAsteroid, pulsarEffect, tryRepair } from './player.js';
import { startScan, updateScan, nearestScannable } from './scanner.js';
import { createInput, attachInput, clearEdgeInput } from './input.js';
import { render } from './render.js';
import {
  createParticles, updateParticles, spawnThruster, spawnExplosion, spawnSparkle,
  createAudio, unlockAudio, setThruster, playSonar, playPickup, playAlarm, playWarp,
} from './fx.js';
import { readShotQuery, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function readSeed() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number.parseInt(params.get('seed') || '', 10);
  if (Number.isFinite(seed)) return seed;
  return Math.floor(Math.random() * 1000000) + 1;
}

function createState(seed) {
  const world = generateSector(seed, CONFIG.worldWidth, CONFIG.worldHeight);
  const player = createPlayer(320, CONFIG.worldHeight * 0.55);
  return {
    mode: 'title', // title | play | paused | win | loss
    loseReason: null,
    world,
    player,
    camera: { x: 0, y: 0 },
    log: [],
    scan: null,
    pulses: [],
    particles: createParticles(),
    nearestTarget: null,
    time: 0, // mission elapsed (play only)
    animTime: 0, // always advances: drives title drift, twinkle, blink
    score: 0,
    shot: null,
    frozen: false,
    frozenTime: 0,
    alarmAt: 0,
    audio: createAudio(),
  };
}

function addLog(state, line) {
  state.log.push(line);
  if (state.log.length > 6) state.log.shift();
}

function computeScore(state) {
  const p = state.player;
  return (
    p.cores * CONFIG.scorePerCore +
    p.scrap * CONFIG.scorePerScrap +
    Math.ceil(p.fuel) * CONFIG.scorePerFuelLeft +
    Math.ceil(p.hull) * CONFIG.scorePerHullLeft
  );
}

function startGame(state) {
  state.mode = 'play';
  unlockAudio(state.audio);
  addLog(state, 'HELIOS-9 launched — find 4 SIGNAL CORES');
  addLog(state, 'SECTOR CHARTED — 4 planets, 3 wrecks, 3 anomalies');
}

function endGame(state, won, reason) {
  state.mode = won ? 'win' : 'loss';
  state.loseReason = reason || null;
  state.score = computeScore(state);
  setThruster(state.audio, false, false);
  if (won) {
    playWarp(state.audio);
    spawnSparkle(state.particles, state.player.x, state.player.y, '#7fe3ff');
    addLog(state, 'Warp jump complete — HELIOS-9 is home');
  } else {
    spawnExplosion(state.particles, state.player.x, state.player.y);
    addLog(state, reason === 'fuel' ? 'FUEL DEPLETED — HELIOS-9 is stranded' : 'HULL DESTROYED — HELIOS-9 is lost');
  }
}

function restart(state) {
  const fresh = createState(readSeed());
  Object.assign(state, fresh);
  state.input = input; // keep the same input listeners
  startGame(state);
}

// ---- per-frame update ----

function update(state, input, dt) {
  const player = state.player;
  const world = state.world;
  state.animTime += dt;

  // Asteroid belt keeps orbiting even on the title screen.
  for (const rock of world.belt.rocks) {
    rock.angle += rock.speed * dt;
    rock.x = world.belt.cx + Math.cos(rock.angle) * rock.orbit;
    rock.y = world.belt.cy + Math.sin(rock.angle) * rock.orbit;
  }

  if (state.mode === 'title') {
    // Slow cinematic drift around the ringed planet behind the title.
    const planet = world.planets.find((p) => p.ringed) || world.planets[0];
    state.camera.x = Math.max(0, Math.min(world.width - CONFIG.viewWidth,
      planet.x - CONFIG.viewWidth / 2 + Math.sin(state.animTime * 0.08) * 160));
    state.camera.y = Math.max(0, Math.min(world.height - CONFIG.viewHeight,
      planet.y - CONFIG.viewHeight / 2 + Math.cos(state.animTime * 0.06) * 90));
    player.x = planet.x + planet.radius + 180;
    player.y = planet.y - 60 + Math.sin(state.animTime * 0.4) * 8;
    player.angle = -Math.PI * 0.75;
    return;
  }

  if (state.mode !== 'play') return;

  state.time += dt;

  // Thrust, gravity slingshot, fuel.
  updatePlayer(player, input, world, dt, state.time);
  if (player.thrusting) {
    const backX = player.x - Math.cos(player.angle) * 16;
    const backY = player.y - Math.sin(player.angle) * 16;
    spawnThruster(state.particles, backX, backY, player.angle, player.boosting);
  }
  setThruster(state.audio, player.thrusting, player.boosting);

  // Asteroid collisions.
  for (const rock of world.belt.rocks) {
    const dist = Math.hypot(rock.x - player.x, rock.y - player.y);
    if (dist < rock.radius + CONFIG.shipRadius) {
      if (hitAsteroid(player, rock, state.time)) {
        addLog(state, `ASTEROID IMPACT — Hull -${CONFIG.asteroidHitDamage} (${Math.ceil(player.hull)} left)`);
        spawnExplosion(state.particles, player.x, player.y);
        playAlarm(state.audio);
      }
    }
  }

  // Pulsar radiation.
  if (pulsarEffect(player, world.pulsar, dt)) {
    if (state.time - state.alarmAt > 1.2) {
      state.alarmAt = state.time;
      addLog(state, 'PULSAR RADIATION — Hull falling, get clear!');
      playAlarm(state.audio);
    }
  }
  if (player.hull < 30 && state.time - state.alarmAt > 2.5) {
    state.alarmAt = state.time;
    playAlarm(state.audio);
  }

  // Scan.
  state.nearestTarget = nearestScannable(player, world);
  if (input.scanPressed) {
    if (startScan(state)) {
      playSonar(state.audio);
      addLog(state, `SCANNING ${state.scan.target.name.toUpperCase()}…`);
    } else if (state.nearestTarget) {
      // already scanning
    } else {
      addLog(state, 'NO SCANNABLE TARGET IN RANGE — fly closer');
    }
  }
  const scanLine = updateScan(state, dt);
  if (scanLine) {
    addLog(state, scanLine);
    playPickup(state.audio);
    const target = state.pulses.length ? state.pulses[state.pulses.length - 1] : null;
    if (target) spawnSparkle(state.particles, target.x, target.y, '#ffd94d');
  }

  // Repair.
  if (input.repairPressed) {
    addLog(state, tryRepair(player));
    playPickup(state.audio);
  }

  // Sonar pulses expand and fade.
  for (let i = state.pulses.length - 1; i >= 0; i--) {
    const pulse = state.pulses[i];
    pulse.radius += pulse.speed * dt;
    pulse.alpha = Math.max(0, 1 - pulse.radius / pulse.maxRadius);
    if (pulse.radius >= pulse.maxRadius) state.pulses.splice(i, 1);
  }

  // Win: gate is online and the ship flies into it.
  if (world.gate.active) {
    const dist = Math.hypot(world.gate.x - player.x, world.gate.y - player.y);
    if (dist < CONFIG.gateEnterRadius) {
      endGame(state, true);
      return;
    }
  }

  // Loss: out of fuel or hull.
  if (player.fuel <= 0) {
    endGame(state, false, 'fuel');
    return;
  }
  if (player.hull <= 0) {
    endGame(state, false, 'hull');
    return;
  }

  // Camera follows the ship, clamped to the sector.
  const targetX = player.x - CONFIG.viewWidth / 2;
  const targetY = player.y - CONFIG.viewHeight / 2;
  const ease = 1 - Math.pow(0.001, dt); // smooth follow
  state.camera.x += (Math.max(0, Math.min(world.width - CONFIG.viewWidth, targetX)) - state.camera.x) * ease;
  state.camera.y += (Math.max(0, Math.min(world.height - CONFIG.viewHeight, targetY)) - state.camera.y) * ease;
}

// ---- boot ----

const input = createInput();
const state = createState(readSeed());
state.input = input;
state.log = [];

attachInput(input, canvas, {
  onPointerDown: () => {
    unlockAudio(state.audio);
  },
});

const shot = readShotQuery();
if (shot) {
  // Deterministic screenshot mode: rebuild the sector from the shot
  // seed, stage the scene, freeze the clock.
  const staged = createState(shot.seed);
  Object.assign(state, staged);
  state.input = input;
  applyShot(state, shot.shot);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Edge-triggered controls.
  if (state.mode === 'title' && (input.confirmPressed || input.clicked)) {
    startGame(state);
  } else if ((state.mode === 'win' || state.mode === 'loss') && (input.confirmPressed || input.clicked)) {
    restart(state);
  } else if (state.mode === 'play' && input.pausePressed) {
    state.mode = 'paused';
    setThruster(state.audio, false, false);
  } else if (state.mode === 'paused' && input.pausePressed) {
    state.mode = 'play';
  } else if (state.mode === 'play' && input.clicked) {
    if (startScan(state)) playSonar(state.audio);
  }

  if (!state.frozen) {
    update(state, input, dt);
    updateParticles(state.particles, dt);
  }
  // In normal play the clock is the animation time; the title screen
  // and pulsar animate from it. Frozen shots use the fixed clock.
  render(ctx, state, state.frozen ? state.frozenTime : state.animTime);
  clearEdgeInput(input);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
