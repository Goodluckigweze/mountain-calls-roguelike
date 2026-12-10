// rules.js — the turn engine. Keyboard turns move @; gear gates danger;
// bumping a creature opens a tactical encounter with printed odds and costs;
// death ends the run and the outcome is reported either way.

import { W, H, QUESTS, GEAR, ENEMIES, PLAYER, PACK_SLOTS, TERRAIN, regionAt, REGIONS } from './config.js';
import { generateWorld, changePassForReturn, idx, inBounds } from './world.js';
import { createRandom } from './random.js';

export function newGame(seed) {
  const world = generateWorld(seed);
  return {
    seed, world, rng: createRandom(seed * 97 + 13),
    player: { x: 3, y: 22, hp: PLAYER.hp, maxHp: PLAYER.hp },
    pack: [], turn: 0, log: [], encounter: null, over: null,
    clueHeard: false, objectiveDone: false, visited: new Set([1]),
    kills: 0, fled: 0, fed: 0, cause: '',
  };
}

export const tileAt = (s, x, y) => (inBounds(x, y) ? s.world.tiles[idx(x, y)] : '^');
export const has = (s, kind) => s.pack.includes(kind);
export const enemyAt = (s, x, y) => s.world.enemies.find((e) => e.alive && e.x === x && e.y === y);
export const itemAt = (s, x, y) => s.world.items.find((i) => i.x === x && i.y === y);

export function say(s, text, tone = '') {
  s.log.push({ text, tone });
  if (s.log.length > 40) s.log.shift();
}

/** Can @ stand on this tile, given the gear carried? Returns '' or the reason not. */
export function blockedReason(s, x, y) {
  const t = tileAt(s, x, y);
  if (t === '^') return 'Mountain wall. The pass goes through the gaps.';
  if (t === '#') return 'Rockfall. This gap is sealed now.';
  if (t === 'O' && !has(s, 'rope')) return 'Chasm! No rope in your pack: rig one across, or turn back.';
  if (t === 'S' && !has(s, 'crampons')) return 'Steep ice. Without crampons you would slide: walk the south scree.';
  return '';
}

function hurt(s, amount, cause) {
  s.player.hp -= amount;
  if (s.player.hp <= 0 && !s.over) {
    s.player.hp = 0;
    s.cause = cause;
    s.over = 'dead';
    say(s, `You die: ${cause}.`, 'bad');
  }
}

function pickup(s) {
  const item = itemAt(s, s.player.x, s.player.y);
  if (!item) return;
  if (s.pack.length >= PACK_SLOTS) {
    say(s, `Pack full (${PACK_SLOTS}). The ${GEAR[item.kind].name} stays: X drops gear, then G grabs.`, 'warn');
    return;
  }
  s.pack.push(item.kind);
  s.world.items = s.world.items.filter((i) => i !== item);
  say(s, `Picked up ${GEAR[item.kind].name}: ${GEAR[item.kind].use}.`, 'good');
}

export function dropLast(s) {
  if (!s.pack.length) { say(s, 'Pack is empty.'); return; }
  // The Sun Relic is never dropped: X sheds the newest other gear instead,
  // so carrying the prize home cannot be undone by one stray keypress.
  const i = s.pack.map((kind, at) => [kind, at]).filter(([kind]) => kind !== 'relic').pop()?.[1];
  if (i === undefined) { say(s, 'Only the Sun Relic is in your pack, and it cannot be dropped.', 'warn'); return; }
  const [kind] = s.pack.splice(i, 1);
  s.world.items.push({ kind, x: s.player.x, y: s.player.y });
  say(s, `Dropped ${GEAR[kind].name} here. Pack ${s.pack.length}/${PACK_SLOTS}.`, 'warn');
}

export function grabHere(s) {
  // G beside the shrine reaches for the objective FIRST, so freeing a pack
  // slot next to the Relic is enough: the gear just dropped at your feet
  // is not grabbed back before the prize can take the slot.
  tryObjective(s);
  pickup(s);
}

