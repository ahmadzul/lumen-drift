// render.js — everything the player sees: the Reach itself (nebulae,
// starfields, worlds with their own faces, the Anchor, the Gate), the ship,
// and the instruments — gauges, chart progress, the expedition log, the
// minimap, and the depot's trading panel. Drawn fresh each frame from the
// state; nothing here keeps game truth of its own, except the depot's
// button layout, which input hit-testing shares.

import { VIEW_W, VIEW_H, WORLD, SHIP, PRICES, UPGRADES, RESOURCE_LABELS } from './config.js';
import { cargoUsed, allCharted, hasAllWaystones } from './state.js';
import { nearestContext, planetStockLeft, scannerRange } from './actions.js';

const FONT = "'Segoe UI', system-ui, -apple-system, sans-serif";

export function cameraFor(state) {
  const half_w = VIEW_W / 2;
  const half_h = VIEW_H / 2;
  return {
    x: Math.min(WORLD.size - VIEW_W, Math.max(0, state.ship.x - half_w)),
    y: Math.min(WORLD.size - VIEW_H, Math.max(0, state.ship.y - half_h)),
  };
}

function panel(ctx, x, y, w, h, alpha = 0.84) {
  ctx.fillStyle = `rgba(7, 11, 24, ${alpha})`;
  ctx.strokeStyle = 'rgba(141, 184, 255, 0.38)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, colour, label, value) {
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(h, w * Math.min(1, Math.max(0, frac))), h, h / 2);
  ctx.fill();
  ctx.fillStyle = '#dbe7ff';
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`${label} ${value}`, x + 2, y - 4);
}

// --- the world ---------------------------------------------------------------

