# When the Mountain Calls: The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Goodluckigweze/mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Goodluckigweze/mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

A seeded mountain pass of nine connected regions, drawn in ASCII. One
adventurer, shown as @, walks it on keyboard turns. Each seed sets exactly
one quest: recover a relic, break a curse, or drive out a beast. A hermit
in Region 2 holds a clue that is always true, because it is built from the
actual gear placement. Gear found in the pass gates danger, and a pack of
four slots means every item carried is a decision. The Sun Relic itself
takes one of those slots and cannot be dropped, so a full pack must leave
something behind before it can be carried home. Finish the quest and
the pass changes behind you: storm, a rockfall sealing a gap, a flooded
ford, fresh wolves. Walk home through the changed pass, or death ends the
run and the outcome is reported either way.

## How gear gates danger

- Rope crosses chasms and fords the flood on the way home.
- Spear strikes 4 to 6 at reach, and is the only way to drive out the Beast.
- Ward charm stops cursed ground from biting.
- Crampons climb steep ice instead of the long scree walk.
- Lantern lights the Dark Cave and can flare bats and wraiths. Without
  it, every cave step risks a blind stumble that costs 1 HP.
- Horn scares a creature off for certain, but the noise wakes others.
- Salt finishes the Curse Stone and burns wraiths.
- Ration heals 6 when eaten, or ends an ordinary fight when thrown.

Every ordinary encounter is a tactical choice with exact costs printed:
strike, throw a ration, scare it off, slip to cover, or use the gear that
fits the creature. Pine cover saves 1 damage, scree high ground adds 1.

## Play

Serve the game folder and open it in a desktop browser:

    node serve.ts

Then open http://localhost:8080. Add a seed to walk a chosen mountain,
for example http://localhost:8080/?seed=9

Keys: arrows or WASD move, Y, U and B step diagonally (a diagonal needs
both side tiles open, so there is no corner-cutting past walls), Space or
Period waits a turn while creatures still move, bump a creature to open
its encounter, 1 to 5 choose, F eats a ration, X drops gear (never the
Relic), G grabs, R restarts the same seed, N deals a new mountain.
Clicking a neighbouring tile also steps there. The Frost Troll is drawn
as &, because T is pine cover.

## Layout

- game/index.html and game/src/: the game, plain static files, no network.
  config.js holds names and numbers, world.js generates the pass,
  rules.js is the turn engine, render.js draws the ASCII map and panels,
  input.js reads keys, shots.js stages screenshot scenes by playing the
  real rules, main.js boots.
- main.ts hands the entry in and writes the dossier.
- screenshots/ holds real renders of the game in a browser.

Original ASCII art and code, drawn for this game. No external assets.

MIT licensed. See LICENSE.
