// staging.js — reproducible scenes for the entry's screenshots. Opening
// the game with ?shot=<scene>&seed=<n> (the pairs listed in shots.json)
// sets up one exact moment of a voyage — the title, a scan in progress, a
// depot visit, the Gate lit — so the screenshots are real renders of the
// game's own code at moments a player would recognise.

import { SHIP } from './config.js';
import { logEvent } from './state.js';
import { endStats } from './physics.js';

export function readShotRequest() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { shot, seed: Number(params.get('seed') ?? 7) || 7 };
}

function stageNearPlanet(state, planetIdx) {
  const p = state.world.planets[planetIdx];
  state.ship.x = p.x - p.r - 120;
  state.ship.y = p.y + 30;
  state.ship.vx = 12;
  state.ship.vy = -6;
  state.ship.angle = 0.2;
  return p;
}

export function applyStage(state, shot) {
  const world = state.world;
  state.time = 42;

  if (shot === 'title') {
    const p = stageNearPlanet(state, 2);
    state.ship.x = p.x - 320;
    state.ship.y = p.y + 190;
    state.ship.angle = -0.5;
    state.screen = 'title';
    return;
  }

  state.screen = 'flight';
  if (shot === 'explore') {
    // Two worlds already charted and harvested; a third is mid-scan, its
    // discovery about to land, and the log tells the story so far.
    const first = world.planets[0];
    const second = world.planets[1];
    for (const p of [first, second]) {
      p.scanned = true;
      state.chartedCount++;
      state.discoveries++;
      logEvent(state, `Charted ${p.name} (${p.typeLabel}). ${p.discovery.text}`);
    }
    state.cargo.alloys = 9;
    state.cargo.isotopes = 6;
    state.cargo.biomass = 4;
    state.credits = 143;
    state.ship.fuel = 68;
    state.ship.hull = 86;
    state.sols = 3;
    const target = stageNearPlanet(state, 4);
    logEvent(state, `Harvested ${second.name}: 8 alloys, 5 isotopes.`);
    state.scan = { kind: 'scan', id: target.id, progress: 0.62 };
    state.message = `Scanning ${target.name}…`;
    state.messageUntil = state.time + 99;
    return;
  }

  if (shot === 'depot') {
    for (const p of world.planets.slice(0, 4)) {
      p.scanned = true;
      state.chartedCount++;
      state.discoveries++;
    }
    state.cargo.alloys = 14;
    state.cargo.isotopes = 11;
    state.cargo.biomass = 7;
    state.cargo.datacores = 3;
    state.cargo.shards = 2;
    state.credits = 236;
    state.ship.fuel = 34;
    state.ship.hull = 57;
    state.upgrades.engine = 1;
    state.sols = 5;
    state.ship.x = world.station.x - 60;
    state.ship.y = world.station.y + 40;
    logEvent(state, 'Docked at the Lumen Anchor with a full hold and a scorched hull.');
    state.screen = 'depot';
    state.docked = true;
    return;
  }

  if (shot === 'gate') {
    for (const p of world.planets) {
      p.scanned = true;
      state.chartedCount++;
    }
    for (const r of world.ruins) r.searched = true;
    state.waystones = world.ruins.length;
    state.discoveries = 17;
    state.earnedTotal = 1240;
    state.credits = 412;
    state.sols = 12;
    world.gate.lit = true;
    state.ship.x = world.gate.x - 150;
    state.ship.y = world.gate.y + 120;
    state.ship.angle = -1.1;
    state.endedStats = endStats(state, 'The Lumen Gate is lit. The Reach is charted, and the way home is open.');
    state.screen = 'won';
    return;
  }
  void SHIP;
}