/** Drop one named item from the pack onto the ground here. */
export function dropKind(s, kind) {
  if (kind === 'relic') { say(s, 'The Sun Relic cannot be dropped. Carry it home.', 'warn'); return false; }
  const i = s.pack.indexOf(kind);
  if (i === -1) return false;
  s.pack.splice(i, 1);
  s.world.items.push({ kind, x: s.player.x, y: s.player.y });
  say(s, `Dropped ${GEAR[kind].name} here. Pack ${s.pack.length}/${PACK_SLOTS}.`, 'warn');
  return true;
}

export function eatRation(s) {
  const i = s.pack.indexOf('ration');
  if (i === -1) { say(s, 'No ration to eat. Throwing one to a wolf is the other use.'); return; }
  if (s.player.hp >= s.player.maxHp) { say(s, 'Already at full health; save the ration.'); return; }
  s.pack.splice(i, 1);
  s.player.hp = Math.min(s.player.maxHp, s.player.hp + 6);
  say(s, `You eat a ration. HP ${s.player.hp}/${s.player.maxHp}.`, 'good');
  endTurn(s);
}

function completeObjective(s) {
  s.objectiveDone = true;
  s.world.objective.done = true;
  const q = QUESTS[s.world.quest];
  say(s, `QUEST DONE: ${q.title}. Now walk home to the gate in Region 1.`, 'good');
  changePassForReturn(s.world, s.rng);
  for (const line of s.world.changed) say(s, line, 'warn');
  say(s, 'The hermit told true. The pass has changed behind you.', 'clue');
}

function tryObjective(s) {
  const o = s.world.objective;
  if (s.objectiveDone) return false;
  if (Math.abs(s.player.x - o.x) + Math.abs(s.player.y - o.y) > 1) return false;
  if (s.world.quest === 'relic') {
    if (s.player.x === o.x && s.player.y === o.y) return false;
    if (!has(s, 'rope')) { say(s, 'The Relic sits over a chasm ledge. Rope, or nothing.', 'warn'); return true; }
    // The Relic is real cargo: it occupies one of the four pack slots, so a
    // full pack refuses it until something else is left behind.
    if (s.pack.length >= PACK_SLOTS) {
      say(s, `Pack full (${PACK_SLOTS}/${PACK_SLOTS}): the Sun Relic needs a slot. X drops other gear, then G takes it.`, 'warn');
      return true;
    }
    s.pack.push('relic');
    say(s, 'You rig the rope and take the Sun Relic. It is warm as bread, and it fills a pack slot.', 'good');
    completeObjective(s);
    return true;
  }
  if (s.world.quest === 'curse') {
    if (!has(s, 'ward')) { say(s, 'The Curse Stone drinks at you. Unwarded, it would kill. Find the ward charm.', 'warn'); hurt(s, 2, 'the unwarded Curse Stone'); return true; }
    if (!has(s, 'salt')) { say(s, 'Ward held, but the Stone needs salt to finish. The clue said so.', 'warn'); return true; }
    s.pack.splice(s.pack.indexOf('salt'), 1);
    say(s, 'Salt on the Stone, ward raised: the curse breaks like ice on a pond.', 'good');
    completeObjective(s);
    return true;
  }
  return false; // beast: handled as an encounter
}

