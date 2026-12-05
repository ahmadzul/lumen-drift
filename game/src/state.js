// state.js — the shape of one voyage: the ship, its tanks and hold, the
// expedition log, and the small helpers the rest of the game uses to talk
// about cargo and progress.

import { SHIP } from './config.js';
import { LOG_LINES } from './names.js';

export function newGame(world) {
  const state = {
    screen: 'title', // title | flight | depot | won | wrecked | adrift
    world,
    time: 0,
    sols: 1,
    ship: {
      x: world.station.x - 210,
      y: world.station.y + 150,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      fuel: SHIP.startFuel,
      hull: SHIP.startHull,
      thrusting: false,
      boosting: false,
      invulnerableUntil: 0,
    },
    cargo: { alloys: 0, isotopes: 0, biomass: 0, datacores: 0, shards: 0 },
    cargoCap: SHIP.startCargo,
    credits: SHIP.startCredits,
    upgrades: { engine: 0, hold: 0, scanner: 0, plating: 0 },
    waystones: 0,
    chartedCount: 0,
    discoveries: 0,
    earnedTotal: 0,
    scan: null, // { kind: 'planet'|'ruin', id, progress } while a scan runs
    docked: false,
    autopilot: false,
    autopilotTarget: null,
    adriftTimer: 0,
    message: '',
    messageUntil: 0,
    log: [],
    particles: [],
    keys: {},
    pointer: { x: 0, y: 0, clicked: false },
    depotButtons: [],
    endedStats: null,
  };
  logEvent(state, LOG_LINES.welcome);
  return state;
}

export function cargoUsed(state) {
  return Object.values(state.cargo).reduce((s, n) => s + n, 0);
}

export function cargoFree(state) {
  return state.cargoCap - cargoUsed(state);
}

export function logEvent(state, text) {
  state.log.unshift({ text, sol: state.sols, at: state.time });
  if (state.log.length > 40) state.log.length = 40;
}

export function announce(state, text, seconds = 3.2) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

export function totalPlanets(state) {
  return state.world.planets.length;
}

export function allCharted(state) {
  return state.chartedCount >= totalPlanets(state);
}

export function hasAllWaystones(state) {
  return state.waystones >= state.world.ruins.length;
}
