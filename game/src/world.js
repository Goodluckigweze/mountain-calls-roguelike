// world.js — generates the seeded mountain pass: nine connected regions in a
// serpentine, gear that gates danger, one hermit with a true clue, and the
// storm that changes the pass for the walk home. Layout guarantees a route;
// the seed chooses the quest, gear spots, scatter and inhabitants.

import { W, H, REGIONS, REGION_CENTRE, QUESTS, GEAR, ENEMIES, regionAt } from './config.js';
import { createRandom, questForSeed } from './random.js';

export const idx = (x, y) => y * W + x;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

/** Serpentine gaps between regions, plus three gear-gated shortcuts. */
const GAPS = [
  [17, 22], [35, 22], [49, 17], [35, 13], [17, 13], [8, 8], [17, 4], [35, 4],
];
const SHORTCUTS = [
  { at: [26, 17], tile: 'x', label: 'cursed drop 5>2 (ward)' },
  { at: [26, 8], tile: 'O', label: 'chasm drop 5>8 (rope)' },
  { at: [44, 8], tile: 'S', label: 'ice wall 4>9 (crampons)' },
];

/** Candidate spots per gear item; the seed picks one, the clue names its region. */
const GEAR_SPOTS = {
  rope:     [[5, 20], [11, 24], [3, 23]],
  ration:   [[12, 20], [24, 24], [6, 11], [12, 6]],
  spear:    [[39, 20], [41, 24], [38, 21]],
  ward:     [[47, 11], [50, 15], [41, 10]],
  horn:     [[40, 15], [51, 11], [39, 12]],
  salt:     [[29, 15], [31, 11], [23, 15]],
  crampons: [[22, 11], [20, 15], [30, 10]],
  lantern:  [[5, 11], [11, 15], [4, 15]],
};

const ENEMY_SPOTS = [
  ['wolf', 31, 20], ['wolf', 46, 14], ['wolf', 41, 11],
  ['bandit', 27, 15], ['wraith', 24, 12], ['wolf', 10, 15],
  ['troll', 11, 3], ['bat', 23, 3], ['bat', 30, 6], ['wolf', 48, 21],
];

function carvePath(tiles, x0, y0, x1, y1) {
  let x = x0; let y = y0;
  const step = () => { tiles[idx(x, y)] = '.'; };
  step();
  while (x !== x1) { x += Math.sign(x1 - x); step(); }
  while (y !== y1) { y += Math.sign(y1 - y); step(); }
}