/** One keyboard turn: move, bump, talk, pick up, and let the pass answer. */
export function movePlayer(s, dx, dy) {
  if (s.over || s.encounter) return;
  const nx = s.player.x + dx;
  const ny = s.player.y + dy;

  // No corner-cutting: a diagonal step needs BOTH orthogonal neighbours
  // open, so walls, chasms, creatures and the hermit cannot be slipped past
  // through the seam between two tiles.
  if (dx && dy) {
    const sideOpen = (x, y) => !blockedReason(s, x, y) && !enemyAt(s, x, y)
      && !(x === s.world.hermit.x && y === s.world.hermit.y);
    if (!sideOpen(s.player.x + dx, s.player.y) || !sideOpen(s.player.x, s.player.y + dy)) {
      say(s, 'No corner-cutting: a diagonal needs both side tiles open.', 'warn');
      return;
    }
  }

  const foe = enemyAt(s, nx, ny);
  if (foe) { openEncounter(s, foe); return; }

  const hermit = s.world.hermit;
  if (nx === hermit.x && ny === hermit.y) {
    if (!s.clueHeard) {
      s.clueHeard = true;
      for (const line of s.world.clue.split('\n')) say(s, line, 'clue');
    } else say(s, 'Hermit: "The clue stands. Gear first, glory second."', 'clue');
    endTurn(s);
    return;
  }

  const why = blockedReason(s, nx, ny);
  if (why) { say(s, why, 'warn'); return; }

  const t = tileAt(s, nx, ny);
  s.player.x = nx; s.player.y = ny;
  s.turn++;
  const region = regionAt(nx, ny);
  if (!s.visited.has(region)) {
    s.visited.add(region);
    say(s, `Region ${region}/9: ${REGIONS[region].name}, ${REGIONS[region].note}.`, 'good');
  }
  if (t === 'O') say(s, 'Rope rigged, you cross the chasm hand over hand.');
  if (t === 'S') say(s, 'Crampons bite. The steep ice is a staircase.');
  if (t === '~') {
    if (has(s, 'rope')) say(s, 'Rope around a pine, you ford the flood safely.');
    else { say(s, 'You swim the flood and the cold takes its toll: -3 HP.', 'bad'); hurt(s, 3, 'the flooded ford'); }
  }
  if (t === 'x' && !has(s, 'ward')) {
    say(s, 'Cursed ground bites: -1 HP. A ward charm would stop this.', 'bad');
    hurt(s, 1, 'cursed ground without a ward');
  }
  if (region === 8 && !has(s, 'lantern')) {
    // The lantern is a real gate, not just a longer view: groping through
    // the Dark Cave without one risks a stumble on every step.
    if (s.rng.chance(0.3)) {
      say(s, 'Dark Cave: you stumble blind over cave rock: -1 HP. A lantern would show the way.', 'bad');
      hurt(s, 1, 'stumbling blind in the Dark Cave without a lantern');
    } else if (s.turn % 3 === 0) {
      say(s, 'Dark Cave: something brushes past in the black. A lantern would show it.', 'warn');
    }
  }
  pickup(s);
  if (tryObjective(s)) { /* objective handled */ }
  if (t === 'G' && s.objectiveDone && !s.over) {
    // Recovering the Relic means bringing it home: the gate alone, with the
    // prize left up the mountain, is not a win.
    if (s.world.quest === 'relic' && !has(s, 'relic')) {
      say(s, 'The home gate, but your pack holds no Sun Relic. No prize, no win: go back for it.', 'warn');
      if (!s.over) enemyTurn(s);
      return;
    }
    s.over = 'won';
    say(s, 'Home through the gate. The mountain lets you go.', 'good');
    return;
  }
  if (t === 'G' && !s.objectiveDone) say(s, 'The home gate. The quest is still up the mountain.', 'warn');
  if (!s.over) enemyTurn(s);
}

function enemyTurn(s) {
  for (const e of s.world.enemies) {
    if (!e.alive || s.over) continue;
    const dist = Math.abs(e.x - s.player.x) + Math.abs(e.y - s.player.y);
    if (e.fled > 0) { e.fled--; stepAway(s, e); continue; }
    // Creatures guard their own region: they wake when you enter it, not
    // through a mountain wall from the next valley over.
    if (dist <= 6 && regionAt(e.x, e.y) === regionAt(s.player.x, s.player.y)) e.awake = true;
    if (!e.awake) continue;
    if (dist > 1 && regionAt(e.x, e.y) !== regionAt(s.player.x, s.player.y)) continue;
    if (dist === 1) {
      const cover = TERRAIN[tileAt(s, s.player.x, s.player.y)]?.cover || 0;
      let dmg = s.rng.int(ENEMIES[e.kind].dmg[0], ENEMIES[e.kind].dmg[1]) - cover;
      dmg = Math.max(0, dmg);
      say(s, `${ENEMIES[e.kind].name} hits you for ${dmg}${cover ? ' (pine cover saved 1)' : ''}.`, 'bad');
      hurt(s, dmg, `a ${ENEMIES[e.kind].name}`);
    } else {
      stepToward(s, e);
    }
  }
}

