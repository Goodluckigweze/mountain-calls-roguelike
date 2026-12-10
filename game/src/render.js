// render.js — draws the whole game on one 1280x720 canvas: the ASCII pass
// at a glance (nine labelled, tinted regions), the quest panel with seed,
// clue and gear, the encounter choices with their costs, and the outcome.

import { W, H, REGIONS, REGION_CENTRE, QUESTS, GEAR, ENEMIES, TERRAIN, PALETTE, FONT, CREDITS, regionAt } from './config.js';
import { tileAt, has, encounterOptions, goalCompass, outcomeLines } from './rules.js';

export const VIEW = { width: 1280, height: 720 };
const TILE = 15;
const MAP_X = 16;
const MAP_Y = 70;
const PANEL_X = 842;

function wrap(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function text(ctx, str, x, y, size, color, bold = false, align = 'left') {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(str, x, y);
}

function box(ctx, x, y, w, h, fill = PALETTE.panel) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function drawMap(ctx, s) {
  const dark = regionAt(s.player.x, s.player.y) === 8;
  const sight = has(s, 'lantern') ? 8 : 2.6;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = MAP_X + x * TILE;
      const py = MAP_Y + y * TILE;
      const region = regionAt(x, y);
      ctx.fillStyle = REGIONS[region].tint;
      ctx.fillRect(px, py, TILE, TILE);
      const t = tileAt(s, x, y);
      const dist = Math.hypot(x - s.player.x, y - s.player.y);
      const hidden = region === 8 && dark && dist > sight;
      const dim = region === 8 && !dark;
      if (hidden) {
        ctx.fillStyle = '#05060a';
        ctx.fillRect(px, py, TILE, TILE);
        continue;
      }
      const glyph = t === ',' ? ',' : t;
      ctx.globalAlpha = dim ? 0.45 : 1;
      text(ctx, glyph, px + TILE / 2, py + 1, 13, TERRAIN[t]?.color || '#ccc', t === '^' || t === 'O', 'center');
      ctx.globalAlpha = 1;
    }
  }
  // Storm snow over the high pass once the return begins.
  if (s.world.storm) {
    ctx.fillStyle = 'rgba(220,238,255,0.85)';
    for (let i = 0; i < 90; i++) {
      const x = MAP_X + ((i * 173 + s.turn * 7) % (W * TILE));
      const y = MAP_Y + ((i * 97 + s.turn * 11) % (H * TILE));
      ctx.fillRect(x, y, 2, 2);
    }
  }
  // Region labels, so the nine regions read at a glance.
  for (let r = 1; r <= 9; r++) {
    const [cx, cy] = REGION_CENTRE[r];
    const col = Math.floor(cx / 18);
    const row = Math.floor(cy / 9);
    const lx = MAP_X + col * 18 * TILE + 4;
    const ly = MAP_Y + row * 9 * TILE + 3;
    const label = `${r} ${REGIONS[r].name.toUpperCase()}`;
    ctx.font = `bold 10px ${FONT}`;
    const w = ctx.measureText(label).width + 8;
    ctx.fillStyle = 'rgba(5,8,12,0.72)';
    ctx.fillRect(lx, ly, w, 14);
    text(ctx, label, lx + 4, ly + 2, 10, r === regionAt(s.player.x, s.player.y) ? PALETTE.gold : '#c7d2e0', true);
  }
  // Items, hermit, objective, creatures, then @ on top.
  for (const item of s.world.items) {
    const px = MAP_X + item.x * TILE; const py = MAP_Y + item.y * TILE;
    ctx.fillStyle = 'rgba(255,217,79,0.20)';
    ctx.fillRect(px, py, TILE, TILE);
    text(ctx, GEAR[item.kind].glyph, px + TILE / 2, py, 14, PALETTE.gold, true, 'center');
  }
  const hermit = s.world.hermit;
  text(ctx, 'H', MAP_X + hermit.x * TILE + TILE / 2, MAP_Y + hermit.y * TILE, 14, '#79c0ff', true, 'center');
  const o = s.world.objective;
  if (!s.objectiveDone && s.world.quest !== 'beast') {
    text(ctx, QUESTS[s.world.quest].objectiveGlyph, MAP_X + o.x * TILE + TILE / 2, MAP_Y + o.y * TILE - 1, 16, '#ff9ef5', true, 'center');
  }
  for (const e of s.world.enemies) {
    if (!e.alive) continue;
    if (regionAt(e.x, e.y) === 8 && dark && Math.hypot(e.x - s.player.x, e.y - s.player.y) > sight) continue;
    const px = MAP_X + e.x * TILE; const py = MAP_Y + e.y * TILE;
    ctx.fillStyle = e.kind === 'beast' ? 'rgba(255,80,80,0.35)' : 'rgba(255,80,80,0.16)';
    ctx.fillRect(px, py, TILE, TILE);
    text(ctx, ENEMIES[e.kind].glyph, px + TILE / 2, py, e.kind === 'beast' ? 16 : 14, '#ff7b72', true, 'center');
  }
  const px = MAP_X + s.player.x * TILE; const py = MAP_Y + s.player.y * TILE;
  ctx.fillStyle = '#ffd94f';
  ctx.beginPath();
  ctx.arc(px + TILE / 2, py + TILE / 2, 8, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '@', px + TILE / 2, py - 1, 16, '#111111', true, 'center');
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(MAP_X + 0.5, MAP_Y + 0.5, W * TILE - 1, H * TILE - 1);
}

