// autopilot.js — a tireless relief pilot. It picks the next sensible
// objective (an uncharted planet, a ruin, the Anchor when the tanks or the
// hold say so, and at last the Gate), steers with the same thrust and turn
// limits the player has, slows down to arrive instead of overshooting, and
// works the scanner and harvester when it gets there. It powers the demo
// mode and the game's attract screen.

import { SHIP } from './config.js';
import { cargoFree, hasAllWaystones, allCharted } from './state.js';
import { nearestContext, planetStockLeft } from './actions.js';

function chooseTarget(state) {
  const ship = state.ship;
  const world = state.world;
  const dist = (o) => Math.hypot(ship.x - o.x, ship.y - o.y);

  if (hasAllWaystones(state) && allCharted(state)) return { x: world.gate.x, y: world.gate.y, arrive: 120, obj: world.gate };
  if (ship.fuel < 26 || ship.hull < 45 || cargoFree(state) <= 2) {
    return { x: world.station.x, y: world.station.y, arrive: 130, obj: world.station };
  }
  let best = null;
  let bestD = Infinity;
  for (const ruin of world.ruins) {
    if (ruin.searched) continue;
    const d = dist(ruin);
    if (d < bestD) { bestD = d; best = { x: ruin.x, y: ruin.y, arrive: 150, obj: ruin }; }
  }
  for (const p of world.planets) {
    if (p.scanned && planetStockLeft(p) <= 0) continue;
    const d = dist(p) - p.r;
    if (d < bestD) { bestD = d; best = { x: p.x, y: p.y, arrive: p.r + 90, obj: p }; }
  }
  return best ?? { x: world.station.x, y: world.station.y, arrive: 130, obj: world.station };
}

// Returns an input frame {left,right,thrust,boost,brake,action} just like
// the keyboard would produce, so physics and actions cannot tell the two
// pilots apart.
export function autopilotInput(state, dt) {
  const input = { left: false, right: false, thrust: false, boost: false, brake: false, action: false };
  const ship = state.ship;
  const target = chooseTarget(state);
  state.autopilotTarget = target.obj;

  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const d = Math.hypot(dx, dy);

  const ctx = nearestContext(state);
  if (ctx && (ctx.kind === 'scan' || ctx.kind === 'harvest' || ctx.kind === 'ruin' || ctx.kind === 'gate')) {
    input.action = true;
    input.brake = true;
    return input;
  }
  if (ctx && ctx.kind === 'dock') {
    // Docking is a decision, not an accident of flying past: only when the
    // Anchor was the chosen objective do we actually tie up.
    if (target.obj === state.world.station) state.docked = true;
    return input;
  }

  // Steer toward a point offset from the target's centre, aiming to stop at
  // `arrive` units out: desired velocity points at the target and shrinks
  // as we close in.
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (diff < -0.06) input.left = true;
  else if (diff > 0.06) input.right = true;

  const speed = Math.hypot(ship.vx, ship.vy);
  const stopping = Math.max(0, d - target.arrive);
  const cruise = Math.min(230, 40 + stopping * 0.55);
  if (Math.abs(diff) < 0.5 && speed < cruise) {
    input.thrust = true;
    input.boost = d > 1500 && ship.fuel > 45;
  }
  if (stopping < 130 && speed > 60) input.brake = true;
  void dt;
  void SHIP;
  return input;
}