function passableForEnemy(s, x, y) {
  const t = tileAt(s, x, y);
  return t !== '^' && t !== '#' && t !== 'O' && !enemyAt(s, x, y)
    && !(x === s.player.x && y === s.player.y)
    && !(x === s.world.hermit.x && y === s.world.hermit.y);
}

function stepToward(s, e) {
  const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => [e.x + dx, e.y + dy])
    .filter(([x, y]) => passableForEnemy(s, x, y))
    .sort((a, b) => {
      const da = Math.abs(a[0] - s.player.x) + Math.abs(a[1] - s.player.y);
      const db = Math.abs(b[0] - s.player.x) + Math.abs(b[1] - s.player.y);
      if (da !== db) return da - db;
      // Tie: close the larger axis first, so creatures do not mirror-dance.
      const vertical = Math.abs(s.player.y - e.y) >= Math.abs(s.player.x - e.x);
      return vertical ? Math.abs(a[0] - e.x) - Math.abs(b[0] - e.x)
        : Math.abs(a[1] - e.y) - Math.abs(b[1] - e.y);
    });
  if (options.length) { [e.x, e.y] = options[0]; }
}

function stepAway(s, e) {
  const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => [e.x + dx, e.y + dy])
    .filter(([x, y]) => passableForEnemy(s, x, y))
    .sort((a, b) => (Math.abs(b[0] - s.player.x) + Math.abs(b[1] - s.player.y))
      - (Math.abs(a[0] - s.player.x) + Math.abs(a[1] - s.player.y)));
  if (options.length) { [e.x, e.y] = options[0]; }
}

function endTurn(s) {
  s.turn++;
  if (!s.over) enemyTurn(s);
}

/** Wait a turn (Space/Period): the pass answers exactly as after a step. */
export function waitTurn(s) {
  if (s.over || s.encounter) return;
  say(s, 'You wait and listen to the wind.');
  endTurn(s);
}

// ---- The tactical encounter: an ordinary fight is a real choice. ----

export function encounterOptions(s) {
  const e = s.encounter.enemy;
  const here = tileAt(s, s.player.x, s.player.y);
  const high = TERRAIN[here]?.high ? 1 : 0;
  const coverNear = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
    const t = tileAt(s, s.player.x + dx, s.player.y + dy);
    return (t === 'T' || t === '%') && !blockedReason(s, s.player.x + dx, s.player.y + dy);
  });
  const opts = [];
  const dmg = has(s, 'spear') ? PLAYER.spearDmg : PLAYER.bareDmg;
  opts.push({
    key: '1', id: 'strike',
    label: `Strike ${has(s, 'spear') ? 'with spear' : 'bare-handed'}`,
    detail: `${dmg[0] + high}-${dmg[1] + high} damage${high ? ' (scree high ground +1)' : ''}; it hits back ${ENEMIES[e.kind].dmg[0]}-${ENEMIES[e.kind].dmg[1]} if it lives`,
  });
  opts.push({
    key: '2', id: 'feed', disabled: !has(s, 'ration') || e.kind === 'beast',
    label: 'Throw a ration',
    detail: e.kind === 'beast' ? 'the Beast does not bargain for food'
      : has(s, 'ration') ? 'lose 1 ration, fight ends, no wounds' : 'no ration in pack',
  });
  opts.push({
    key: '3', id: 'scare',
    label: has(s, 'horn') ? 'Blow the horn' : 'Shout and wave arms',
    detail: has(s, 'horn')
      ? 'it flees for certain, but the noise wakes every creature near'
      : '40% it flees; 60% it hits you while you shout',
  });
  opts.push({
    key: '4', id: 'slip',
    label: coverNear ? 'Slip to cover' : 'Back away',
    detail: coverNear
      ? 'step into pine or scree: 70% clean, 30% a 1 HP scratch, and it loses your scent'
      : 'give ground one tile; it follows, no wound this turn',
  });
  if ((e.kind === 'bat' || e.kind === 'wraith') && has(s, 'lantern')) {
    opts.push({ key: '5', id: 'flare', label: 'Lantern flare', detail: 'blind it: free strike 3-5, no hit back' });
  }
  if (e.kind === 'wraith' && has(s, 'salt')) {
    opts.push({ key: '5', id: 'salt', label: 'Throw salt', detail: 'burns a wraith for 6, uses the pouch the curse may need' });
  }
  return opts;
}