export function drawWorld(ctx, state, cam) {
  const world = state.world;
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Nebulae sit at fixed places in the Reach, behind everything.
  for (const n of world.nebulae) {
    const sx = n.x - cam.x;
    const sy = n.y - cam.y;
    if (sx < -n.r || sx > VIEW_W + n.r || sy < -n.r || sy > VIEW_H + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, `hsla(${n.hue}, 70%, 45%, ${n.alpha})`);
    g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
  }

  // Star layers: each star lives in a view-sized tile that scrolls at its
  // layer's parallax rate, so the sky is always full and nearer layers
  // sweep past faster than far ones.
  for (const layer of world.starLayers) {
    for (const s of layer.stars) {
      const sx = mod(s.x - cam.x * layer.parallax, VIEW_W + 8) - 4;
      const sy = mod(s.y - cam.y * layer.parallax, VIEW_H + 8) - 4;
      const tw = 0.55 + 0.45 * Math.sin(state.time * 1.7 + s.tw);
      ctx.fillStyle = `rgba(220, 232, 255, ${(0.35 + layer.parallax * 0.5) * tw})`;
      ctx.fillRect(sx, sy, s.s, s.s);
    }
  }

  const toScreen = (x, y) => ({ x: x - cam.x, y: y - cam.y });
  const onScreen = (x, y, r) => x > -r && x < VIEW_W + r && y > -r && y < VIEW_H + r;

  // Asteroid fields' rocks.
  for (const a of world.asteroids) {
    const p = toScreen(a.x, a.y);
    if (!onScreen(p.x, p.y, a.r + 6)) continue;
    drawAsteroid(ctx, a, p.x, p.y);
  }

  drawGate(ctx, state, toScreen(world.gate.x, world.gate.y));
  drawStar(ctx, state, toScreen(world.star.x, world.star.y));
  for (const ruin of world.ruins) drawRuin(ctx, state, ruin, toScreen(ruin.x, ruin.y));
  for (const p of world.planets) drawPlanet(ctx, state, p, toScreen(p.x, p.y));
  drawStation(ctx, state, toScreen(world.station.x, world.station.y));

  // Particles (exhaust, harvest sparks, discovery bursts).
  for (const p of state.particles) {
    const s = toScreen(p.x, p.y);
    const life = 1 - p.life / p.maxLife;
    ctx.fillStyle = `hsla(${p.hue}, 90%, 65%, ${life * 0.8})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size * life + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawScanEffect(ctx, state, cam);
  drawShip(ctx, state, toScreen(state.ship.x, state.ship.y));
  drawObjectiveMarkers(ctx, state, cam);
}

function mod(n, m) {
  return ((n % m) + m) % m;
}

function drawAsteroid(ctx, a, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a.rot);
  ctx.beginPath();
  a.jag.forEach((j, i) => {
    const ang = (i / a.jag.length) * Math.PI * 2;
    const r = a.r * j;
    if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
    else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  });
  ctx.closePath();
  ctx.fillStyle = a.hitFlash > 0 ? '#8a6f5c' : '#5d564e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.stroke();
  ctx.restore();
}

function drawStar(ctx, state, p) {
  const star = state.world.star;
  const glow = ctx.createRadialGradient(p.x, p.y, star.r * 0.4, p.x, p.y, star.r * 3.1);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.55)');
  glow.addColorStop(0.35, 'rgba(255, 170, 80, 0.16)');
  glow.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(p.x - star.r * 3.1, p.y - star.r * 3.1, star.r * 6.2, star.r * 6.2);
  const body = ctx.createRadialGradient(p.x - 20, p.y - 20, 8, p.x, p.y, star.r);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.7, '#ffc95e');
  body.addColorStop(1, '#f08c2e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(p.x, p.y, star.r, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, p.x, p.y + star.r + 20, 'LUMEN PRIME', '#ffd98a');
}

function drawStation(ctx, state, p) {
  const st = state.world.station;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = 'rgba(160, 200, 255, 0.25)';
  ctx.setLineDash([4, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, st.r + 95, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.rotate(st.angle);
  ctx.strokeStyle = '#9fc2e8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, st.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(st.r + 8, 0);
    ctx.stroke();
    ctx.fillStyle = '#cfe4ff';
    ctx.fillRect(st.r + 2, -5, 12, 10);
  }
  ctx.restore();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, p.x, p.y + st.r + 26, 'THE LUMEN ANCHOR · DEPOT', '#bcd6ff');
}

function drawRuin(ctx, state, ruin, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ruin.angle);
  ctx.strokeStyle = ruin.searched ? 'rgba(150,150,160,0.5)' : '#d9a441';
  ctx.lineWidth = 3;
  ctx.strokeRect(-ruin.r, -ruin.r * 0.6, ruin.r * 2, ruin.r * 1.2);
  ctx.beginPath();
  ctx.moveTo(-ruin.r, -ruin.r * 0.6);
  ctx.lineTo(0, -ruin.r * 1.25);
  ctx.lineTo(ruin.r, -ruin.r * 0.6);
  ctx.stroke();
  ctx.restore();
  if (!ruin.searched) {
    const pulse = 0.6 + 0.4 * Math.sin(state.time * 3);
    ctx.fillStyle = `rgba(255, 205, 92, ${pulse})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  label(ctx, p.x, p.y + ruin.r + 22, ruin.searched ? `${ruin.name} (searched)` : ruin.name, ruin.searched ? '#8b93a5' : '#ffd98a');
}

function drawGate(ctx, state, p) {
  const gate = state.world.gate;
  const ready = hasAllWaystones(state) && allCharted(state);
  const glowA = gate.lit ? 0.85 : ready ? 0.55 + 0.2 * Math.sin(state.time * 2.4) : 0.16;
  ctx.save();
  ctx.translate(p.x, p.y);
  for (const [r, w] of [[gate.r, 5], [gate.r * 0.72, 3]]) {
    ctx.strokeStyle = `rgba(140, 240, 255, ${glowA})`;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.rotate(state.time * 0.05);
  ctx.fillStyle = `rgba(190, 250, 255, ${glowA})`;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(gate.r - 4, -3, 8, 6);
  }
  ctx.restore();
  label(ctx, p.x, p.y + gate.r + 24, gate.lit ? 'THE LUMEN GATE — LIT' : 'THE LUMEN GATE', '#aee9ff');
}

function drawPlanet(ctx, state, p, s) {
  if (s.x < -p.r * 2 || s.x > VIEW_W + p.r * 2 || s.y < -p.r * 2 || s.y > VIEW_H + p.r * 2) return;
  const base = `hsl(${p.hue}, ${p.sat}%, 46%)`;
  const dark = `hsl(${p.hue}, ${p.sat}%, 24%)`;
  const light = `hsl(${p.hue}, ${Math.min(90, p.sat + 14)}%, 66%)`;

  if (p.features.hasRing) {
    ctx.strokeStyle = `hsla(${p.hue}, 60%, 75%, 0.5)`;
    ctx.lineWidth = Math.max(3, p.r * 0.14);
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, p.r * 1.65, p.r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(s.x - p.r * 0.4, s.y - p.r * 0.4, p.r * 0.2, s.x, s.y, p.r);
  g.addColorStop(0, light);
  g.addColorStop(0.55, base);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, p.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(s.x, s.y, p.r, 0, Math.PI * 2);
  ctx.clip();
  if (p.type === 'gasgiant') {
    for (let i = 0; i < p.features.bands; i++) {
      const yy = s.y - p.r + ((i + 0.5) / p.features.bands) * p.r * 2;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.13)';
      ctx.fillRect(s.x - p.r, yy - p.r / p.features.bands / 2, p.r * 2, p.r / p.features.bands);
    }
  } else {
    for (const c of p.features.craters) {
      const cx = s.x + Math.cos(c.a + p.angle) * c.d * p.r;
      const cy = s.y + Math.sin(c.a + p.angle) * c.d * p.r * 0.92;
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.arc(cx, cy, c.s * p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // polar cap
    ctx.fillStyle = 'rgba(240, 248, 255, 0.75)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - p.r * (1 - p.features.capSize / 2), p.r * 0.62, p.r * p.features.capSize, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (p.scanned) {
    ctx.strokeStyle = 'rgba(140, 240, 200, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.r + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  const title = p.scanned ? `${p.name} · ${p.typeLabel}` : `${p.name} · uncharted`;
  label(ctx, s.x, s.y + p.r + 20, title, p.scanned ? '#cfe9d8' : '#9fb4d8');
  if (p.scanned) {
    const left = planetStockLeft(p);
    label(ctx, s.x, s.y + p.r + 36, left > 0 ? `${left} units unharvested` : 'picked clean', '#7e8aa0', 10);
  }
}

function drawScanEffect(ctx, state, cam) {
  if (!state.scan) return;
  const target = state.scan.kind === 'ruin'
    ? state.world.ruins[state.scan.id]
    : state.world.planets[state.scan.id];
  if (!target) return;
  const sx = target.x - cam.x;
  const sy = target.y - cam.y;
  const pulse = (state.time * 60) % 46;
  ctx.strokeStyle = 'rgba(120, 235, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, target.r + 14 + pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#8ef2ff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(sx, sy, target.r + 24, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
  ctx.stroke();
}

function drawShip(ctx, state, p) {
  const ship = state.ship;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 0.75 + Math.random() * 0.5;
    const len = (ship.boosting ? 34 : 22) * flick;
    const flame = ctx.createLinearGradient(-SHIP.radius, 0, -SHIP.radius - len, 0);
    flame.addColorStop(0, ship.boosting ? 'rgba(255,190,80,0.95)' : 'rgba(140,200,255,0.9)');
    flame.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-SHIP.radius + 2, -5);
    ctx.lineTo(-SHIP.radius - len, 0);
    ctx.lineTo(-SHIP.radius + 2, 5);
    ctx.closePath();
    ctx.fill();
  }
  // The Mothlight: a long survey hull, twin sensor booms, a lit canopy.
  ctx.fillStyle = '#d7e3f2';
  ctx.strokeStyle = '#5b7296';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(4, -6);
  ctx.lineTo(-10, -8);
  ctx.lineTo(-14, -13);
  ctx.lineTo(-8, -3);
  ctx.lineTo(-8, 3);
  ctx.lineTo(-14, 13);
  ctx.lineTo(-10, 8);
  ctx.lineTo(4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const blink = Math.sin(state.time * 4) > 0 ? '#ff7d6b' : '#571f18';
  ctx.fillStyle = blink;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 10, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawObjectiveMarkers(ctx, state, cam) {
  const ship = state.ship;
  const targets = [];
  if (hasAllWaystones(state) && allCharted(state)) targets.push({ o: state.world.gate, colour: '#8ef2ff', text: 'GATE' });
  for (const r of state.world.ruins) if (!r.searched) targets.push({ o: r, colour: '#ffd98a', text: 'RUIN' });
  for (const p of state.world.planets) if (!p.scanned) targets.push({ o: p, colour: '#9fe8c0', text: 'NEW' });
  let drawn = 0;
  for (const t of targets) {
    if (drawn >= 5) break;
    const sx = t.o.x - cam.x;
    const sy = t.o.y - cam.y;
    if (sx > -40 && sx < VIEW_W + 40 && sy > -40 && sy < VIEW_H + 40) continue;
    const cx = VIEW_W / 2;
    const cy = VIEW_H / 2;
    const ang = Math.atan2(t.o.y - ship.y, t.o.x - ship.x);
    const ex = Math.min(VIEW_W - 46, Math.max(46, cx + Math.cos(ang) * (VIEW_W / 2 - 30)));
    const ey = Math.min(VIEW_H - 90, Math.max(70, cy + Math.sin(ang) * (VIEW_H / 2 - 30)));
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.fillStyle = t.colour;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = t.colour;
    ctx.font = `600 9px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(t.text, ex, ey + 16);
    drawn++;
  }
}

function label(ctx, x, y, text, colour, size = 11) {
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(2, 4, 10, 0.55)';
  const w = ctx.measureText(text).width;
  ctx.fillRect(x - w / 2 - 5, y - size + 1, w + 10, size + 5);
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

// --- instruments ---------------------------------------------------------------

export function drawHud(ctx, state, full = true) {
  const ship = state.ship;
  panel(ctx, 14, 12, 560, 58);
  bar(ctx, 28, 34, 150, 10, ship.fuel / SHIP.maxFuel, ship.fuel < 25 ? '#ff9d5c' : '#ffc46b', 'FUEL', `${Math.ceil(ship.fuel)}`);
  bar(ctx, 196, 34, 150, 10, ship.hull / SHIP.maxHull, ship.hull < 35 ? '#ff7d6b' : '#8ef2a0', 'HULL', `${Math.ceil(ship.hull)}%`);
  ctx.fillStyle = '#dbe7ff';
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`CARGO ${cargoUsed(state)}/${state.cargoCap}`, 364, 32);
  ctx.fillText(`CHITS ${state.credits}`, 364, 52);
  ctx.fillText(`SOL ${state.sols}`, 470, 32);
  ctx.fillStyle = '#9fe8c0';
  ctx.fillText(`CHARTED ${state.chartedCount}/${state.world.planets.length}`, 470, 52);

  panel(ctx, VIEW_W - 264, 12, 250, 58);
  ctx.fillStyle = '#ffd98a';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText(`WAYSTONES ${state.waystones}/${state.world.ruins.length}`, VIEW_W - 250, 36);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = `11px ${FONT}`;
  ctx.fillText(state.autopilot ? 'AUTOPILOT FLYING (P to take the helm)' : 'Manual helm — P for autopilot', VIEW_W - 250, 56);

  if (full) {
    drawLog(ctx, state);
    drawMinimap(ctx, state);
  }

  if (state.message && state.time < state.messageUntil) {
    ctx.font = `700 17px ${FONT}`;
    const w = ctx.measureText(state.message).width + 36;
    panel(ctx, (VIEW_W - w) / 2, 84, w, 36, 0.9);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW_W / 2, 107);
  }

  const actCtx = full && state.screen === 'flight' ? nearestContext(state) : null;
  if (actCtx) {
    const verb = actCtx.kind === 'dock' ? 'Press SPACE to dock' : actCtx.kind === 'scoop' ? 'Skim slowly through the bands to scoop fuel' : `Hold SPACE — ${actCtx.label}`;
    ctx.font = `600 14px ${FONT}`;
    const w = ctx.measureText(verb).width + 32;
    panel(ctx, (VIEW_W - w) / 2, VIEW_H - 118, w, 32, 0.88);
    ctx.fillStyle = '#dbe7ff';
    ctx.textAlign = 'center';
    ctx.fillText(verb, VIEW_W / 2, VIEW_H - 97);
    if (state.scan) {
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect((VIEW_W - w) / 2 + 10, VIEW_H - 92, w - 20, 4);
      ctx.fillStyle = '#8ef2ff';
      ctx.fillRect((VIEW_W - w) / 2 + 10, VIEW_H - 92, (w - 20) * state.scan.progress, 4);
    }
  }

  ctx.fillStyle = 'rgba(190, 205, 235, 0.75)';
  ctx.font = `11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('W/↑ thrust · A D / ← → steer · S/↓ brake · SHIFT boost · SPACE scan, harvest, dock · P autopilot', VIEW_W / 2, VIEW_H - 14);
}

function drawLog(ctx, state) {
  const x = VIEW_W - 374;
  const y = VIEW_H - 196;
  panel(ctx, x, y, 360, 128, 0.72);
  ctx.fillStyle = '#9fc2e8';
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('EXPEDITION LOG', x + 12, y + 18);
  ctx.font = `11px ${FONT}`;
  let ly = y + 38;
  for (const entry of state.log.slice(0, 5)) {
    ctx.fillStyle = '#7e8aa0';
    ctx.fillText(`S${entry.sol}`, x + 12, ly);
    ctx.fillStyle = '#d7e3f2';
    wrapText(ctx, entry.text, x + 42, ly, 306, 13, 2);
    ly += 27;
    if (ly > y + 122) break;
  }
}

export function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH);
      lines++;
      if (lines >= maxLines) return;
      line = word;
    } else line = test;
  }
  if (lines < maxLines) ctx.fillText(line, x, y + lines * lineH);
}

function drawMinimap(ctx, state) {
  const size = 148;
  const x = 14;
  const y = VIEW_H - size - 40;
  panel(ctx, x, y, size, size, 0.78);
  const scale = size / WORLD.size;
  const dot = (o, colour, r = 2.4) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x + o.x * scale, y + o.y * scale, r, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(state.world.star, '#ffc95e', 3.4);
  dot(state.world.station, '#bcd6ff', 2.6);
  for (const p of state.world.planets) dot(p, p.scanned ? `hsl(${p.hue}, 70%, 62%)` : 'rgba(190,205,235,0.4)');
  for (const r of state.world.ruins) if (!r.searched) dot(r, '#ffd98a', 2.6);
  if (hasAllWaystones(state) && allCharted(state)) dot(state.world.gate, '#8ef2ff', 3);
  const cam = cameraFor(state);
  ctx.strokeStyle = 'rgba(160, 200, 255, 0.35)';
  ctx.strokeRect(x + cam.x * scale, y + cam.y * scale, VIEW_W * scale, VIEW_H * scale);
  const s = state.ship;
  ctx.save();
  ctx.translate(x + s.x * scale, y + s.y * scale);
  ctx.rotate(s.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(5, 0);
  ctx.lineTo(-4, -3);
  ctx.lineTo(-4, 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#9fc2e8';
  ctx.font = `700 9px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('THE ASHEN REACH', x + 6, y + 12);
}

// --- screens -------------------------------------------------------------------

export function drawTitle(ctx, state) {
  drawWorld(ctx, state, cameraFor(state));
  ctx.fillStyle = 'rgba(3, 5, 14, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8ef2ff';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('A  S U R V E Y  O F  T H E  A S H E N  R E A C H', VIEW_W / 2, 168);
  ctx.fillStyle = '#f2f7ff';
  ctx.font = `800 84px ${FONT}`;
  ctx.fillText('LUMEN DRIFT', VIEW_W / 2, 248);
  ctx.fillStyle = '#c8d8f2';
  ctx.font = `16px ${FONT}`;
  ctx.textAlign = 'left';
  wrapText(ctx, 'Chart all fourteen worlds, recover the three Waystones from the ruins, and light the Lumen Gate — on a tank of fuel, a hold of cargo, and whatever the Reach provides.', VIEW_W / 2 - 330, 292, 660, 22, 3);
  ctx.textAlign = 'center';
  panel(ctx, VIEW_W / 2 - 300, 380, 600, 128, 0.88);
  ctx.fillStyle = '#dbe7ff';
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'left';
  const lines = [
    'W / ↑ — thrust      A D / ← → — steer      S / ↓ — brake',
    'SHIFT — boost (thirsty)      SPACE — scan · harvest · dock',
    'Sell at the Anchor. Buy fuel, repairs and upgrades.',
    'Mind the asteroids. Mind the gauge. The dark is patient.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2 - 276, 412 + i * 24));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText('PRESS ENTER OR CLICK TO FLY', VIEW_W / 2, 566);
  ctx.fillStyle = '#7e8aa0';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('…or press P and let the autopilot show you the Reach', VIEW_W / 2, 592);
}

export function layoutDepot(state) {
  const px = VIEW_W / 2 - 390;
  const py = 96;
  const buttons = [];
  const add = (id, label, x, y, w, enabled, hint) => buttons.push({ id, label, x, y, w, h: 34, enabled, hint });
  add('sell', 'SELL ALL CARGO', px + 24, py + 140, 220, true, '');
  add('fuel', 'REFUEL', px + 268, py + 140, 150, state.ship.fuel < SHIP.maxFuel - 0.5, '');
  add('repair', 'REPAIR HULL', px + 442, py + 140, 170, state.ship.hull < SHIP.maxHull - 0.5, '');
  UPGRADES.forEach((u, i) => {
    const tier = state.upgrades[u.id];
    const maxed = tier >= u.costs.length;
    add(`up:${u.id}`, maxed ? `${u.name} — MAX` : `${u.name} T${tier + 1} · ${u.costs[tier]} chits`,
      px + 24, py + 232 + i * 52, 330, !maxed && state.credits >= (u.costs[tier] ?? Infinity), u.blurb);
  });
  add('undock', 'UNDOCK — BACK TO THE DARK', px + 24, py + 452, 732, true, '');
  return { px, py, buttons };
}

export function drawDepot(ctx, state) {
  const { px, py, buttons } = layoutDepot(state);
  state.depotButtons = buttons;
  ctx.fillStyle = 'rgba(3, 5, 14, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, px, py, 780, 520, 0.95);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText('THE LUMEN ANCHOR — DEPOT', VIEW_W / 2, py + 42);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('The Reach\'s only harbour. Everything is for sale, including the way home.', VIEW_W / 2, py + 64);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#dbe7ff';
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`CHITS ${state.credits}`, px + 24, py + 96);
  ctx.fillText(`FUEL ${Math.ceil(state.ship.fuel)}/${SHIP.maxFuel}`, px + 200, py + 96);
  ctx.fillText(`HULL ${Math.ceil(state.ship.hull)}%`, px + 360, py + 96);
  ctx.fillText(`CARGO ${cargoUsed(state)}/${state.cargoCap}`, px + 500, py + 96);
  ctx.fillText(`CHARTED ${state.chartedCount}/${state.world.planets.length}`, px + 640, py + 96);

  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = '#9fb4d8';
  const manifest = Object.entries(state.cargo)
    .map(([res, n]) => `${RESOURCE_LABELS[res]} ${n} × ${PRICES[res]}`)
    .join('   ·   ');
  ctx.fillText(`IN THE HOLD — ${manifest || 'empty'}`, px + 24, py + 120);

  ctx.fillStyle = '#9fc2e8';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('SHIPWRIGHT — UPGRADES', px + 24, py + 214);
  UPGRADES.forEach((u, i) => {
    ctx.fillStyle = '#7e8aa0';
    ctx.font = `11px ${FONT}`;
    const tier = state.upgrades[u.id];
    ctx.fillText(`${u.blurb}   ${'●'.repeat(tier)}${'○'.repeat(u.costs.length - tier)}`, px + 380, py + 254 + i * 52);
  });

  for (const b of buttons) {
    ctx.fillStyle = b.enabled ? 'rgba(46, 92, 160, 0.85)' : 'rgba(40, 48, 70, 0.6)';
    ctx.strokeStyle = 'rgba(141, 184, 255, 0.5)';
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = b.enabled ? '#eaf3ff' : '#7787a3';
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 22);
  }
  ctx.textAlign = 'left';
}

export function drawEnd(ctx, state) {
  drawWorld(ctx, state, cameraFor(state));
  ctx.fillStyle = 'rgba(3, 5, 14, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const stats = state.endedStats;
  if (!stats) return;
  ctx.textAlign = 'center';
  ctx.fillStyle = state.screen === 'won' ? '#8ef2ff' : '#ff9d8a';
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(state.screen === 'won' ? 'THE GATE IS LIT' : state.screen === 'wrecked' ? 'SHIP LOST' : 'ADRIFT', VIEW_W / 2, 220);
  ctx.fillStyle = '#dbe7ff';
  ctx.font = `16px ${FONT}`;
  ctx.textAlign = 'left';
  wrapText(ctx, stats.headline, VIEW_W / 2 - 320, 262, 640, 22, 2);
  ctx.textAlign = 'center';
  panel(ctx, VIEW_W / 2 - 240, 320, 480, 176, 0.9);
  ctx.font = `14px ${FONT}`;
  ctx.textAlign = 'left';
  const rows = [
    ['Voyage length', `${stats.sols} sols`],
    ['Worlds charted', `${stats.charted} of ${stats.planets}`],
    ['Discoveries logged', `${stats.discoveries}`],
    ['Waystones recovered', `${stats.waystones} of 3`],
    ['Chits earned, all told', `${stats.earned}`],
  ];
  rows.forEach(([k, v], i) => {
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText(k, VIEW_W / 2 - 210, 356 + i * 28);
    ctx.fillStyle = '#f2f7ff';
    ctx.fillText(v, VIEW_W / 2 + 60, 356 + i * 28);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `700 17px ${FONT}`;
  ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW_W / 2, 548);
}
