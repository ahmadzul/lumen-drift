// worldgen.js — grows one Ashen Reach from a seed: the home star and its
// Anchor station, fourteen planets with their own yields and one sleeping
// discovery each, three ruins holding the Waystones, drifting asteroid
// fields, and the starfield the ship flies through.

import { makeRng, hashText } from './rng.js';
import { WORLD, PLANET_TYPES, GATE } from './config.js';
import { NAME_HEAD, NAME_TAIL, ROMAN, DISCOVERIES, RUIN_NAMES, RUIN_TEXTS } from './names.js';

const CENTRE = WORLD.size / 2;

function splitStock(rng, typeKey) {
  const profile = PLANET_TYPES[typeKey];
  const total = Math.round(rng.range(profile.stock[0], profile.stock[1]));
  const weights = Object.entries(profile.mix);
  const weightSum = weights.reduce((s, [, w]) => s + w, 0);
  const stock = {};
  let left = total;
  weights.forEach(([res, w], i) => {
    if (i === weights.length - 1) stock[res] = left;
    else {
      const take = Math.round((total * w) / weightSum * rng.range(0.8, 1.2));
      stock[res] = Math.min(take, left);
      left -= stock[res];
    }
  });
  return stock;
}

function placeClear(x, y, placed, minGap) {
  return placed.every((p) => Math.hypot(p.x - x, p.y - y) >= minGap + p.r);
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const placed = [{ x: CENTRE, y: CENTRE, r: 130 }]; // the home star's keep-out

  // --- planets -------------------------------------------------------------
  const typeKeys = Object.keys(PLANET_TYPES);
  const planets = [];
  const usedNames = new Set();
  for (let i = 0; i < WORLD.planetCount; i++) {
    const type = typeKeys[i % typeKeys.length] === 'gasgiant' && i % 7 !== 6
      ? rng.pick(typeKeys.filter((t) => t !== 'gasgiant'))
      : typeKeys[(i * 3 + Math.floor(rng.next() * 3)) % typeKeys.length];
    let name;
    do {
      name = `${rng.pick(NAME_HEAD)} ${rng.pick(NAME_TAIL)} ${ROMAN[i % ROMAN.length]}`;
    } while (usedNames.has(name));
    usedNames.add(name);

    const radius = type === 'gasgiant' ? rng.range(86, 110) : rng.range(38, 64);
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = rng.range(420, WORLD.size - 420);
      y = rng.range(420, WORLD.size - 420);
      tries++;
    } while (!placeClear(x, y, placed, 430) && tries < 300);
    placed.push({ x, y, r: radius });

    const local = makeRng(hashText(name) ^ seed);
    const discovery = local.pick(DISCOVERIES[type]);
    planets.push({
      id: i,
      name,
      type,
      typeLabel: PLANET_TYPES[type].label,
      hue: PLANET_TYPES[type].hue + local.range(-12, 12),
      sat: PLANET_TYPES[type].sat,
      x, y, r: radius,
      stock: splitStock(local, type),
      discovery,
      features: {
        craters: Array.from({ length: local.int(4, 9) }, () => ({
          a: local.range(0, Math.PI * 2), d: local.range(0.15, 0.8), s: local.range(0.08, 0.22),
        })),
        bands: local.int(3, 6),
        hasRing: type === 'gasgiant' || local.chance(0.22),
        capSize: type === 'frost' ? local.range(0.3, 0.5) : local.range(0.1, 0.25),
        spin: local.range(-0.02, 0.02),
      },
      scanned: false,
      angle: 0,
    });
  }

  // --- ruins, each holding one Waystone ------------------------------------
  const ruins = [];
  for (let i = 0; i < WORLD.ruinCount; i++) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = rng.range(500, WORLD.size - 500);
      y = rng.range(500, WORLD.size - 500);
      tries++;
    } while (!placeClear(x, y, placed, 380) && tries < 300);
    placed.push({ x, y, r: 40 });
    ruins.push({
      id: i,
      name: RUIN_NAMES[i],
      text: RUIN_TEXTS[i],
      x, y, r: 34,
      searched: false,
      angle: rng.range(0, Math.PI * 2),
    });
  }

  // --- asteroid fields -------------------------------------------------------
  const fields = [];
  const asteroids = [];
  for (let f = 0; f < WORLD.asteroidFields; f++) {
    let fx = 0;
    let fy = 0;
    let tries = 0;
    do {
      fx = rng.range(700, WORLD.size - 700);
      fy = rng.range(700, WORLD.size - 700);
      tries++;
    } while (Math.hypot(fx - CENTRE, fy - CENTRE) < 800 && tries < 200);
    fields.push({ x: fx, y: fy, r: 330 });
    for (let i = 0; i < WORLD.asteroidsPerField; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(0, 310);
      asteroids.push({
        x: fx + Math.cos(a) * d,
        y: fy + Math.sin(a) * d,
        vx: rng.range(-6, 6),
        vy: rng.range(-6, 6),
        r: rng.range(9, 26),
        rot: rng.range(0, Math.PI * 2),
        vrot: rng.range(-0.4, 0.4),
        jag: Array.from({ length: 8 }, () => rng.range(0.72, 1.15)),
        hitFlash: 0,
      });
    }
  }

  // --- backdrop: star layers and nebulae ------------------------------------
  const starLayers = [0.25, 0.5, 0.8].map((parallax, li) => ({
    parallax,
    stars: Array.from({ length: 260 - li * 40 }, () => ({
      x: rng.range(0, WORLD.size),
      y: rng.range(0, WORLD.size),
      s: rng.range(0.6, li === 2 ? 2.4 : 1.6),
      tw: rng.range(0, Math.PI * 2),
    })),
  }));
  const nebulae = Array.from({ length: 9 }, () => ({
    x: rng.range(0, WORLD.size),
    y: rng.range(0, WORLD.size),
    r: rng.range(420, 900),
    hue: rng.pick([262, 199, 318, 174, 222]),
    alpha: rng.range(0.05, 0.11),
  }));

  return {
    seed,
    star: { x: CENTRE, y: CENTRE, r: 92, name: 'Lumen Prime' },
    station: { x: CENTRE + 235, y: CENTRE - 60, r: 46, name: 'The Lumen Anchor', angle: 0 },
    planets,
    ruins,
    fields,
    asteroids,
    starLayers,
    nebulae,
    gate: { x: GATE.x, y: GATE.y, r: 64, lit: false },
  };
}
