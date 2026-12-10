// config.js — every tuning number, name and colour for When the Mountain Calls.
// The pass is one 54x27 ASCII map: nine regions in a 3x3 grid, walked in a
// serpentine from the Trailhead (1) to the Summit Shrine (9) and back again.

export const W = 54;
export const H = 27;
export const REGION_W = 18;
export const REGION_H = 9;

/** Region number (1..9) for a tile. Bottom row runs 1-2-3, middle 6-5-4, top 7-8-9. */
export function regionAt(x, y) {
  const col = Math.min(2, Math.max(0, Math.floor(x / REGION_W)));
  const row = Math.min(2, Math.max(0, Math.floor(y / REGION_H))); // 0 top, 2 bottom
  const table = [
    [7, 8, 9],
    [6, 5, 4],
    [1, 2, 3],
  ];
  return table[row][col];
}

export const REGIONS = {
  1: { name: 'Trailhead', tint: '#1d2b1e', note: 'the gate home' },
  2: { name: 'Hermit Ford', tint: '#1c2a30', note: 'a true clue lives here' },
  3: { name: 'Chasm Shelf', tint: '#2b2418', note: 'rope country' },
  4: { name: 'Pine Hollow', tint: '#16281c', note: 'wolves den here' },
  5: { name: 'Cursed Hollow', tint: '#2a1a30', note: 'ward or bleed' },
  6: { name: 'Ice Slope', tint: '#1a2c38', note: 'crampons bite here' },
  7: { name: 'Frost Shoulder', tint: '#22303c', note: 'the troll tolls here' },
  8: { name: 'Dark Cave', tint: '#14141c', note: 'lantern country' },
  9: { name: 'Summit Shrine', tint: '#33291a', note: 'the quest ends here' },
};

/** Centre tile of each region, used for labels, the compass and path carving. */
export const REGION_CENTRE = {
  1: [8, 22], 2: [26, 22], 3: [44, 22],
  4: [44, 13], 5: [26, 13], 6: [8, 13],
  7: [8, 4], 8: [26, 4], 9: [44, 4],
};

export const QUESTS = {
  relic: {
    title: 'RECOVER THE RELIC',
    verb: 'Take the Sun Relic from the Summit Shrine and carry it home to the gate.',
    objectiveGlyph: 'R',
    objectiveName: 'Sun Relic',
    keyGear: 'rope',
    weakness: 'the shrine ledge is a chasm jump: only a rope rigged across it gets you to the Relic',
  },
  curse: {
    title: 'BREAK THE CURSE',
    verb: 'Shatter the Curse Stone on the Summit Shrine, then walk home alive.',
    objectiveGlyph: 'C',
    objectiveName: 'Curse Stone',
    keyGear: 'ward',
    weakness: 'the Stone drinks unwarded blood: carry the ward charm, and salt to finish it',
  },
  beast: {
    title: 'DRIVE OUT THE BEAST',
    verb: 'Drive the Summit Beast from its shrine lair, then walk home alive.',
    objectiveGlyph: 'B',
    objectiveName: 'Summit Beast',
    keyGear: 'spear',
    weakness: 'bare hands only anger it: a spear at reach is how the Beast is driven out',
  },
};

/** Gear is the game: a pack of four slots, and every item opens or closes a door. */
export const PACK_SLOTS = 4;
export const GEAR = {
  rope:     { glyph: 'r', name: 'Rope',       use: 'cross chasms, ford floods' },
  lantern:  { glyph: 'l', name: 'Lantern',    use: 'see in Dark Cave, flare bats' },
  spear:    { glyph: '/', name: 'Spear',      use: 'strike 4-6, face the Beast' },
  ward:     { glyph: 'o', name: 'Ward Charm', use: 'cursed ground cannot bite' },
  crampons: { glyph: 'k', name: 'Crampons',   use: 'climb steep ice safely' },
  horn:     { glyph: 'h', name: 'Horn',       use: 'scare beasts, wakes others' },
  salt:     { glyph: 's', name: 'Salt Pouch', use: 'break Curse Stone, burn wraiths' },
  ration:   { glyph: 'f', name: 'Ration',     use: 'eat +6 HP, or throw to feed' },
  // The quest prize itself: it takes a pack slot and cannot be dropped.
  relic:    { glyph: 'R', name: 'Sun Relic',  use: 'carry home, cannot drop' },
};

export const ENEMIES = {
  wolf:   { glyph: 'w', name: 'Pass Wolf',   hp: 6,  dmg: [1, 2], speed: 1, note: 'hungry, easily fed' },
  bandit: { glyph: 'b', name: 'Toll Bandit', hp: 9,  dmg: [1, 3], speed: 1, note: 'wants your pack' },
  bat:    { glyph: 'v', name: 'Cave Bat',    hp: 4,  dmg: [1, 2], speed: 1, note: 'hates lantern light' },
  wraith: { glyph: 'W', name: 'Hollow Wraith', hp: 8,  dmg: [2, 3], speed: 1, note: 'salt burns it' },
  // '&', not 'T': T is pine cover, and the two must never read as one tile.
  troll:  { glyph: '&', name: 'Frost Troll', hp: 12, dmg: [2, 3], speed: 1, note: 'slow, thick hide' },
  beast:  { glyph: 'B', name: 'Summit Beast', hp: 14, dmg: [2, 4], speed: 1, note: 'the quest itself' },
};

export const PLAYER = { hp: 22, bareDmg: [2, 3], spearDmg: [4, 6] };

/** Terrain glyphs: what the tile does is printed in the legend and the tile line. */
export const TERRAIN = {
  '^': { name: 'mountain wall', color: '#8a93a6', solid: true },
  '#': { name: 'rockfall', color: '#c9a86a', solid: true },
  '.': { name: 'pass path', color: '#9db38a' },
  ',': { name: 'alpine grass', color: '#5f7d4f' },
  'T': { name: 'pine cover (+1 guard)', color: '#3f9e5f', cover: 1 },
  '%': { name: 'scree high ground (+1 strike)', color: '#d8c690', high: 1 },
  '~': { name: 'cold stream', color: '#4fa3c9' },
  '=': { name: 'ford bridge', color: '#c98f4f' },
  'O': { name: 'chasm (rope or fall)', color: '#e5534b' },
  '*': { name: 'snow and ice', color: '#cfe8f5' },
  'S': { name: 'steep ice (crampons or slide)', color: '#9fd4ee' },
  'x': { name: 'cursed ground (ward or bleed)', color: '#c77dff' },
  'G': { name: 'home gate', color: '#ffd94f' },
  '+': { name: 'shrine steps', color: '#f2c94c' },
};

export const PALETTE = {
  bg: '#0d1117',
  panel: '#161c26',
  panelEdge: '#2c3648',
  text: '#eef1f5',
  muted: '#93a0b4',
  gold: '#ffd94f',
  danger: '#ff7b72',
  good: '#7ee787',
  clue: '#79c0ff',
  player: '#ffffff',
};

export const FONT = 'ui-monospace, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace';
export const CREDITS = 'Original ASCII art and code, drawn for this game. No external assets.';
