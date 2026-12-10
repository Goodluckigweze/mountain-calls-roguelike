// input.js — keyboard turns and mouse steps. One press, one turn: a
// roguelike never moves on its own, so every key is a decision.

const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1], KeyK: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1], KeyJ: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], KeyH: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0], KeyL: [1, 0],
  KeyY: [-1, -1], KeyU: [1, -1], KeyB: [-1, 1], KeyN: null, // N is new seed
};

export function createInput(handlers) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const code = event.code;
    if (code in MOVES && MOVES[code]) {
      handlers.move(MOVES[code][0], MOVES[code][1]);
    } else if (['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].includes(code)) {
      handlers.choose(Number(code.slice(-1)));
    } else if (code === 'KeyF') handlers.eat();
    else if (code === 'KeyX') handlers.drop();
    else if (code === 'KeyG') handlers.grab();
    else if (code === 'KeyR') handlers.restart();
    else if (code === 'KeyN') handlers.newSeed();
    else if (code === 'Space' || code === 'Period') handlers.wait();
    else return;
    event.preventDefault();
  });
}
