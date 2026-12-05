// physics.js — how the Mothlight moves: thrust and drift you can see, a
// gentle drag, and what happens when a small ship meets a large rock.
// Collisions are honest but forgiving: slow bumps push out, fast ones cost
// hull, and plating upgrades soften every hit.

import { SHIP, WORLD } from './config.js';
import { logEvent, announce } from './state.js';

export function enginePower(state) {
  return 1 + state.upgrades.engine * 0.22;
}

export function fuelEfficiency(state) {
  return 1 - state.upgrades.engine * 0.13;
}

export function armour(state) {
  return 1 - state.upgrades.plating * 0.18;
}

export function stepShip(state, dt, input) {
  const ship = state.ship;
  const world = state.world;

  if (input.left) ship.angle -= SHIP.turnRate * dt;
  if (input.right) ship.angle += SHIP.turnRate * dt;

  ship.thrusting = false;
  ship.boosting = false;
  const wantThrust = input.thrust && ship.fuel > 0;
  const wantBoost = wantThrust && input.boost;
  if (wantThrust) {
    const power = SHIP.thrust * enginePower(state) * (wantBoost ? SHIP.boostMult : 1);
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    const burn = (wantBoost ? SHIP.boostBurn : SHIP.fuelBurn) * fuelEfficiency(state);
    ship.fuel = Math.max(0, ship.fuel - burn * dt);
    ship.thrusting = true;
    ship.boosting = wantBoost;
    spawnExhaust(state, wantBoost);
  }
  if (input.brake) {
    const f = Math.max(0, 1 - 2.6 * dt);
    ship.vx *= f;
    ship.vy *= f;
  }

  const drag = Math.max(0, 1 - SHIP.damping * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The Reach has edges; the dark beyond them is not modelled, so turn back.
  const m = 30;
  ship.x = Math.min(WORLD.size - m, Math.max(m, ship.x));
  ship.y = Math.min(WORLD.size - m, Math.max(m, ship.y));

  collideWithBodies(state, dt);
  collideWithAsteroids(state, dt);

  // The world turns slowly whether or not anyone is watching.
  for (const p of world.planets) p.angle += p.features.spin * dt;
  world.station.angle += 0.05 * dt;
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vrot * dt;
    if (a.hitFlash > 0) a.hitFlash -= dt;
  }
}

function spawnExhaust(state, boost) {
  const ship = state.ship;
  const back = ship.angle + Math.PI;
  state.particles.push({
    x: ship.x + Math.cos(back) * SHIP.radius,
    y: ship.y + Math.sin(back) * SHIP.radius,
    vx: ship.vx * 0.3 + Math.cos(back) * (boost ? 130 : 80) + (Math.random() - 0.5) * 22,
    vy: ship.vy * 0.3 + Math.sin(back) * (boost ? 130 : 80) + (Math.random() - 0.5) * 22,
    life: 0,
    maxLife: boost ? 0.55 : 0.4,
    size: boost ? 4.5 : 3,
    hue: boost ? 36 : 204,
  });
}

function hitHull(state, amount, what) {
  const ship = state.ship;
  if (state.time < ship.invulnerableUntil) return;
  const dmg = amount * armour(state);
  ship.hull = Math.max(0, ship.hull - dmg);
  ship.invulnerableUntil = state.time + 0.8;
  announce(state, `Hull struck ${what} — integrity ${Math.ceil(ship.hull)}%`, 2.2);
  if (ship.hull <= 0) {
    state.screen = 'wrecked';
    state.endedStats = endStats(state, 'The Mothlight broke up among the rocks of the Reach.');
    logEvent(state, 'The Mothlight is wrecked. The Reach keeps what it catches.');
  }
}

function collideWithBodies(state, dt) {
  const ship = state.ship;
  const bodies = [
    ...state.world.planets.map((p) => ({ x: p.x, y: p.y, r: p.r, name: p.name, solid: true })),
    { ...state.world.star, solid: true, name: 'Lumen Prime' },
    { ...state.world.station, solid: false, name: 'the Anchor' },
  ];
  for (const b of bodies) {
    const dx = ship.x - b.x;
    const dy = ship.y - b.y;
    const d = Math.hypot(dx, dy);
    const min = b.r + SHIP.radius;
    if (d >= min || d === 0) continue;
    const nx = dx / d;
    const ny = dy / d;
    ship.x = b.x + nx * min;
    ship.y = b.y + ny * min;
    const into = ship.vx * nx + ship.vy * ny;
    if (into < 0) {
      const speed = Math.hypot(ship.vx, ship.vy);
      ship.vx -= into * nx * 1.4;
      ship.vy -= into * ny * 1.4;
      if (b.solid && speed > 95) hitHull(state, (speed - 95) * 0.16, `on ${b.name}`);
    }
  }
}

function collideWithAsteroids(state, dt) {
  const ship = state.ship;
  for (const a of state.world.asteroids) {
    const dx = ship.x - a.x;
    const dy = ship.y - a.y;
    const min = a.r + SHIP.radius;
    if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
    const d = Math.hypot(dx, dy);
    if (d >= min || d === 0) continue;
    const nx = dx / d;
    const ny = dy / d;
    ship.x = a.x + nx * min;
    ship.y = a.y + ny * min;
    const relVx = ship.vx - a.vx;
    const relVy = ship.vy - a.vy;
    const into = relVx * nx + relVy * ny;
    if (into < 0) {
      ship.vx -= into * nx * 1.5;
      ship.vy -= into * ny * 1.5;
      a.hitFlash = 0.25;
      const speed = Math.abs(into);
      if (speed > 55) hitHull(state, (speed - 55) * 0.22, 'on an asteroid');
    }
  }
}

export function endStats(state, headline) {
  return {
    headline,
    sols: state.sols,
    charted: state.chartedCount,
    planets: state.world.planets.length,
    discoveries: state.discoveries,
    waystones: state.waystones,
    earned: state.earnedTotal,
  };
}

export function stepParticles(state, dt) {
  const ps = state.particles;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      ps.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  if (ps.length > 420) ps.splice(0, ps.length - 420);
}
