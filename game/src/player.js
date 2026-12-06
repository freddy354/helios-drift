// HELIOS DRIFT — player.js
// One job: the HELIOS-9 ship. Thrust with inertia, gravity slingshot
// around planets, fuel burn, hull damage, and the emergency repair
// that trades scrap for hull or fuel.

import { CONFIG } from './config.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose points up at launch
    fuel: CONFIG.fuelStart,
    hull: CONFIG.hullStart,
    cores: 0,
    scrap: 0,
    distance: 0, // total distance flown, in world units
    thrusting: false,
    boosting: false,
    invulnerableUntil: 0, // brief grace after a hard hit
  };
}

// Steer the ship for one step (dt seconds). `keys` is the input state,
// `world` supplies planet gravity wells, `now` is the game clock.
export function updatePlayer(player, keys, world, dt, now) {
  const thrusting = keys.up || keys.down || keys.left || keys.right;
  const boosting = thrusting && keys.boost;
  player.thrusting = thrusting;
  player.boosting = boosting;

  let ax = 0;
  let ay = 0;
  if (thrusting) {
    const power = CONFIG.thrustAccel * (boosting ? CONFIG.boostMultiplier : 1);
    if (keys.up) ay -= power;
    if (keys.down) ay += power;
    if (keys.left) ax -= power;
    if (keys.right) ax += power;
    // Face the thrust direction.
    if (ax !== 0 || ay !== 0) player.angle = Math.atan2(ay, ax);
  }

  // Gravity slingshot: each planet pulls gently. Skimming a well's edge
  // adds free speed — the fuel-saving trick of this sector.
  for (const planet of world.planets) {
    const dx = planet.x - player.x;
    const dy = planet.y - player.y;
    const distSq = dx * dx + dy * dy;
    const dist = Math.sqrt(distSq) || 1;
    const edge = planet.radius + 130; // slingshot band just past the rim
    if (dist < edge + 260 && dist > planet.radius + 6) {
      const pull = planet.gravity / distSq;
      ax += (dx / dist) * pull;
      ay += (dy / dist) * pull;
    }
    // Soft push out of the planet body itself so the ship never sinks in.
    if (dist < planet.radius + CONFIG.shipRadius) {
      const push = (planet.radius + CONFIG.shipRadius - dist) * 6;
      ax -= (dx / dist) * push;
      ay -= (dy / dist) * push;
    }
  }

  player.vx += ax * dt;
  player.vy += ay * dt;

  // Light drag, then clamp to top speed.
  const drag = Math.max(0, 1 - CONFIG.dragPerSecond * dt);
  player.vx *= drag;
  player.vy *= drag;
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > CONFIG.maxSpeed) {
    player.vx = (player.vx / speed) * CONFIG.maxSpeed;
    player.vy = (player.vy / speed) * CONFIG.maxSpeed;
  }

  const prevX = player.x;
  const prevY = player.y;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.distance += Math.hypot(player.x - prevX, player.y - prevY);

  // Stay inside the sector; bounce softly off the edge.
  const m = CONFIG.shipRadius;
  if (player.x < m) { player.x = m; player.vx = Math.abs(player.vx) * 0.5; }
  if (player.x > world.width - m) { player.x = world.width - m; player.vx = -Math.abs(player.vx) * 0.5; }
  if (player.y < m) { player.y = m; player.vy = Math.abs(player.vy) * 0.5; }
  if (player.y > world.height - m) { player.y = world.height - m; player.vy = -Math.abs(player.vy) * 0.5; }

  // Fuel: thrust and boost burn it, life support sips it.
  if (boosting) player.fuel -= CONFIG.fuelDrainBoost * dt;
  else if (thrusting) player.fuel -= CONFIG.fuelDrainThrust * dt;
  player.fuel -= CONFIG.fuelDrainIdle * dt;
  if (player.fuel < 0) player.fuel = 0;

  return { speed, thrusting, boosting };
}

// Asteroid collision: lose hull, bounce away, brief invulnerability
// so one rock cannot shred the ship in a single pass.
export function hitAsteroid(player, rock, now) {
  if (now < player.invulnerableUntil) return false;
  player.hull = Math.max(0, player.hull - CONFIG.asteroidHitDamage);
  player.invulnerableUntil = now + 0.9;
  const dx = player.x - rock.x;
  const dy = player.y - rock.y;
  const dist = Math.hypot(dx, dy) || 1;
  player.vx = (dx / dist) * 260;
  player.vy = (dy / dist) * 260;
  return true;
}

// Pulsar radiation: steady hull loss plus an outward shove while
// inside the flare radius.
export function pulsarEffect(player, pulsar, dt) {
  const dx = player.x - pulsar.x;
  const dy = player.y - pulsar.y;
  const dist = Math.hypot(dx, dy) || 1;
  if (dist < pulsar.flareRadius) {
    player.hull = Math.max(0, player.hull - CONFIG.pulsarRadiationPerSecond * dt);
    const push = CONFIG.pulsarPush * (1 - dist / pulsar.flareRadius) * dt;
    player.vx += (dx / dist) * push;
    player.vy += (dy / dist) * push;
    return true;
  }
  return false;
}

// Emergency repair (key R): 10 scrap buys +25 hull, or +30 fuel when
// the hull is already full. Returns a message for the discovery log.
export function tryRepair(player) {
  if (player.scrap < CONFIG.repairCostScrap) {
    return 'REPAIR FAILED — need 10 Scrap';
  }
  player.scrap -= CONFIG.repairCostScrap;
  if (player.hull < CONFIG.hullMax) {
    player.hull = Math.min(CONFIG.hullMax, player.hull + CONFIG.repairHullGain);
    return `EMERGENCY REPAIR — Hull +${CONFIG.repairHullGain} (10 Scrap)`;
  }
  player.fuel = Math.min(CONFIG.fuelMax, player.fuel + CONFIG.repairFuelGain);
  return `HULL FULL — converted to Fuel +${CONFIG.repairFuelGain} (10 Scrap)`;
}