export function openEncounter(s, enemy) {
  enemy.awake = true;
  s.encounter = { enemy };
  say(s, `Encounter: ${ENEMIES[enemy.kind].name} (HP ${enemy.hp}), ${ENEMIES[enemy.kind].note}. Choose.`, 'warn');
}

export function chooseEncounter(s, id) {
  if (!s.encounter) return;
  const e = s.encounter.enemy;
  const opt = encounterOptions(s).find((o) => o.id === id);
  if (!opt || opt.disabled) { say(s, 'That choice is not open. Read the costs.', 'warn'); return; }
  s.turn++;
  const here = tileAt(s, s.player.x, s.player.y);
  const high = TERRAIN[here]?.high ? 1 : 0;

  if (id === 'strike' || id === 'flare' || id === 'salt') {
    let dmg;
    if (id === 'strike') {
      const range = has(s, 'spear') ? PLAYER.spearDmg : PLAYER.bareDmg;
      dmg = s.rng.int(range[0], range[1]) + high;
      if (e.kind === 'beast' && !has(s, 'spear')) {
        dmg = 0;
        say(s, 'Bare hands on the Beast: it shrugs you off. The clue said spear.', 'bad');
      }
    } else if (id === 'flare') dmg = s.rng.int(3, 5);
    else { dmg = 6; s.pack.splice(s.pack.indexOf('salt'), 1); }
    e.hp -= dmg;
    say(s, `You hit the ${ENEMIES[e.kind].name} for ${dmg}. Its HP ${Math.max(0, e.hp)}/${e.maxHp}.`, 'good');
    if (e.hp <= 0) {
      e.alive = false;
      s.kills++;
      s.encounter = null;
      say(s, e.kind === 'beast' ? 'The Beast breaks and flees over the ridge. Driven out!' : `${ENEMIES[e.kind].name} is down. The pass is quieter.`, 'good');
      if (e.kind === 'beast') completeObjective(s);
      enemyTurn(s);
      return;
    }
    if (id !== 'flare') {
      const cover = TERRAIN[here]?.cover || 0;
      const back = Math.max(0, s.rng.int(ENEMIES[e.kind].dmg[0], ENEMIES[e.kind].dmg[1]) - cover);
      say(s, `It hits back for ${back}${cover ? ' (pine cover saved 1)' : ''}.`, 'bad');
      hurt(s, back, `a ${ENEMIES[e.kind].name}`);
    } else say(s, 'Blinded, it cannot hit back this turn.', 'good');
    if (s.over) s.encounter = null;
    return;
  }

  if (id === 'feed') {
    s.pack.splice(s.pack.indexOf('ration'), 1);
    e.alive = false;
    s.fed++;
    s.encounter = null;
    say(s, `You throw a ration. The ${ENEMIES[e.kind].name} eats and leaves you be.`, 'good');
    enemyTurn(s);
    return;
  }

  if (id === 'scare') {
    const sure = has(s, 'horn');
    if (sure || s.rng.chance(0.4)) {
      e.fled = 4;
      s.fled++;
      s.encounter = null;
      say(s, sure ? 'The horn rolls off the peaks. It flees.' : 'Your shout works. It flees.', 'good');
      if (sure) {
        let woke = 0;
        for (const other of s.world.enemies) {
          if (other.alive && other !== e && Math.abs(other.x - s.player.x) + Math.abs(other.y - s.player.y) <= 9) {
            other.awake = true; woke++;
          }
        }
        if (woke) say(s, `But the noise wakes ${woke} creature${woke > 1 ? 's' : ''} nearby.`, 'warn');
      }
      enemyTurn(s);
    } else {
      const back = s.rng.int(ENEMIES[e.kind].dmg[0], ENEMIES[e.kind].dmg[1]);
      say(s, `It is not scared. It hits you for ${back} mid-shout.`, 'bad');
      hurt(s, back, `a ${ENEMIES[e.kind].name}`);
      if (s.over) s.encounter = null;
    }
    return;
  }

  if (id === 'slip') {
    const cover = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => [s.player.x + dx, s.player.y + dy])
      .find(([x, y]) => (tileAt(s, x, y) === 'T' || tileAt(s, x, y) === '%')
        && !blockedReason(s, x, y) && !enemyAt(s, x, y));
    if (cover) {
      [s.player.x, s.player.y] = cover;
      e.awake = false;
      if (s.rng.chance(0.3)) { say(s, 'A claw catches you slipping away: -1 HP.', 'bad'); hurt(s, 1, `a ${ENEMIES[e.kind].name}`); }
      else say(s, 'You slip into cover. It loses your scent.', 'good');
    } else {
      const away = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => [s.player.x + dx, s.player.y + dy])
        .filter(([x, y]) => !blockedReason(s, x, y) && !enemyAt(s, x, y))
        .sort((a, b) => (Math.abs(b[0] - e.x) + Math.abs(b[1] - e.y)) - (Math.abs(a[0] - e.x) + Math.abs(a[1] - e.y)))[0];
      if (away) [s.player.x, s.player.y] = away;
      say(s, 'You give ground. It follows, watching.');
    }
    s.encounter = null;
    if (!s.over) enemyTurn(s);
  }
}

