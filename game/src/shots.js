// shots.js — screenshot scenes behind ?shot=start|encounter|return|end.
// Each scene plays the real rules forward with a pathfinding autopilot:
// it picks up gear, hears the clue, fights or feeds what it meets, finishes
// the quest and walks the changed pass home. Nothing is faked or teleported.

import { W, H, regionAt } from './config.js';
import { movePlayer, chooseEncounter, encounterOptions, blockedReason, enemyAt, has, eatRation, dropKind, tileAt } from './rules.js';

/** Weighted shortest path: gated shortcuts cost more, so the main pass wins. */
function bfsPath(s, targets, allowEnemyTile = false) {
  const key = (x, y) => y * W + x;
  const goal = new Set(targets.map(([x, y]) => key(x, y)));
  const prev = new Map();
  const cost = new Map([[key(s.player.x, s.player.y), 0]]);
  const queue = [[0, s.player.x, s.player.y]];
  prev.set(key(s.player.x, s.player.y), null);
  // Unlit Dark Cave tiles cost heavily: groping there risks a stumble on
  // every step, so the walker fetches the lantern before crossing it.
  const tileCost = (x, y) => ({ x: 7, O: 4, S: 4, '~': 6, '*': 2 }[tileAt(s, x, y)] || 1)
    + (regionAt(x, y) === 8 && !has(s, 'lantern') ? 8 : 0);
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [c, x, y] = queue.shift();
    if (c > cost.get(key(x, y))) continue;
    if (goal.has(key(x, y)) && !(x === s.player.x && y === s.player.y)) {
      const path = [];
      let cur = [x, y];
      while (cur) { path.unshift(cur); cur = prev.get(key(cur[0], cur[1])); }
      return path.slice(1);
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx; const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (blockedReason(s, nx, ny)) continue;
      const foe = enemyAt(s, nx, ny);
      if (foe && !(allowEnemyTile && goal.has(key(nx, ny)))) continue;
      if (nx === s.world.hermit.x && ny === s.world.hermit.y && !goal.has(key(nx, ny))) continue;
      const nc = c + tileCost(nx, ny);
      if (nc >= (cost.get(key(nx, ny)) ?? Infinity)) continue;
      cost.set(key(nx, ny), nc);
      prev.set(key(nx, ny), [x, y]);
      queue.push([nc, nx, ny]);
    }
  }
  return null;
}

function resolveEncounter(s, preferFeed = false) {
  let guard = 0;
  while (s.encounter && !s.over && guard++ < 30) {
    const opts = encounterOptions(s);
    const feed = opts.find((o) => o.id === 'feed' && !o.disabled);
    const flare = opts.find((o) => o.id === 'flare');
    if (s.player.hp <= 12 && has(s, 'ration') && s.encounter.enemy.kind !== 'beast' && feed) chooseEncounter(s, 'feed');
    else if (preferFeed && feed) chooseEncounter(s, 'feed');
    else if (flare) chooseEncounter(s, 'flare');
    else chooseEncounter(s, 'strike');
  }
}

/** Walk to the nearest of `targets`, fighting through whatever objects. */
export function walkTo(s, targets, allowEnemyTile = false, fightAdjacent = true) {
  let guard = 0;
  while (!s.over && guard++ < 400) {
    if (targets.some(([x, y]) => x === s.player.x && y === s.player.y)) return true;
    if (s.encounter) { resolveEncounter(s); continue; }
    if (s.player.hp <= 11 && has(s, 'ration')) { eatRation(s); continue; }
    // A creature at your shoulder gets dealt with, not walked away from.
    const adjacent = s.world.enemies.find((e) => e.alive
      && Math.abs(e.x - s.player.x) + Math.abs(e.y - s.player.y) === 1);
    if (adjacent && fightAdjacent) { movePlayer(s, adjacent.x - s.player.x, adjacent.y - s.player.y); continue; }
    // An awake creature two tiles off will mirror-dance around a corridor:
    // step in and settle it instead.
    const near = s.world.enemies.find((e) => e.alive && e.awake
      && Math.abs(e.x - s.player.x) + Math.abs(e.y - s.player.y) === 2);
    if (near && fightAdjacent) {
      const toFoe = bfsPath(s, [[near.x, near.y]], true);
      if (toFoe && toFoe.length) { movePlayer(s, toFoe[0][0] - s.player.x, toFoe[0][1] - s.player.y); continue; }
    }
    const path = bfsPath(s, targets, allowEnemyTile);
    if (!path || !path.length) {
      // A creature is sealing the only gap: go and bump it.
      const blocker = s.world.enemies
        .filter((e) => e.alive && Math.abs(e.x - s.player.x) + Math.abs(e.y - s.player.y) <= 4)
        .sort((a, b) => (Math.abs(a.x - s.player.x) + Math.abs(a.y - s.player.y))
          - (Math.abs(b.x - s.player.x) + Math.abs(b.y - s.player.y)))[0];
      if (!blocker) return false;
      const toFoe = bfsPath(s, [[blocker.x, blocker.y]], true);
      if (!toFoe || !toFoe.length) return false;
      movePlayer(s, toFoe[0][0] - s.player.x, toFoe[0][1] - s.player.y);
      continue;
    }
    const [nx, ny] = path[0];
    movePlayer(s, nx - s.player.x, ny - s.player.y);
  }
  return false;
}

