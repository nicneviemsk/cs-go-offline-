# Amber Station

Amber Station is a single-player 5v5 tactical shooter that runs offline in a desktop browser. You and four AI teammates attack two bomb sites against five AI defenders. Follow your team's plan, take a different route, or use smoke to cover a plant while your teammates draw fire.

**The first team to win seven rounds wins the match.**

## Play locally

1. Download and extract the project or clone the repository.
2. Open `index.html` in a desktop browser. Keep `game.js` and `assets.js` in the same folder.
3. Choose a map, difficulty and loadout, then click **Play Match**. Use a mouse and keyboard.

For a portable copy, open [Jantárová stanica.html](Jantárová%20stanica.html). It contains the entire game in one file. Both versions run without a server, build step or internet connection.

## Maps

| Amber Station | North Harbor |
| --- | --- |
| ![An arched passage and stacked crates on a sunlit street](docs/amber-station.png) | ![A cargo lane between warehouses beneath a dockside crane](docs/north-harbor.png) |
| Use the arches and market stalls to break sightlines. Watch the corners as you enter the square. | Watch the long lanes between warehouses. Take a side alley to approach a site from a different angle. |

## How a round works

- **Plan the attack.** Your team starts at one of six locations on each map. You visit all six before they get shuffled again. The opening briefing shows your spawn, the team's target and its approach. You can plant at either site.
- **Beat the clock.** You have 100 seconds to eliminate all five defenders or plant the bomb. At A or B, stand still and hold **F** for 2.2 seconds. A teammate can plant too.
- **Defend the bomb.** Once planted, the bomb goes off in 30 seconds. Defenders need four uninterrupted seconds to defuse it. If your whole team dies after planting, you can still win by detonation.
- **Stay in the match.** After you die, explore the map in free camera mode or press **F** to watch a surviving teammate. You return to play next round.

## What changes between rounds?

Your team may rush a site, split up, flank wide or push through the middle. Defenders can guard a site, roam, push forward or flank. Bots share sightings, investigate last known positions and change course when the bomb is planted.

**Easy, Normal, Hard and Elite** change how quickly defenders react, how accurately they shoot and how often they use cover or grenades. Your teammates always play on Normal.

## Loadout and upgrades

Choose from six primary weapons, three sidearms and three knives. The preview shows fire rate, movement speed and recoil for the selected gun. Each of the **10 skins** changes those properties for both guns. For example, Neon Surge fires faster but kicks harder, while Porcelain trades fire rate for lower recoil and faster movement.

Running, jumping and sustained fire make shots less accurate. Stop and crouch to steady your aim. Smoke blocks vision and can put out incendiary fires. Bullets still pass through it.

Pick **one upgrade** during the countdown or the first 10 seconds of play. Each upgrade has five levels and lasts until the match ends.

| Key | Upgrade | Effect per level |
| --- | --- | --- |
| Z | Accuracy | Reduces weapon spread by 8% |
| X | Damage | Increases firearm damage by 6% |
| V | Handling | Reduces weapon switch time by 9% and speeds up recoil recovery |

Pause to change your loadout for the next round. Starting a match on another map resets the score and upgrades.

## Controls

| Input | Action |
| --- | --- |
| Mouse · WASD | Look around · Move |
| Shift · C or Ctrl · Space | Walk · Crouch · Jump |
| Left click | Fire, slash or throw the selected grenade |
| Right click | Toggle the scope on the Vector 7.62 or Falcon DMR, or spin your knife |
| R | Reload |
| Mouse wheel | Cycle through available gear |
| 1 · 2 · 3 | Primary weapon · Sidearm · Knife |
| 4 · 5 · 6 · 7 | Equip a frag, flashbang, smoke or incendiary grenade |
| G · Q · E · B | Immediately throw a frag, flashbang, smoke or incendiary grenade |
| Hold F | Plant the bomb at A or B |
| Enter | Skip the round countdown |
| Tab · F3 · Esc | Show scoreboard · Toggle performance stats · Pause |
| F after death | Switch between free camera and teammate view |
| WASD · Space · C or Ctrl · Shift | Fly · Ascend · Descend · Boost in free camera mode |

## Graphics and performance

The game uses JavaScript and WebGL, with a simpler Canvas renderer available when WebGL is unavailable. **Intel Auto** adjusts rendering resolution as you play and is a good starting point for integrated graphics. Settings are saved in your browser when local storage is available.

Press **F3** to inspect frame time, rendering resolution and visible geometry. With uncapped rendering, the FPS counter can exceed your monitor's refresh rate. Open [Výkon.html](V%C3%BDkon.html) locally to explore how the number of map triangles changes with position and viewing direction.

## Project files and credits

- [index.html](index.html) contains the menus, settings and page layout.
- [game.js](game.js) handles the game loop, combat, bot behavior, maps and rendering.
- [assets.js](assets.js) contains the model and material data used for offline play.
- [ZDROJE.md](ZDROJE.md) lists the original models, textures, creators and third-party license notices.

When editing the game, work with the three source files above. The standalone HTML file is a separate copy and needs to be rebuilt to include source changes.
