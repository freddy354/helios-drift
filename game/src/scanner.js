// HELIOS DRIFT — scanner.js
// One job: the pulse scan. Lock on to a nearby planet, derelict or
// anomaly, let the sonar ring expand, then reveal what it hides:
// a Signal Core, a Fuel Cell, or Scrap. Scanned objects become
// charted on the radar, and every find goes into the discovery log.

import { CONFIG } from './config.js';
import { scannables } from './world.js';

// Nearest unscanned target inside scan range, or null.
export function nearestScannable(player, world) {
  let best = null;
  let bestDist = CONFIG.scanRange;
  for (const target of scannables(world)) {
    if (target.scanned) continue;
    const dist = Math.hypot(target.x - player.x, target.y - player.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = target;
    }
  }
  return best;
}

// Start a scan if a target is in range and no scan is running.
export function startScan(state) {
  if (state.scan) return false;
  const target = nearestScannable(state.player, state.world);
  if (!target) return false;
  state.scan = { target, progress: 0 };
  return true;
}

// Advance the active scan; when lock-on completes, fire the pulse
// and resolve the reward. Returns a log line, or null.
export function updateScan(state, dt) {
  if (!state.scan) return null;
  const { target } = state.scan;
  const dist = Math.hypot(target.x - state.player.x, target.y - state.player.y);
  if (dist > CONFIG.scanRange + 80) {
    state.scan = null; // flew out of range: lock lost
    return 'SCAN LOST — target out of range';
  }
  state.scan.progress += dt / CONFIG.scanLockSeconds;
  if (state.scan.progress < 1) return null;

  state.scan = null;
  target.scanned = true;
  target.charted = true;
  state.pulses.push({
    x: state.player.x,
    y: state.player.y,
    radius: 20,
    maxRadius: CONFIG.scanPulseMaxRadius,
    speed: 520,
    alpha: 1,
  });
  return resolveReward(state, target);
}

function resolveReward(state, target) {
  const player = state.player;
  if (target.reward === 'core') {
    player.cores += 1;
    if (player.cores >= CONFIG.coresToWin) {
      state.world.gate.active = true;
      return `SIGNAL CORE ${player.cores}/${CONFIG.coresToWin} — ${target.name} — JUMP GATE ONLINE! Fly to the gate!`;
    }
    return `SIGNAL CORE ${player.cores}/${CONFIG.coresToWin} found at ${target.name}`;
  }
  if (target.reward === 'fuel') {
    player.fuel = Math.min(CONFIG.fuelMax, player.fuel + CONFIG.fuelCellBonus);
    return `FUEL CELL salvaged at ${target.name} — Fuel +${CONFIG.fuelCellBonus}`;
  }
  const amount = 8 + Math.floor(Math.random() * 9); // 8–16 scrap
  player.scrap += amount;
  return `SCRAP salvaged at ${target.name} — +${amount} Scrap (R = repair)`;
}