function itemSpot(s, kind) {
  const item = s.world.items
    .filter((i) => i.kind === kind)
    .sort((a, b) => (Math.abs(a.x - s.player.x) + Math.abs(a.y - s.player.y))
      - (Math.abs(b.x - s.player.x) + Math.abs(b.y - s.player.y)))[0];
  return item ? [[item.x, item.y]] : null;
}

export function fetchGear(s, kinds) {
  for (const kind of kinds) {
    if (has(s, kind) || s.over) continue;
    // Four slots: shed what this leg of the journey no longer needs.
    if (s.pack.length >= 4) {
      const shed = ['crampons', 'horn', 'ration', 'spear'].find((k) => has(s, k)
        && !(k === 'spear' && s.world.quest === 'beast'));
      if (shed) dropKind(s, shed);
    }
    const spot = itemSpot(s, kind);
    if (spot) walkTo(s, spot);
  }
}

/** Play outward: clue, the gear the quest and the gates demand, the summit. */
function playOutward(s, stopAtEncounter = false) {
  fetchGear(s, ['rope', 'ration']);
  // Hear the true clue from the hermit.
  walkTo(s, [[s.world.hermit.x - 1, s.world.hermit.y]]);
  movePlayer(s, 1, 0);
  fetchGear(s, ['spear']);
  if (stopAtEncounter) {
    // Into Pine Hollow with a full pack of choices, then bump a wolf on
    // purpose: spear, ration and horn each answer the encounter differently.
    fetchGear(s, ['horn']);
    const wolf = s.world.enemies
      .filter((e) => e.alive && e.kind === 'wolf' && e.x > 35 && e.y < 17)
      .sort((a, b) => (Math.abs(a.x - s.player.x) + Math.abs(a.y - s.player.y))
        - (Math.abs(b.x - s.player.x) + Math.abs(b.y - s.player.y)))[0]
      || s.world.enemies.find((e) => e.alive && e.kind !== 'beast');
    if (wolf) {
      // Step toward the wolf one turn at a time; it moves too, and the
      // encounter opens when @ bumps it, exactly as a player's would.
      let guard = 0;
      while (!s.encounter && !s.over && wolf.alive && guard++ < 80) {
        const dx = Math.sign(wolf.x - s.player.x);
        const dy = Math.sign(wolf.y - s.player.y);
        if (Math.abs(wolf.x - s.player.x) + Math.abs(wolf.y - s.player.y) === 1) {
          movePlayer(s, dx, dy);
        } else {
          const path = bfsPath(s, [[wolf.x, wolf.y]], true);
          if (!path || !path.length) break;
          movePlayer(s, path[0][0] - s.player.x, path[0][1] - s.player.y);
        }
      }
    }
    return;
  }
  // Pack of four: carry what this seed's quest and gates require. The curse
  // walker keeps spear and salt and walks the scree; the others take the
  // ice and cave gear and let the ration go.
  if (s.world.quest === 'curse') fetchGear(s, ['ward', 'salt']);
  else fetchGear(s, ['crampons', 'lantern']);
  // The Sun Relic takes a pack slot: leave the least needed gear behind
  // before the summit so the prize can actually be carried home.
  if (s.world.quest === 'relic' && s.pack.length >= 4) {
    const shed = ['ration', 'horn', 'spear', 'crampons'].find((k) => has(s, k));
    if (shed) dropKind(s, shed);
  }
  // Summit: stand beside the objective and finish it by the real rules.
  const o = s.world.objective;
  walkTo(s, [[o.x - 1, o.y], [o.x, o.y - 1], [o.x, o.y + 1]]);
  let guard = 0;
  while (!s.objectiveDone && !s.over && guard++ < 16) {
    if (s.encounter) { resolveEncounter(s); continue; }
    const foe = s.world.enemies.find((e) => e.alive && e.kind === 'beast');
    if (foe) {
      const dx = Math.sign(foe.x - s.player.x);
      const dy = Math.sign(foe.y - s.player.y);
      if (Math.abs(foe.x - s.player.x) + Math.abs(foe.y - s.player.y) === 1) movePlayer(s, dx, dy);
      else walkTo(s, [[foe.x, foe.y]], true);
    } else {
      // Relic or curse: step toward the objective tile; adjacency triggers it.
      movePlayer(s, Math.sign(o.x - s.player.x) || 0, 0);
      if (!s.objectiveDone) movePlayer(s, 0, Math.sign(o.y - s.player.y) || 0);
      if (!s.objectiveDone) walkTo(s, [[o.x - 1, o.y]]);
    }
  }
}

export function stageShot(name, s) {
  if (name === 'encounter') {
    playOutward(s, true);
  } else if (name === 'return') {
    playOutward(s);
    if (s.pack.length < 4) fetchGear(s, ['ration']);
    // Walk the changed pass home as far as the flooded ford.
    walkTo(s, [[30, 22], [29, 22], [31, 21]]);
  } else if (name === 'end') {
    playOutward(s);
    if (s.pack.length < 4) fetchGear(s, ['ration']);
    walkTo(s, [[2, 22]]);
  } else {
    // start: gear in pack, clue heard, standing with the hermit.
    fetchGear(s, ['rope', 'ration']);
    walkTo(s, [[s.world.hermit.x - 1, s.world.hermit.y]]);
    movePlayer(s, 1, 0);
    movePlayer(s, 0, 1);
    movePlayer(s, 1, 0);
  }
  return s;
}
