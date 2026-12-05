// actions.js — what the ship can DO: scan a world, harvest it, search a
// ruin, dock at the Anchor and trade, scoop fuel from a gas giant's bands,
// and light the Lumen Gate. Also the clock: one sol per 75 seconds, so a
// long voyage is measured in days, not just distance.

import { SHIP, PRICES, UPGRADES, RESOURCE_LABELS } from './config.js';
import { cargoFree, logEvent, announce, allCharted, hasAllWaystones } from './state.js';
import { endStats } from './physics.js';
import { LOG_LINES } from './names.js';

export const SOL_SECONDS = 75;

export function scannerRange(state) {
  return 190 + state.upgrades.scanner * 55;
}

export function nearestContext(state) {
  const ship = state.ship;
  const world = state.world;
  const dist = (o) => Math.hypot(ship.x - o.x, ship.y - o.y);

  if (dist(world.station) < world.station.r + 95) return { kind: 'dock', label: 'Dock at the Lumen Anchor' };
  if (hasAllWaystones(state) && allCharted(state) && dist(world.gate) < world.gate.r + 110) {
    return { kind: 'gate', label: 'Light the Lumen Gate' };
  }
  for (const ruin of world.ruins) {
    if (!ruin.searched && dist(ruin) < ruin.r + scannerRange(state) * 0.8) {
      return { kind: 'ruin', id: ruin.id, label: `Search ${ruin.name}` };
    }
  }
  for (const p of world.planets) {
    const d = dist(p);
    if (!p.scanned && d < p.r + scannerRange(state)) return { kind: 'scan', id: p.id, label: `Scan ${p.name}` };
    if (p.scanned && planetStockLeft(p) > 0 && d < p.r + 95) return { kind: 'harvest', id: p.id, label: `Harvest ${p.name}` };
    if (p.scanned && p.type === 'gasgiant' && d < p.r + 130 && d >= p.r + 20) {
      return { kind: 'scoop', id: p.id, label: 'Skim the bands for fuel' };
    }
  }
  return null;
}

export function planetStockLeft(p) {
  return Object.values(p.stock).reduce((s, n) => s + n, 0);
}

// Called every frame while the player holds the action key near a target.
export function holdAction(state, dt, sfx) {
  const ctx = nearestContext(state);
  if (!ctx || ctx.kind === 'dock' || ctx.kind === 'scoop') {
    state.scan = null;
    return;
  }
  if (ctx.kind === 'gate') {
    state.world.gate.lit = true;
    state.screen = 'won';
    state.endedStats = endStats(state, 'The Lumen Gate is lit. The Reach is charted, and the way home is open.');
    logEvent(state, 'The Gate takes the Waystones\' note — and answers. The Reach is lit.');
    sfx.discovery();
    return;
  }
  const need = ctx.kind === 'harvest' ? SHIP.harvestSeconds : SHIP.scanSeconds;
  if (!state.scan || state.scan.kind !== ctx.kind || state.scan.id !== ctx.id) {
    state.scan = { kind: ctx.kind, id: ctx.id, progress: 0 };
    if (ctx.kind === 'scan' || ctx.kind === 'ruin') sfx.scanStart();
  }
  state.scan.progress += dt / need;
  if (state.scan.progress >= 1) {
    const done = state.scan;
    state.scan = null;
    if (done.kind === 'scan') completeScan(state, done.id, sfx);
    else if (done.kind === 'harvest') completeHarvest(state, done.id, sfx);
    else if (done.kind === 'ruin') completeRuin(state, done.id, sfx);
  }
}

export function releaseAction(state) {
  if (state.scan && state.scan.progress < 1) state.scan = null;
}

function applyDiscoveryToStock(planet) {
  const effect = planet.discovery.effect;
  if (effect.startsWith('double:')) {
    const res = effect.split(':')[1];
    planet.stock[res] = (planet.stock[res] ?? 0) * 2;
  } else if (effect.startsWith('bonus:')) {
    const [, res, n] = effect.split(':');
    planet.stock[res] = (planet.stock[res] ?? 0) + Number(n);
  }
}

function completeScan(state, planetId, sfx) {
  const p = state.world.planets[planetId];
  p.scanned = true;
  state.chartedCount++;
  state.discoveries++;
  applyDiscoveryToStock(p);
  logEvent(state, `Charted ${p.name} (${p.typeLabel}). ${p.discovery.text}`);
  announce(state, `Discovery on ${p.name}`, 3.4);
  sfx.discovery();
  burst(state, p.x, p.y - p.r, 190);
}

