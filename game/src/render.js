// HELIOS DRIFT — render.js
// One job: paint everything. Deep-space background with parallax
// stars and nebulae, planets, belt, gate and pulsar, the ship, sonar
// pulses and particles, then the HUD (fuel, hull, cores, scrap),
// the radar minimap, the discovery log, and the title / pause /
// summary overlays. All drawing is procedural canvas 2D.

import { CONFIG, PALETTE } from './config.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, fraction, color, label, valueText) {
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, x - 6, y - 6, w + 12, h + 26, 6);
  ctx.fill();
  ctx.fillStyle = '#101c33';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, w * clamp(fraction, 0, 1)), h);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + h + 11);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y + h + 11);
}

// ---- Background ----

function drawBackground(ctx, state, time) {
  const { viewWidth: W, viewHeight: H } = CONFIG;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, PALETTE.spaceTop);
  grad.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const cam = state.camera;
  // Nebula blobs, painted very soft, parallax 0.25.
  for (const neb of state.world.nebulae) {
    const px = (((neb.x - cam.x * 0.25) % state.world.width) + state.world.width) % state.world.width - 200;
    const py = (((neb.y - cam.y * 0.25) % state.world.height) + state.world.height) % state.world.height - 200;
    const g = ctx.createRadialGradient(px, py, 0, px, py, neb.radius);
    const color = PALETTE['nebula' + neb.color];
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - neb.radius, py - neb.radius, neb.radius * 2, neb.radius * 2);
  }
  // Three star layers, deeper layers drift slower (parallax).
  for (const star of state.world.stars) {
    const par = [0.3, 0.55, 0.8][star.layer];
    let sx = (star.x - cam.x * par) % state.world.width;
    let sy = (star.y - cam.y * par) % state.world.height;
    if (sx < 0) sx += state.world.width;
    if (sy < 0) sy += state.world.height;
    if (sx > W || sy > H) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(time * 1.6 + star.twinkle);
    ctx.globalAlpha = twinkle * (0.5 + star.layer * 0.25);
    ctx.fillStyle = star.layer === 2 ? PALETTE.starBright : PALETTE.starDim;
    ctx.fillRect(sx, sy, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

// ---- World objects ----

function drawPlanet(ctx, planet, cam, time) {
  const sx = planet.x - cam.x;
  const sy = planet.y - cam.y;
  if (sx < -260 || sx > CONFIG.viewWidth + 260 || sy < -260 || sy > CONFIG.viewHeight + 260) return;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(sx, sy, planet.radius * 0.7, sx, sy, planet.radius * 1.5);
  glow.addColorStop(0, planet.color + '55');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - planet.radius * 1.6, sy - planet.radius * 1.6, planet.radius * 3.2, planet.radius * 3.2);
  // Ringed planet: tilted ellipse band behind and in front of the disc.
  if (planet.ringed) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(220, 200, 150, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.radius * 1.7, planet.radius * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 200, 150, 0.30)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.radius * 1.9, planet.radius * 0.5, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Disc with a shaded terminator and surface bands.
  const body = ctx.createRadialGradient(sx - planet.radius * 0.35, sy - planet.radius * 0.35, planet.radius * 0.1, sx, sy, planet.radius);
  body.addColorStop(0, planet.color);
  body.addColorStop(1, '#0a0d1a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, planet.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, planet.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = -2; i <= 2; i++) {
    ctx.fillRect(sx - planet.radius, sy + i * planet.radius * 0.32, planet.radius * 2, planet.radius * 0.1);
  }
  ctx.restore();
  if (planet.ringed) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(220, 200, 150, 0.75)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.radius * 1.7, planet.radius * 0.42, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }
  // Gravity well hint: a faint dashed orbit ring.
  ctx.strokeStyle = 'rgba(127, 227, 255, 0.18)';
  ctx.setLineDash([4, 8]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, planet.radius + 130, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Name label.
  ctx.fillStyle = 'rgba(232, 244, 255, 0.85)';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(planet.name.toUpperCase(), sx, sy + planet.radius + 8);
  if (planet.charted) {
    ctx.fillStyle = PALETTE.coreIcon;
    ctx.fillText('CHARTED', sx, sy + planet.radius + 24);
  }
}

function drawDerelict(ctx, wreck, cam, time) {
  const sx = wreck.x - cam.x;
  const sy = wreck.y - cam.y;
  if (sx < -80 || sx > CONFIG.viewWidth + 80 || sy < -80 || sy > CONFIG.viewHeight + 80) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.sin(time * 0.2 + wreck.x) * 0.08);
  ctx.strokeStyle = PALETTE.derelict;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-24, -6);
  ctx.lineTo(10, -10);
  ctx.lineTo(26, 0);
  ctx.lineTo(8, 12);
  ctx.lineTo(-20, 8);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = 'rgba(184, 160, 106, 0.25)';
  ctx.fill();
  ctx.fillStyle = wreck.scanned ? PALETTE.coreIcon : '#ff8a5d';
  ctx.beginPath();
  ctx.arc(0, 0, 3 + Math.sin(time * 3) * 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(232, 244, 255, 0.8)';
  ctx.font = '11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(wreck.scanned ? 'CHARTED' : 'DERELICT — press E to scan', sx, sy + 34);
}

