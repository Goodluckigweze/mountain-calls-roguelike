// main.js — boot: read the seed (and screenshot scene) from the URL, wire
// keyboard and mouse turns into the rules, and redraw after every decision.

import { VIEW, draw } from './render.js';
import { newGame, movePlayer, chooseEncounter, encounterOptions, eatRation, dropLast, grabHere, waitTurn, say } from './rules.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
let seed = Number.parseInt(params.get('seed') || '9', 10);
if (!Number.isFinite(seed)) seed = 9;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

let state = newGame(seed);
say(state, `Seed ${seed}: one quest, nine regions, a pack of four. Gear first, glory second.`, 'good');
say(state, 'Walk east. The hermit H in Region 2 holds a clue that is always true.', 'clue');
const shot = params.get('shot');
if (shot) stageShot(shot, state);

function render() {
  draw(ctx, state);
  const last = state.log[state.log.length - 1];
  if (last) status.textContent = last.text;
}

function restart(nextSeed) {
  seed = nextSeed;
  state = newGame(seed);
  say(state, `Seed ${seed}: the mountain deals a new pass.`, 'good');
  render();
}

createInput({
  move(dx, dy) { movePlayer(state, dx, dy); render(); },
  choose(n) {
    if (state.encounter) {
      const opt = encounterOptions(state).find((o) => o.key === String(n));
      if (opt) chooseEncounter(state, opt.id);
    }
    render();
  },
  eat() { eatRation(state); render(); },
  drop() { dropLast(state); render(); },
  grab() { grabHere(state); render(); },
  restart() { restart(seed); },
  newSeed() { restart(seed + 1); },
  wait() { waitTurn(state); render(); },
});

// Mouse: click a neighbouring tile to step there, or an encounter choice.
canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW.width / rect.width;
  const scaleY = VIEW.height / rect.height;
  const x = (event.clientX - rect.left) * scaleX;
  const y = (event.clientY - rect.top) * scaleY;
  if (state.encounter) {
    const opts = encounterOptions(state);
    // Encounter panel rows start near y=150; map the click to the nearest row.
    const row = Math.floor((y - 150) / 52);
    if (opts[row]) chooseEncounter(state, opts[row].id);
    render();
    return;
  }
  const tileX = Math.floor((x - 16) / 15);
  const tileY = Math.floor((y - 70) / 15);
  const dx = Math.sign(tileX - state.player.x);
  const dy = Math.sign(tileY - state.player.y);
  if (dx || dy) movePlayer(state, dx, dy);
  render();
});

render();