function completeHarvest(state, planetId, sfx) {
  const p = state.world.planets[planetId];
  const free = cargoFree(state);
  if (free <= 0) {
    announce(state, 'Cargo hold is full — sell at the Anchor.', 2.6);
    return;
  }
  let taken = 0;
  const gains = [];
  for (const res of Object.keys(p.stock)) {
    let got = 0;
    while (p.stock[res] > 0 && cargoFree(state) > 0) {
      p.stock[res]--;
      state.cargo[res]++;
      taken++;
      got++;
    }
    if (got > 0) gains.push(`${got} ${RESOURCE_LABELS[res].toLowerCase()}`);
  }
  if (p.discovery.effect === 'fuel-on-harvest' && taken > 0) {
    const before = state.ship.fuel;
    state.ship.fuel = Math.min(SHIP.maxFuel, state.ship.fuel + taken * 0.9);
    if (state.ship.fuel > before) gains.push(`+${Math.round(state.ship.fuel - before)} fuel from the algae`);
  }
  if (taken > 0) {
    logEvent(state, `Harvested ${p.name}: ${gains.join(', ')}.`);
    announce(state, `Harvest complete — ${taken} units${gains.length ? `, ${gains.join(', ')}` : ''}`, 3);
    sfx.harvest();
    burst(state, state.ship.x, state.ship.y, 45);
  } else {
    announce(state, `${p.name} is picked clean.`, 2.4);
  }
}

function completeRuin(state, ruinId, sfx) {
  const ruin = state.world.ruins[ruinId];
  ruin.searched = true;
  state.waystones++;
  state.discoveries++;
  state.cargo.datacores += 2;
  logEvent(state, `${ruin.name}: ${ruin.text} Waystone ${state.waystones} of ${state.world.ruins.length} recovered.`);
  if (hasAllWaystones(state) && allCharted(state)) logEvent(state, LOG_LINES.gateOpen);
  else if (hasAllWaystones(state)) announce(state, 'All Waystones recovered — finish the chart, then fly north.', 4);
  else announce(state, `Waystone recovered (${state.waystones}/${state.world.ruins.length})`, 3.4);
  sfx.discovery();
  burst(state, ruin.x, ruin.y, 276);
}

export function scoopFuel(state, dt) {
  const ctx = nearestContext(state);
  if (!ctx || ctx.kind !== 'scoop') return;
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 130 && ship.fuel < SHIP.maxFuel) {
    ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + 4.2 * dt);
  }
}

// --- the depot ---------------------------------------------------------------

export function sellAllCargo(state, sfx) {
  let total = 0;
  for (const [res, n] of Object.entries(state.cargo)) {
    total += n * (PRICES[res] ?? 0);
    state.cargo[res] = 0;
  }
  if (total > 0) {
    state.credits += total;
    state.earnedTotal += total;
    logEvent(state, `Sold the hold at the Anchor for ${total} chits.`);
    sfx.coin();
  }
  return total;
}

export function buyFuel(state, sfx) {
  const ship = state.ship;
  const want = Math.ceil(SHIP.maxFuel - ship.fuel);
  const afford = Math.floor(state.credits / PRICES.fuelPerUnit);
  const n = Math.min(want, afford);
  if (n > 0) {
    ship.fuel += n;
    state.credits -= n * PRICES.fuelPerUnit;
    sfx.coin();
  }
  return n;
}

export function buyRepair(state, sfx) {
  const ship = state.ship;
  const want = Math.ceil(SHIP.maxHull - ship.hull);
  const afford = Math.floor(state.credits / PRICES.repairPerUnit);
  const n = Math.min(want, afford);
  if (n > 0) {
    ship.hull += n;
    state.credits -= n * PRICES.repairPerUnit;
    sfx.coin();
  }
  return n;
}

export function buyUpgrade(state, id, sfx) {
  const def = UPGRADES.find((u) => u.id === id);
  const tier = state.upgrades[id];
  if (!def || tier >= def.costs.length) return false;
  const cost = def.costs[tier];
  if (state.credits < cost) return false;
  state.credits -= cost;
  state.upgrades[id]++;
  if (id === 'hold') state.cargoCap += 30;
  logEvent(state, `Anchor engineers fit ${def.name} tier ${tier + 1}.`);
  sfx.coin();
  return true;
}

// --- clock and endings ---------------------------------------------------------

export function stepClock(state, dt) {
  const before = Math.floor(state.time / SOL_SECONDS);
  state.time += dt;
  const after = Math.floor(state.time / SOL_SECONDS);
  if (after > before) state.sols = 1 + after;

  // Adrift: no fuel, no speed, nowhere near the Anchor — the dark wins.
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  const nearStation = Math.hypot(ship.x - state.world.station.x, ship.y - state.world.station.y) < 320;
  if (ship.fuel <= 0 && speed < 3 && !nearStation && state.screen === 'flight') {
    state.adriftTimer += dt;
    if (state.adriftTimer > 5) {
      state.screen = 'adrift';
      state.endedStats = endStats(state, 'Out of fuel and out of drift, the Mothlight goes dark between the stars.');
      logEvent(state, 'Adrift. The beacon fades; the Reach is patient.');
    }
  } else {
    state.adriftTimer = 0;
  }
}

export function burst(state, x, y, hue) {
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 24 + Math.random() * 90;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0,
      maxLife: 0.7 + Math.random() * 0.5,
      size: 2.4,
      hue,
    });
  }
}

export function resourceLabel(res) {
  return RESOURCE_LABELS[res] ?? res;
}