export function generateWorld(seed) {
  const rng = createRandom(seed * 2654435761);
  const quest = questForSeed(seed);
  const tiles = new Array(W * H).fill(',');

  // Region ground cover, seeded scatter inside each region's character.
  const cover = {
    1: [',', ',', '.', 'T'], 2: [',', '.', ',', 'T'], 3: ['%', ',', '.', '%'],
    4: ['T', 'T', ',', '.'], 5: [',', 'x', ',', '.'], 6: ['*', '*', '.', '%'],
    7: ['*', '*', '*', '.'], 8: ['.', '.', '%', ','], 9: ['*', '%', '.', '*'],
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      tiles[idx(x, y)] = rng.pick(cover[regionAt(x, y)]);
    }
  }

  // Mountain walls between regions, with the serpentine gaps and shortcuts.
  for (let y = 0; y < H; y++) { tiles[idx(17, y)] = '^'; tiles[idx(35, y)] = '^'; }
  for (let x = 0; x < W; x++) { tiles[idx(x, 8)] = '^'; tiles[idx(x, 17)] = '^'; }
  for (let x = 0; x < W; x++) { tiles[idx(x, 0)] = '^'; tiles[idx(x, H - 1)] = '^'; }
  for (let y = 0; y < H; y++) { tiles[idx(0, y)] = '^'; tiles[idx(W - 1, y)] = '^'; }
  for (const [x, y] of GAPS) tiles[idx(x, y)] = '.';
  for (const s of SHORTCUTS) tiles[idx(s.at[0], s.at[1])] = s.tile;

  // The walked route, centre to centre through every gap, is always open path.
  const route = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((r) => REGION_CENTRE[r]);
  const waypoints = [
    [8, 22], [17, 22], [26, 22], [35, 22], [42, 22], [49, 22], [49, 17],
    [44, 13], [35, 13], [26, 13], [17, 13], [13, 13], [8, 13], [8, 8],
    [8, 4], [17, 4], [26, 4], [35, 4], [44, 4],
  ];
  for (let i = 0; i + 1 < waypoints.length; i++) {
    carvePath(tiles, waypoints[i][0], waypoints[i][1], waypoints[i + 1][0], waypoints[i + 1][1]);
  }
  void route;

  // Region features that gate danger.
  // Hermit Ford: a stream with one bridge.
  for (let y = 18; y <= 25; y++) tiles[idx(28, y)] = '~';
  tiles[idx(28, 22)] = '=';
  // Chasm Shelf: a chasm column, crossable at the path only with rope.
  for (let y = 18; y <= 25; y++) tiles[idx(45, y)] = 'O';
  // Cursed Hollow: a cursed patch across the main path; detour north or ward up.
  for (let y = 12; y <= 14; y++) for (let x = 24; x <= 28; x++) tiles[idx(x, y)] = 'x';
  tiles[idx(26, 13)] = 'x';
  // Ice Slope: a steep-ice band; crampons cross anywhere, others walk the south scree.
  for (let y = 9; y <= 15; y++) tiles[idx(12, y)] = 'S';
  tiles[idx(12, 16)] = '%';
  // Summit Shrine: steps, and for the relic a chasm ledge that wants rope.
  tiles[idx(46, 4)] = '+'; tiles[idx(47, 4)] = quest === 'relic' ? 'O' : '+';
  tiles[idx(48, 4)] = '+';
  // Home gate.
  tiles[idx(2, 22)] = 'G';
  // Scree high ground near wolf country, for tactical footing.
  tiles[idx(45, 15)] = '%'; tiles[idx(40, 12)] = '%'; tiles[idx(30, 21)] = '%';

  // Gear on the ground. Rations are plentiful; the rest is one each, so the
  // four-slot pack forces a real choice about what to carry up the mountain.
  const items = [];
  for (const [kind, spots] of Object.entries(GEAR_SPOTS)) {
    if (kind === 'ration') {
      for (const [x, y] of spots) items.push({ kind, x, y });
    } else {
      const [x, y] = rng.pick(spots);
      items.push({ kind, x, y });
      if (tiles[idx(x, y)] === '^') tiles[idx(x, y)] = '.';
    }
  }

  const enemies = ENEMY_SPOTS.map(([kind, x, y], i) => ({
    id: i, kind, x, y, hp: ENEMIES[kind].hp, maxHp: ENEMIES[kind].hp,
    awake: false, fled: 0, alive: true,
  }));

  const hermit = { x: 23, y: 20 };
  const objective = { x: 49, y: 4, kind: quest, done: false };
  if (quest === 'beast') {
    enemies.push({
      id: enemies.length, kind: 'beast', x: 49, y: 4,
      hp: ENEMIES.beast.hp, maxHp: ENEMIES.beast.hp, awake: false, fled: 0, alive: true,
    });
  }

  // The true clue: built from the actual placement, so it is always true.
  // The curse needs two items, so its clue names both regions: the ward
  // charm that lets you approach, and the salt that finishes the Stone.
  const keyItem = items.find((i) => i.kind === QUESTS[quest].keyGear);
  const keyRegion = regionAt(keyItem.x, keyItem.y);
  const saltItem = items.find((i) => i.kind === 'salt');
  const saltRegion = regionAt(saltItem.x, saltItem.y);
  const gearLine = quest === 'curse'
    ? `"The ${GEAR[QUESTS[quest].keyGear].name} lies in Region ${keyRegion}, ${REGIONS[keyRegion].name};`
      + ` the Salt Pouch in Region ${saltRegion}, ${REGIONS[saltRegion].name}."`
    : `"The ${GEAR[QUESTS[quest].keyGear].name} lies in Region ${keyRegion}, ${REGIONS[keyRegion].name}."`;
  const clue = [
    `Hermit: "${QUESTS[quest].weakness}."`,
    gearLine,
    '"And hear this: when it is done, storm floods my ford and rock falls',
    'between Pine Hollow and the Cursed Hollow. Keep your rope for home."',
  ].join('\n');

  return {
    seed, quest, tiles, items, enemies, hermit, objective, clue,
    keyRegion, shortcuts: SHORTCUTS, storm: false, changed: [],
  };
}

/**
 * The pass changes for the walk home: storm, a rockfall sealing the 4-5 gap
 * (forcing the cursed 5>2 drop), the ford bridge washed out, fresh wolves.
 * Every word of the hermit's clue comes true.
 */
export function changePassForReturn(world, rng) {
  world.storm = true;
  world.tiles[idx(35, 13)] = '#';
  world.tiles[idx(34, 13)] = '#';
  world.tiles[idx(28, 22)] = '~';
  for (let y = 18; y <= 25; y++) if (world.tiles[idx(28, y)] === '.') world.tiles[idx(28, y)] = '~';
  // Storm snow creeps over the high regions.
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const r = regionAt(x, y);
      if (r >= 6 && world.tiles[idx(x, y)] === ',' && rng.chance(0.6)) world.tiles[idx(x, y)] = '*';
    }
  }
  const fresh = [['wolf', 42, 23], ['wolf', 24, 23], ['bandit', 30, 19]];
  for (const [kind, x, y] of fresh) {
    world.enemies.push({
      id: world.enemies.length, kind, x, y, hp: ENEMIES[kind].hp,
      maxHp: ENEMIES[kind].hp, awake: true, fled: 0, alive: true,
    });
  }
  world.changed = [
    'STORM: snow and wind over the high pass',
    'ROCKFALL: Pine Hollow gap sealed (4-5)',
    'FLOOD: Hermit Ford bridge washed out',
    'Fresh wolves hunt the low regions',
  ];
}
