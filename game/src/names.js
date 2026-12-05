// names.js — the word banks Lumen Drift names its worlds and discoveries
// from. Everything here is invented for this game: the Reach, its planets,
// its ruins and the strange things a scanner can find sleeping on them.

export const NAME_HEAD = [
  'Thessa', 'Vael', 'Ondine', 'Karras', 'Mirel', 'Sova', 'Anthea', 'Ruven',
  'Calla', 'Ostara', 'Vey', 'Nahlia', 'Corin', 'Ysolt', 'Marren', 'Tova',
  'Aurel', 'Senna', 'Halloran', 'Ivara',
];

export const NAME_TAIL = [
  'Reach', 'Crown', 'Verge', 'Hollow', 'Drift', 'Mere', 'Spar', 'Anvil',
  'Lantern', 'Shallows', 'Throne', 'Garden', 'Pyre', 'Veil', 'Anchor',
];

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'];

// One signature discovery per planet, rolled when the world is grown. Each
// changes how that planet plays, which actions.js applies.
export const DISCOVERIES = {
  ember: [
    { id: 'magma-veins', text: 'Magma veins close to the surface — isotope yield doubled here.', effect: 'double:isotopes' },
    { id: 'sunken-forge', text: 'A sunken forge of the First Cartographers. Data cores in the slag.', effect: 'bonus:datacores:4' },
    { id: 'glass-dunes', text: 'Dunes of black glass, still warm. Shards form where lightning strikes them.', effect: 'bonus:shards:2' },
  ],
  frost: [
    { id: 'fuel-algae', text: 'Fuel algae under the ice! Harvesting here also refines fuel.', effect: 'fuel-on-harvest' },
    { id: 'frozen-choir', text: 'Wind through ice spires sounds like a choir. The crew hums along.', effect: 'none' },
    { id: 'buried-beacon', text: 'A buried beacon, still blinking after 300 years. Its memory is full of charts.', effect: 'bonus:datacores:3' },
  ],
  verdant: [
    { id: 'singing-orchard', text: 'An orchard of reed-trees that sing at dawn. Biomass beyond measure.', effect: 'double:biomass' },
    { id: 'mirror-lake', text: 'A lake so still it holds the stars at noon. The crew rests a while.', effect: 'none' },
    { id: 'spore-library', text: 'Spores that store scent like books. Scholars would pay for samples.', effect: 'bonus:datacores:3' },
  ],
  oceanic: [
    { id: 'fuel-algae', text: 'Fuel algae in the warm currents! Harvesting here also refines fuel.', effect: 'fuel-on-harvest' },
    { id: 'tide-cathedral', text: 'A reef shaped like a cathedral, grown around a wrecked shrine.', effect: 'bonus:shards:2' },
    { id: 'deep-garden', text: 'Gardens on the abyssal plain, lit by their own green fire.', effect: 'double:biomass' },
  ],
  barren: [
    { id: 'rich-veins', text: 'Rich veins of hull-grade alloy, barely buried. Double yield.', effect: 'double:alloys' },
    { id: 'cartographer-cache', text: 'A Cartographer cache: charts, cores and a very dry joke.', effect: 'bonus:datacores:3' },
    { id: 'standing-stones', text: 'Standing stones in a perfect ring. Nobody admits to feeling watched.', effect: 'none' },
  ],
  crystal: [
    { id: 'singing-crystals', text: 'Crystals that sing when the wind turns. Collectors pay dearly for song.', effect: 'double:shards' },
    { id: 'light-archive', text: 'An archive written in frozen light. Data cores, perfectly kept.', effect: 'bonus:datacores:5' },
    { id: 'prism-rain', text: 'Prism rain at the terminator — the whole horizon is a rainbow.', effect: 'none' },
  ],
  gasgiant: [
    { id: 'storm-choir', text: 'A storm the size of a continent, turning for a century.', effect: 'none' },
    { id: 'sky-whales', text: 'Sky-whales in the upper bands, singing to the ship. The crew sings back.', effect: 'none' },
    { id: 'dense-bands', text: 'Unusually dense bands — scooping here is rich work.', effect: 'double:isotopes' },
  ],
};

export const RUIN_NAMES = [
  'The Hollow Anchorage',
  'Shrine of the Ninth Cartographer',
  'The Wreck of the Cartographer\'s Promise',
];

export const RUIN_TEXTS = [
  'Inside, a Waystone still turns in its cradle, warm as a held hand.',
  'The shrine\'s altar holds a Waystone, humming the note the Gate answers to.',
  'Among the wreckage, a Waystone — and a log that ends mid-sentence: "we lit it, we—"',
];

export const LOG_LINES = {
  welcome: 'The Mothlight leaves the Lumen Anchor. The Reach is uncharted dark.',
  gateOpen: 'That is the third Waystone. The Lumen Gate is awake — fly north and light it.',
};