/** Compass word toward the current goal: shrine before, gate after. */
export function goalCompass(s) {
  const goal = s.objectiveDone ? [2, 22] : [s.world.objective.x, s.world.objective.y];
  const dx = goal[0] - s.player.x;
  const dy = goal[1] - s.player.y;
  const ns = dy < 0 ? 'N' : dy > 0 ? 'S' : '';
  const ew = dx > 0 ? 'E' : dx < 0 ? 'W' : '';
  return `${ns}${ew || (ns ? '' : 'here')} (${Math.abs(dx) + Math.abs(dy)} tiles)`;
}

export function outcomeLines(s) {
  const q = QUESTS[s.world.quest];
  if (s.over === 'won') {
    return [
      'THE MOUNTAIN LETS YOU GO',
      `Quest complete: ${q.title}`,
      `Seed ${s.seed} - ${s.turn} turns - HP ${s.player.hp}/${s.player.maxHp}`,
      `Regions seen ${s.visited.size}/9 - driven off ${s.fled}, fed ${s.fed}, slain ${s.kills}`,
      `Pack home: ${s.pack.map((k) => GEAR[k]?.name || k).join(', ') || 'empty'}`,
      'The changed pass behind you: storm, rockfall, flooded ford.',
    ];
  }
  return [
    'THE MOUNTAIN KEEPS YOU',
    `Death ends the run: ${s.cause || 'the pass'}.`,
    `Quest failed: ${q.title} (${s.objectiveDone ? 'done, but home was too far' : 'not done'})`,
    `Seed ${s.seed} - ${s.turn} turns - reached Region ${regionAt(s.player.x, s.player.y)}/9 ${REGIONS[regionAt(s.player.x, s.player.y)].name}`,
    `Regions seen ${s.visited.size}/9 - driven off ${s.fled}, fed ${s.fed}, slain ${s.kills}`,
    'Press R to walk the same seed again, N for a new mountain.',
  ];
}

export { W, H };