function drawAnomaly(ctx, anomaly, cam, time) {
  const sx = anomaly.x - cam.x;
  const sy = anomaly.y - cam.y;
  if (sx < -80 || sx > CONFIG.viewWidth + 80 || sy < -80 || sy > CONFIG.viewHeight + 80) return;
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.4 + anomaly.y);
  ctx.strokeStyle = `rgba(199, 125, 255, ${0.5 * pulse + 0.3})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(sx, sy, anomaly.radius * (0.5 + i * 0.35) * pulse + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#e9d5ff';
  ctx.beginPath();
  ctx.arc(sx, sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(232, 244, 255, 0.8)';
  ctx.font = '11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(anomaly.scanned ? 'CHARTED' : 'ANOMALY — press E to scan', sx, sy + 34);
}

function drawGate(ctx, gate, cam, time) {
  const sx = gate.x - cam.x;
  const sy = gate.y - cam.y;
  if (sx < -220 || sx > CONFIG.viewWidth + 220 || sy < -220 || sy > CONFIG.viewHeight + 220) return;
  const active = gate.active;
  const glowR = gate.radius * (active ? 2.1 : 1.5);
  const glow = ctx.createRadialGradient(sx, sy, gate.radius * 0.4, sx, sy, glowR);
  glow.addColorStop(0, active ? 'rgba(127, 227, 255, 0.5)' : 'rgba(90, 107, 140, 0.35)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - glowR, sy - glowR, glowR * 2, glowR * 2);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(time * (active ? 0.9 : 0.15));
  ctx.strokeStyle = active ? PALETTE.gateActive : PALETTE.gateIdle;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, gate.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (gate.radius - 10), Math.sin(a) * (gate.radius - 10));
    ctx.lineTo(Math.cos(a) * (gate.radius + 10), Math.sin(a) * (gate.radius + 10));
    ctx.stroke();
  }
  ctx.restore();
  // Inner swirl when active.
  if (active) {
    const swirl = ctx.createRadialGradient(sx, sy, 0, sx, sy, gate.radius - 8);
    swirl.addColorStop(0, 'rgba(255,255,255,0.9)');
    swirl.addColorStop(0.5, 'rgba(127, 227, 255, 0.55)');
    swirl.addColorStop(1, 'rgba(127, 227, 255, 0.05)');
    ctx.fillStyle = swirl;
    ctx.beginPath();
    ctx.arc(sx, sy, gate.radius - 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = active ? PALETTE.gateActive : 'rgba(232, 244, 255, 0.8)';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(active ? 'JUMP GATE — ONLINE — FLY IN!' : 'ANCIENT JUMP GATE — OFFLINE (needs 4 cores)', sx, sy + gate.radius + 12);
}

function drawPulsar(ctx, pulsar, cam, time) {
  const sx = pulsar.x - cam.x;
  const sy = pulsar.y - cam.y;
  if (sx < -320 || sx > CONFIG.viewWidth + 320 || sy < -320 || sy > CONFIG.viewHeight + 320) return;
  const flash = 0.5 + 0.5 * Math.sin(time * 4);
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, pulsar.flareRadius);
  glow.addColorStop(0, `rgba(255, 107, 157, ${0.28 + flash * 0.25})`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - pulsar.flareRadius, sy - pulsar.flareRadius, pulsar.flareRadius * 2, pulsar.flareRadius * 2);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx, sy, 6 + flash * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(255, 107, 157, ${0.6 + flash * 0.4})`;
  ctx.lineWidth = 2;
  const beam = 60 + flash * 40;
  ctx.beginPath();
  ctx.moveTo(sx - beam, sy);
  ctx.lineTo(sx + beam, sy);
  ctx.stroke();
  ctx.fillStyle = '#ffb3cd';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PULSAR VEX-7 — RADIATION!', sx, sy + pulsar.radius + 8);
}

