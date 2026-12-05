// main.js — boots Lumen Drift, owns the screen flow (title, flight, depot,
// and the three endings), and runs the frame loop: read the helm (or the
// autopilot), step the ship, work the actions, tick the clock, draw.

import { generateWorld } from './worldgen.js';
import { newGame } from './state.js';
import { stepShip, stepParticles } from './physics.js';
import { holdAction, releaseAction, scoopFuel, stepClock, sellAllCargo, buyFuel, buyRepair, buyUpgrade } from './actions.js';
import { autopilotInput } from './autopilot.js';
import { makeSfx } from './audio.js';
import { attachInput, readInput } from './input.js';
import { drawWorld, drawHud, drawTitle, drawDepot, drawEnd, cameraFor } from './render.js';
import { readShotRequest, applyStage } from './staging.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sfx = makeSfx();

const shotRequest = readShotRequest();
const seed = shotRequest?.seed ?? 20261204;
let state = freshGame(seed);
if (shotRequest) applyStage(state, shotRequest.shot);

function freshGame(gameSeed) {
  return newGame(generateWorld(gameSeed));
}

function startFlight() {
  if (state.screen === 'title') {
    state.screen = 'flight';
    sfx.unlock();
    sfx.blip();
  } else if (state.screen === 'won' || state.screen === 'wrecked' || state.screen === 'adrift') {
    state = freshGame(seed);
    state.screen = 'flight';
    sfx.unlock();
  }
}

function toggleAutopilot() {
  if (state.screen !== 'flight' && state.screen !== 'title') return;
  if (state.screen === 'title') state.screen = 'flight';
  state.autopilot = !state.autopilot;
  sfx.unlock();
  sfx.blip();
}

let actionHeld = false;

attachInput(canvas, state, {
  onStart: startFlight,
  onToggleAutopilot: toggleAutopilot,
  onActionKey: (down) => { actionHeld = down; },
  onClick: () => {
    sfx.unlock();
    if (state.screen === 'title') startFlight();
    else if (state.screen === 'depot') handleDepotClick();
  },
});

function handleDepotClick() {
  const { x, y } = state.pointer;
  for (const b of state.depotButtons) {
    if (!b.enabled) continue;
    if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;
    if (b.id === 'sell') sellAllCargo(state, sfx);
    else if (b.id === 'fuel') buyFuel(state, sfx);
    else if (b.id === 'repair') buyRepair(state, sfx);
    else if (b.id === 'undock') {
      state.docked = false;
      state.screen = 'flight';
      // A gentle push away from the Anchor so undocking is not a re-dock.
      state.ship.x = state.world.station.x - 190;
      state.ship.y = state.world.station.y + 120;
      sfx.dock();
    } else if (b.id.startsWith('up:')) buyUpgrade(state, b.id.slice(3), sfx);
    return;
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (dt <= 0) dt = 0.016;

  // The staged screenshot scenes are posed, not played.
  if (shotRequest) {
    state.time += dt * 0.25; // let the sky twinkle, barely
    render();
    return;
  }

  if (state.screen === 'flight') {
    let input;
    if (state.autopilot) {
      input = autopilotInput(state, dt);
    } else {
      input = readInput(state);
    }
    stepShip(state, dt, input);
    sfx.setThrust(state.ship.thrusting && !state.autopilot, state.ship.boosting);
    if (input.action || actionHeld) holdAction(state, dt, sfx);
    else releaseAction(state);
    scoopFuel(state, dt);
    stepClock(state, dt);
    // Docking: SPACE at the Anchor, or the autopilot's arrival.
    const nearStation = Math.hypot(state.ship.x - state.world.station.x, state.ship.y - state.world.station.y) < state.world.station.r + 95;
    if (nearStation && (input.action || state.docked)) {
      state.docked = true;
      state.screen = 'depot';
      sfx.setThrust(false, false);
      sfx.dock();
    }
  }
  stepParticles(state, dt);
  render();
}

function render() {
  const cam = cameraFor(state);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  drawWorld(ctx, state, cam);
  if (state.screen === 'depot') {
    drawDepot(ctx, state);
    drawHud(ctx, state, false);
    return;
  }
  if (state.screen === 'won' || state.screen === 'wrecked' || state.screen === 'adrift') {
    drawEnd(ctx, state);
    return;
  }
  drawHud(ctx, state);
}

requestAnimationFrame(frame);