function drawPanel(ctx, s) {
  const x = PANEL_X; const w = VIEW.width - PANEL_X - 16;
  box(ctx, x, MAP_Y, w, 405);
  let y = MAP_Y + 12;
  const region = regionAt(s.player.x, s.player.y);
  const q = QUESTS[s.world.quest];
  text(ctx, `SEED ${s.seed}   TURN ${s.turn}`, x + 14, y, 15, PALETTE.muted, true); y += 24;
  text(ctx, `REGION ${region}/9 ${REGIONS[region].name.toUpperCase()}`, x + 14, y, 17, PALETTE.gold, true); y += 26;
  // HP bar
  text(ctx, `HP ${s.player.hp}/${s.player.maxHp}`, x + 14, y, 15, s.player.hp <= 5 ? PALETTE.danger : PALETTE.good, true);
  ctx.fillStyle = '#2c3648'; ctx.fillRect(x + 96, y + 2, 180, 12);
  ctx.fillStyle = s.player.hp <= 5 ? PALETTE.danger : PALETTE.good;
  ctx.fillRect(x + 96, y + 2, 180 * (s.player.hp / s.player.maxHp), 12);
  y += 28;
  text(ctx, `QUEST: ${q.title}`, x + 14, y, 16, '#ff9ef5', true); y += 22;
  for (const line of wrap(ctx, s.objectiveDone ? 'Done. Walk home to the G gate in Region 1. The pass has changed.' : q.verb, w - 28)) {
    text(ctx, line, x + 14, y, 13, PALETTE.text); y += 17;
  }
  text(ctx, `Goal compass: ${goalCompass(s)}`, x + 14, y, 13, PALETTE.muted); y += 24;
  text(ctx, 'TRUE CLUE', x + 14, y, 14, '#79c0ff', true); y += 19;
  const clueText = s.clueHeard
    ? s.world.clue.replace(/\n/g, ' ')
    : 'Not heard yet. Bump the hermit H in Region 2, Hermit Ford. He never lies.';
  for (const line of wrap(ctx, clueText, w - 28).slice(0, 6)) {
    text(ctx, line, x + 14, y, 12.5, '#bcd8ff'); y += 16;
  }
  y += 6;
  text(ctx, `PACK ${s.pack.length}/4 — gear gates danger`, x + 14, y, 14, PALETTE.gold, true); y += 20;
  if (!s.pack.length) { text(ctx, '(empty: walk over gear to take it)', x + 14, y, 13, PALETTE.muted); y += 18; }
  for (const kind of s.pack) {
    const g = GEAR[kind];
    text(ctx, g ? `${g.glyph} ${g.name}` : kind, x + 14, y, 14, PALETTE.text, true);
    // The use note wraps inside the panel instead of running off its edge.
    ctx.font = `11.5px ${FONT}`;
    const useLines = wrap(ctx, g ? g.use : 'carry it home', w - 150 - 14);
    useLines.forEach((line, i) => text(ctx, line, x + 150, y + 1 + i * 14, 11.5, PALETTE.muted));
    y += Math.max(19, useLines.length * 14 + 5);
  }
  if (!s.world.changed.length && s.pack.length <= 3) {
    y += 6;
    text(ctx, 'THE PASS: 1>2>3>4>5>6>7>8>9, then home', x + 14, y, 13, PALETTE.muted, true); y += 20;
    ctx.font = `12px ${FONT}`;
    const gateLines = [
      'Gates: O chasm/rope · S ice/crampons',
      'x cursed/ward · 8 Dark Cave/lantern',
      'Shortcuts: 5>2 cursed · 5>8 chasm',
      '4>9 ice wall',
    ];
    for (const gateLine of gateLines) {
      for (const line of wrap(ctx, gateLine, w - 28)) {
        text(ctx, line, x + 14, y, 12, PALETTE.muted); y += 16;
      }
    }
  }
  if (s.world.changed.length) {
    y += 4;
    text(ctx, 'THE PASS HAS CHANGED', x + 14, y, 14, PALETTE.danger, true); y += 19;
    for (const line of s.world.changed) {
      for (const part of wrap(ctx, line, w - 28)) { text(ctx, part, x + 14, y, 12, '#ffb4ab'); y += 15; }
    }
  }
}

