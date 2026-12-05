// config.js — the tuning table for Lumen Drift: world size, ship handling,
// resource prices, planet type profiles and the upgrade catalogue. Keeping
// every number here means the rest of the code talks about names, not magic
// figures.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const WORLD = {
  size: 6400, // the Reach is a square of star-stuff, this many units a side
  planetCount: 14,
  ruinCount: 3,
  asteroidFields: 3,
  asteroidsPerField: 26,
};

export const SHIP = {
  radius: 13,
  thrust: 150, // units / s^2 from the main drive
  boostMult: 1.9,
  turnRate: 3.4, // radians / s
  damping: 0.32, // gentle drag so drifting settles instead of sliding forever
  startFuel: 100,
  maxFuel: 100,
  startHull: 100,
  maxHull: 100,
  startCargo: 40,
  startCredits: 60,
  fuelBurn: 1.7, // per second of main thrust
  boostBurn: 3.4,
  scanSeconds: 2.6,
  harvestSeconds: 3.2,
};

export const PRICES = {
  alloys: 6,
  isotopes: 11,
  biomass: 8,
  datacores: 16,
  shards: 30,
  fuelPerUnit: 1,
  repairPerUnit: 2,
};

// What each kind of world tends to hold. `stock` is the total harvestable
// amount across all resources; the mix weights decide the split.
export const PLANET_TYPES = {
  ember:   { label: 'Ember world',  mix: { isotopes: 5, alloys: 2, shards: 1 },            stock: [16, 26], hue: 18,  sat: 78 },
  frost:   { label: 'Frost world',  mix: { isotopes: 4, biomass: 1, datacores: 1 },        stock: [14, 24], hue: 199, sat: 55 },
  verdant: { label: 'Verdant world', mix: { biomass: 6, isotopes: 1, datacores: 1 },       stock: [16, 26], hue: 128, sat: 52 },
  oceanic: { label: 'Ocean world',  mix: { biomass: 4, isotopes: 2, shards: 1 },           stock: [15, 25], hue: 214, sat: 72 },
  barren:  { label: 'Barren world', mix: { alloys: 6, isotopes: 1 },                       stock: [15, 24], hue: 36,  sat: 26 },
  crystal: { label: 'Crystal world', mix: { shards: 4, datacores: 3, isotopes: 1 },        stock: [12, 20], hue: 276, sat: 60 },
  gasgiant:{ label: 'Gas giant',    mix: { isotopes: 3, biomass: 1 },                      stock: [18, 28], hue: 262, sat: 45 },
};

export const RESOURCE_LABELS = {
  alloys: 'Alloys',
  isotopes: 'Isotopes',
  biomass: 'Biomass',
  datacores: 'Data cores',
  shards: 'Lumen shards',
};

// Depot upgrades: three tiers each, bought with credits at the Lumen Anchor.
// `apply` names are resolved in actions.js so this table stays pure data.
export const UPGRADES = [
  { id: 'engine',  name: 'Engine',  blurb: 'Faster drive, thriftier burn', costs: [90, 170, 300] },
  { id: 'hold',    name: 'Cargo hold', blurb: 'Carry more of the Reach',   costs: [80, 150, 260] },
  { id: 'scanner', name: 'Scanner', blurb: 'Reach further with every ping', costs: [70, 140, 240] },
  { id: 'plating', name: 'Plating', blurb: 'A tougher hull for rough rock', costs: [85, 160, 280] },
];

export const GATE = { x: WORLD.size / 2, y: 260 }; // the Lumen Gate waits at the north edge