function drawAsteroids(ctx, belt, cam, time) {
  for (const rock of belt.rocks) {
    const sx = rock.x - cam.x;
    const sy = rock.y - cam.y;
    if (sx < -40 || sx > CONFIG.viewWidth + 40 || sy < -40 || sy > CONFIG.viewHeight + 40) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.seed + time * rock.spin);
    ctx.fillStyle = PALETTE.asteroid;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const r = rock.radius * (0.75 + ((i * 37 + rock.seed * 10) % 10) / 28);
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

function drawShip(ctx, player, cam, time) {
  const sx = player.x - cam.x;
  const sy = player.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(player.angle + Math.PI / 2);
  // Thruster flame.
  if (player.thrusting) {
    const flicker = 12 + Math.random() * (player.boosting ? 16 : 8);
    ctx.fillStyle = player.boosting ? '#ffd94d' : PALETTE.thruster;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flicker);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: sleek dart.
  ctx.fillStyle = PALETTE.shipHull;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(11, 12);
  ctx.lineTo(4, 8);
  ctx.lineTo(-4, 8);
  ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.shipAccent;
  ctx.fillRect(-2.5, -8, 5, 12);
  ctx.fillStyle = PALETTE.shipGlass;
  ctx.beginPath();
  ctx.arc(0, -6, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Low-hull warning ring.
  if (player.hull < 30) {
    ctx.strokeStyle = `rgba(255, 93, 93, ${0.5 + 0.5 * Math.sin(time * 6)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPulses(ctx, pulses, cam) {
  for (const pulse of pulses) {
    ctx.strokeStyle = `rgba(127, 227, 255, ${pulse.alpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pulse.x - cam.x, pulse.y - cam.y, pulse.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(127, 227, 255, ${pulse.alpha * 0.4})`;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(pulse.x - cam.x, pulse.y - cam.y, pulse.radius * 0.85, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, particles, cam) {
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Scan lock-on ring around the target while locking.
function drawScanLock(ctx, state) {
  if (!state.scan) return;
  const t = state.scan.target;
  const sx = t.x - state.camera.x;
  const sy = t.y - state.camera.y;
  ctx.strokeStyle = PALETTE.scanTarget;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, t.radius + 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.scan.progress);
  ctx.stroke();
  ctx.fillStyle = PALETTE.scanTarget;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${t.name.toUpperCase()}… ${Math.floor(state.scan.progress * 100)}%`, sx, sy - t.radius - 32);
}

// ---- HUD, radar, log ----

function drawHUD(ctx, state) {
  const player = state.player;
  const W = CONFIG.viewWidth;
  ctx.textBaseline = 'middle';
  // Top-left resource panel.
  bar(ctx, 18, 20, 220, 14, player.fuel / CONFIG.fuelMax,
    player.fuel < 25 ? PALETTE.fuelBarLow : PALETTE.fuelBar, 'FUEL', `${Math.ceil(player.fuel)}`);
  bar(ctx, 18, 58, 220, 14, player.hull / CONFIG.hullMax,
    player.hull < 30 ? PALETTE.fuelBarLow : PALETTE.hullBar, 'HULL', `${Math.ceil(player.hull)}`);
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, 12, 96, 268, 62, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  roundRect(ctx, 12, 96, 268, 62, 6);
  ctx.stroke();
  ctx.fillStyle = PALETTE.coreIcon;
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`◆ SIGNAL CORES  ${player.cores}/${CONFIG.coresToWin}`, 20, 114);
  ctx.fillStyle = PALETTE.scrapIcon;
  ctx.fillText(`▣ SCRAP  ${player.scrap}   (R: repair 10)`, 20, 138);
  ctx.fillStyle = state.world.gate.active ? PALETTE.gateActive : PALETTE.hudDim;
  ctx.font = 'bold 13px monospace';
  ctx.fillText(state.world.gate.active ? 'GATE ONLINE — FLY INTO THE GATE' : 'GATE OFFLINE — NEED 4 CORES', 20, 156);
}

function drawMinimap(ctx, state) {
  const W = CONFIG.viewWidth;
  const mw = 190;
  const mh = 132;
  const mx = W - mw - 14;
  const my = 14;
  const sx = mw / state.world.width;
  const sy = mh / state.world.height;
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, mx - 6, my - 6, mw + 12, mh + 26, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  roundRect(ctx, mx - 6, my - 6, mw + 12, mh + 26, 6);
  ctx.stroke();
  // Belt ring.
  ctx.strokeStyle = 'rgba(141, 133, 120, 0.6)';
  ctx.beginPath();
  ctx.arc(mx + state.world.belt.cx * sx, my + state.world.belt.cy * sy, state.world.belt.outer * sx, 0, Math.PI * 2);
  ctx.stroke();
  // Planets.
  for (const planet of state.world.planets) {
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(mx + planet.x * sx, my + planet.y * sy, 5, 0, Math.PI * 2);
    ctx.fill();
    if (planet.ringed) {
      ctx.strokeStyle = 'rgba(220,200,150,0.8)';
      ctx.beginPath();
      ctx.ellipse(mx + planet.x * sx, my + planet.y * sy, 8, 3, -0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Derelicts and anomalies.
  for (const wreck of state.world.derelicts) {
    ctx.fillStyle = wreck.charted ? PALETTE.coreIcon : PALETTE.derelict;
    ctx.fillRect(mx + wreck.x * sx - 2, my + wreck.y * sy - 2, 4, 4);
  }
  for (const anom of state.world.anomalies) {
    ctx.fillStyle = anom.charted ? PALETTE.coreIcon : PALETTE.anomaly;
    ctx.beginPath();
    ctx.arc(mx + anom.x * sx, my + anom.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pulsar.
  ctx.fillStyle = PALETTE.pulsar;
  ctx.beginPath();
  ctx.arc(mx + state.world.pulsar.x * sx, my + state.world.pulsar.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Gate.
  const gate = state.world.gate;
  ctx.strokeStyle = gate.active ? PALETTE.gateActive : PALETTE.gateIdle;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mx + gate.x * sx, my + gate.y * sy, 7, 0, Math.PI * 2);
  ctx.stroke();
  // Ship + view rectangle.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + state.player.x * sx, my + state.player.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(
    mx + state.camera.x * sx,
    my + state.camera.y * sy,
    CONFIG.viewWidth * sx,
    CONFIG.viewHeight * sy,
  );
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR RADAR', mx, my + mh + 8);
}

function drawLog(ctx, state) {
  const W = CONFIG.viewWidth;
  const H = CONFIG.viewHeight;
  const lines = state.log.slice(-4);
  const panelH = 24 + lines.length * 19;
  const y0 = H - panelH - 12;
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, 12, y0, 430, panelH, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  roundRect(ctx, 12, y0, 430, panelH, 6);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('— DISCOVERY LOG —', 22, y0 + 14);
  ctx.fillStyle = PALETTE.logText;
  ctx.font = '13px monospace';
  lines.forEach((line, i) => {
    ctx.fillText(line, 22, y0 + 34 + i * 19);
  });
}

function drawHints(ctx, state) {
  const W = CONFIG.viewWidth;
  // Top-centre strip with its own panel: the discovery log owns the
  // bottom-left, so the control hints live up here and never overlap it.
  const nearest = state.nearestTarget;
  const text = nearest
    ? `[E] SCAN ${nearest.name.toUpperCase()}`
    : 'WASD: thrust   Shift: boost   E: scan   R: repair   P: pause';
  ctx.font = nearest ? 'bold 14px monospace' : '12px monospace';
  const tw = ctx.measureText(text).width;
  const px = (W - tw) / 2 - 12;
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, px, 10, tw + 24, 24, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  roundRect(ctx, px, 10, tw + 24, 24, 6);
  ctx.stroke();
  ctx.fillStyle = nearest ? PALETTE.scanTarget : 'rgba(232, 244, 255, 0.8)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, 23);
}

function dimOverlay(ctx, alpha) {
  ctx.fillStyle = `rgba(2, 5, 16, ${alpha})`;
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
}

function centerPanel(ctx, w, h) {
  const x = (CONFIG.viewWidth - w) / 2;
  const y = (CONFIG.viewHeight - h) / 2;
  ctx.fillStyle = 'rgba(4, 10, 26, 0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  return { x, y };
}

// ---- Overlays ----

function drawTitle(ctx, state, time) {
  dimOverlay(ctx, 0.45);
  const W = CONFIG.viewWidth;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 64px monospace';
  ctx.fillText('HELIOS DRIFT', W / 2, 118);
  ctx.fillStyle = PALETTE.gateActive;
  ctx.font = 'bold 19px monospace';
  ctx.fillText('— A SPACE EXPLORATION GAME —', W / 2, 162);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '16px monospace';
  ctx.fillText('Pilot HELIOS-9, stranded in an unclaimed sector.', W / 2, 208);
  ctx.fillText('Find 4 SIGNAL CORES to wake the Ancient Jump Gate,', W / 2, 232);
  ctx.fillText('then fly into it before your Fuel runs out or your Hull fails.', W / 2, 256);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '14px monospace';
  ctx.fillText('WASD / Arrows — thrust      SHIFT — boost (burns fuel fast)', W / 2, 300);
  ctx.fillText('E — pulse scan near planets, wrecks & anomalies      R — repair (10 scrap)', W / 2, 324);
  ctx.fillText('Skim a planet’s edge for a free gravity slingshot. Beware asteroids & the pulsar.', W / 2, 348);
  const blink = 0.6 + 0.4 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255, 217, 77, ${blink})`;
  ctx.font = 'bold 22px monospace';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', W / 2, 408);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px monospace';
  ctx.fillText(`SECTOR SEED ${state.world.seed} — every seed is a new sector`, W / 2, 452);
}

function drawPaused(ctx) {
  dimOverlay(ctx, 0.55);
  const W = CONFIG.viewWidth;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 40px monospace';
  ctx.fillText('PAUSED', W / 2, CONFIG.viewHeight / 2 - 10);
  ctx.font = '16px monospace';
  ctx.fillText('Press P to resume', W / 2, CONFIG.viewHeight / 2 + 28);
}

function drawSummary(ctx, state, time) {
  dimOverlay(ctx, 0.6);
  const won = state.mode === 'win';
  const { x, y } = centerPanel(ctx, 560, 380);
  const cx = x + 280;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = won ? PALETTE.coreIcon : '#ff5d5d';
  ctx.font = 'bold 40px monospace';
  ctx.fillText(won ? '★ MISSION COMPLETE ★' : 'MISSION LOST', cx, y + 52);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '17px monospace';
  ctx.fillText(
    won
      ? 'HELIOS-9 warped through the Ancient Jump Gate.'
      : state.loseReason === 'fuel'
        ? 'HELIOS-9 ran out of fuel — stranded among the stars.'
        : 'HELIOS-9’s hull gave out — lost to the sector.',
    cx,
    y + 96,
  );
  const rows = [
    ['SIGNAL CORES', `${state.player.cores} / ${CONFIG.coresToWin}`],
    ['SCRAP SALVAGED', `${state.player.scrap}`],
    ['TIME', formatTime(state.time)],
    ['DISTANCE FLOWN', `${Math.round(state.player.distance)} km`],
    ['FUEL LEFT', `${Math.ceil(state.player.fuel)}`],
    ['HULL LEFT', `${Math.ceil(state.player.hull)}`],
    ['SCORE', `${state.score}`],
  ];
  ctx.font = 'bold 18px monospace';
  rows.forEach(([label, value], i) => {
    const ry = y + 140 + i * 30;
    ctx.fillStyle = PALETTE.hudDim;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 60, ry);
    ctx.fillStyle = PALETTE.hudText;
    ctx.textAlign = 'right';
    ctx.fillText(value, x + 500, ry);
  });
  const blink = 0.6 + 0.4 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255, 217, 77, ${blink})`;
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PRESS ENTER OR CLICK TO FLY AGAIN', cx, y + 352);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// ---- Main render entry ----

export function render(ctx, state, time) {
  const cam = state.camera;
  drawBackground(ctx, state, time);
  drawAsteroids(ctx, state.world.belt, cam, time);
  for (const planet of state.world.planets) drawPlanet(ctx, planet, cam, time);
  drawGate(ctx, state.world.gate, cam, time);
  drawPulsar(ctx, state.world.pulsar, cam, time);
  for (const wreck of state.world.derelicts) drawDerelict(ctx, wreck, cam, time);
  for (const anom of state.world.anomalies) drawAnomaly(ctx, anom, cam, time);
  drawPulses(ctx, state.pulses, cam);
  drawParticles(ctx, state.particles, cam);
  drawShip(ctx, state.player, cam, time);
  drawScanLock(ctx, state);

  if (state.mode === 'title') {
    drawTitle(ctx, state, time);
    return;
  }
  drawHUD(ctx, state);
  drawMinimap(ctx, state);
  drawLog(ctx, state);
  drawHints(ctx, state);
  if (state.mode === 'paused') drawPaused(ctx);
  if (state.mode === 'win' || state.mode === 'loss') drawSummary(ctx, state, time);
}