function drawLog(ctx, s) {
  const y0 = MAP_Y + H * TILE + 12;
  box(ctx, MAP_X, y0, W * TILE, 128);
  text(ctx, 'LOG', MAP_X + 12, y0 + 8, 13, PALETTE.muted, true);
  const tones = { good: PALETTE.good, bad: PALETTE.danger, warn: '#f2c94c', clue: '#79c0ff', '': PALETTE.text };
  let y = y0 + 28;
  for (const entry of s.log.slice(-5)) {
    for (const line of wrap(ctx, entry.text, W * TILE - 28).slice(0, 2)) {
      text(ctx, line, MAP_X + 12, y, 13.5, tones[entry.tone] || PALETTE.text);
      y += 17;
      if (y > y0 + 118) break;
    }
  }
  const hy = y0 + 140;
  text(ctx, 'Move arrows/WASD, Y/U/B diagonal · bump foe: encounter · 1-5 choose · Space wait · F eat · X drop · G grab', MAP_X, hy, 12.5, PALETTE.muted);
  text(ctx, 'R same seed · N new seed · click a neighbour to step · diagonal needs both side tiles open', MAP_X, hy + 18, 12.5, PALETTE.muted);
  text(ctx, 'Legend: @ you · H hermit · w wolf · b bandit · v bat · W wraith · & troll · B Beast · gold gear', MAP_X, hy + 36, 12.5, PALETTE.muted);
  text(ctx, 'Tiles: T pine cover · % scree · O chasm · S steep ice · x cursed · ~ stream · = bridge · G gate', MAP_X, hy + 54, 12.5, PALETTE.muted);
  text(ctx, CREDITS, MAP_X, hy + 72, 12, '#6b7686');
}

function drawEncounter(ctx, s) {
  const e = s.encounter.enemy;
  const w = 640; const x = MAP_X + 85; const y = MAP_Y + 52;
  ctx.fillStyle = 'rgba(4,6,10,0.55)';
  ctx.fillRect(MAP_X, MAP_Y, W * TILE, H * TILE);
  box(ctx, x, y, w, 300, '#1a1420');
  let cy = y + 16;
  text(ctx, `ENCOUNTER: ${ENEMIES[e.kind].name.toUpperCase()}  HP ${e.hp}/${e.maxHp}`, x + 20, cy, 20, PALETTE.danger, true); cy += 30;
  const here = tileAt(s, s.player.x, s.player.y);
  text(ctx, `You stand on ${TERRAIN[here]?.name || here}. Your HP ${s.player.hp}/${s.player.maxHp}. Pack: ${s.pack.map((k) => GEAR[k]?.name || k).join(', ') || 'empty'}.`, x + 20, cy, 13.5, PALETTE.text); cy += 24;
  text(ctx, 'Every ordinary fight is a choice. Costs are exact:', x + 20, cy, 13.5, PALETTE.muted); cy += 28;
  for (const opt of encounterOptions(s)) {
    const color = opt.disabled ? '#5b6575' : PALETTE.gold;
    text(ctx, `[${opt.key}] ${opt.label}`, x + 20, cy, 16, color, true);
    cy += 21;
    for (const line of wrap(ctx, opt.detail, w - 64)) {
      text(ctx, line, x + 44, cy, 13, opt.disabled ? '#5b6575' : '#d5dde8');
      cy += 17;
    }
    cy += 7;
  }
}

function drawOutcome(ctx, s) {
  const lines = outcomeLines(s);
  ctx.fillStyle = 'rgba(4,6,10,0.62)';
  ctx.fillRect(MAP_X, MAP_Y, W * TILE, H * TILE);
  const w = 660; const x = MAP_X + 75; const y = MAP_Y + 78;
  box(ctx, x, y, w, 252, s.over === 'won' ? '#14231a' : '#241418');
  let cy = y + 22;
  text(ctx, lines[0], x + w / 2, cy, 27, s.over === 'won' ? PALETTE.good : PALETTE.danger, true, 'center'); cy += 44;
  for (const line of lines.slice(1)) {
    for (const part of wrap(ctx, line, w - 48)) {
      text(ctx, part, x + w / 2, cy, 15, PALETTE.text, false, 'center');
      cy += 21;
    }
    cy += 3;
  }
  text(ctx, 'R: same seed again    N: new mountain', x + w / 2, y + 252 - 30, 14, PALETTE.gold, true, 'center');
}

export function draw(ctx, s) {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'WHEN THE MOUNTAIN CALLS', 16, 12, 30, PALETTE.text, true);
  text(ctx, 'an ASCII roguelike of nine regions, one quest, and the gear you carry', 16, 44, 13.5, PALETTE.muted);
  const region = regionAt(s.player.x, s.player.y);
  text(ctx, `SEED ${s.seed} · ${QUESTS[s.world.quest].title} · REGION ${region}/9`, VIEW.width - 16, 16, 16, PALETTE.gold, true, 'right');
  text(ctx, s.world.storm ? 'RETURN: storm, rockfall, flooded ford' : 'outward bound: gear first, glory second', VIEW.width - 16, 40, 13, s.world.storm ? PALETTE.danger : PALETTE.muted, false, 'right');
  drawMap(ctx, s);
  drawPanel(ctx, s);
  drawLog(ctx, s);
  if (s.encounter) drawEncounter(ctx, s);
  if (s.over) drawOutcome(ctx, s);
}
