// HELIOS DRIFT — config.js
// Every tunable number for the game lives here: canvas size, physics,
// balance (fuel, hull, repair, cores) and the colour palette.
// One job: constants. Nothing here runs game logic.

export const CONFIG = {
  // Canvas (internal resolution; CSS scales it to the viewport).
  viewWidth: 960,
  viewHeight: 540,

  // World size in world units; the camera follows the ship inside it.
  worldWidth: 3600,
  worldHeight: 2600,

  // Ship physics.
  thrustAccel: 300, // px per second squared
  boostMultiplier: 2.1, // Shift / Space multiplies thrust
  dragPerSecond: 0.55, // velocity lost per second (light drag)
  maxSpeed: 430,
  shipRadius: 14,

  // Resources.
  fuelMax: 100,
  fuelStart: 100,
  fuelDrainThrust: 1.1, // per second while thrusting
  fuelDrainBoost: 3.2, // per second while boosting
  fuelDrainIdle: 0.12, // per second, life support
  fuelCellBonus: 30, // fuel gained from a Fuel Cell find
  hullMax: 100,
  hullStart: 100,
  asteroidHitDamage: 12,
  pulsarRadiationPerSecond: 3,
  pulsarPush: 190, // outward shove while inside the flare radius

  // Repair (key R): trade scrap for hull, or fuel when hull is full.
  repairCostScrap: 10,
  repairHullGain: 25,
  repairFuelGain: 30,

  // Scan (key E): how far a target can be and how long lock-on takes.
  scanRange: 300,
  scanLockSeconds: 1.4,
  scanPulseMaxRadius: 420,

  // Win condition.
  coresToWin: 4,
  gateRadius: 78,
  gateEnterRadius: 60,

  // Scoring.
  scorePerCore: 1000,
  scorePerScrap: 10,
  scorePerFuelLeft: 5,
  scorePerHullLeft: 2,
};

// Palette: deep-space blues, warm ship lights, hot signal colours.
export const PALETTE = {
  spaceTop: '#04060f',
  spaceBottom: '#0a1230',
  nebulaA: 'rgba(88, 60, 180, 0.20)',
  nebulaB: 'rgba(20, 120, 160, 0.18)',
  nebulaC: 'rgba(190, 60, 110, 0.14)',
  starDim: '#8fa3d9',
  starBright: '#ffffff',
  shipHull: '#d7dee8',
  shipAccent: '#ffb347',
  shipGlass: '#7fe3ff',
  thruster: '#ff9a3c',
  hudPanel: 'rgba(4, 10, 26, 0.72)',
  hudBorder: 'rgba(127, 227, 255, 0.45)',
  hudText: '#e8f4ff',
  hudDim: '#9db8d6',
  fuelBar: '#37d67a',
  fuelBarLow: '#ff5d5d',
  hullBar: '#4db2ff',
  coreIcon: '#ffd94d',
  scrapIcon: '#c9a86a',
  gateIdle: '#5a6b8c',
  gateActive: '#7fe3ff',
  pulseRing: '#7fe3ff',
  scanTarget: '#ffd94d',
  derelict: '#b8a06a',
  anomaly: '#c77dff',
  pulsar: '#ff6b9d',
  asteroid: '#8d8578',
  logText: '#cfe6ff',
};
