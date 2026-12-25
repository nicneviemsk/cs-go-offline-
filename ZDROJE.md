# Amber Station — 3D models and materials

Open the standalone HTML game or `index.html` in this folder. Both versions work offline. If you use `index.html`, keep `game.js` and `assets.js` in the same folder.

## Weapons

- [AK-47](https://opengameart.org/content/ak-47-1) by taradavies, [geometry adaptation](https://github.com/AetherRadar/operation-steel-tide/blob/main/assets/models/steel_tide_ak74/LICENSE.md).
- [M4A1 Assault Rifle](https://opengameart.org/content/m4a1-assault-rifle) by nisu with additions by Quaternius, [geometry adaptation](https://github.com/AetherRadar/operation-steel-tide/blob/main/assets/models/steel_tide_m4a1/LICENSE.md).
- [Ultimate Guns Pack](https://poly.pizza/bundle/Ultimate-Guns-Pack-cpgUfI4t2F) by Quaternius. The [source model pack](https://github.com/AetherRadar/operation-steel-tide/tree/main/assets/models/quaternius_ultimate_guns) names the models by weapon type and silhouette.

| In-game name | Model file |
| --- | --- |
| AK-47 | [ak47_reloadable_world.glb](https://github.com/AetherRadar/operation-steel-tide/blob/main/assets/models/steel_tide_ak74/ak47_reloadable_world.glb) |
| M4-S | [steel_tide_m4a1.glb](https://github.com/AetherRadar/operation-steel-tide/blob/main/assets/models/steel_tide_m4a1/steel_tide_m4a1.glb) |
| P9 | [p226.glb](https://github.com/AetherRadar/operation-steel-tide/blob/main/assets/models/quaternius_ultimate_guns/p226.glb) |
| Cobra Auto | [m1911.glb](https://github.com/AetherRadar/operation-steel-tide/blob/main/assets/models/quaternius_ultimate_guns/m1911.glb) |
| Lynx-9 | [mp5a5.glb](https://github.com/AetherRadar/operation-steel-tide/blob/main/assets/models/quaternius_ultimate_guns/mp5a5.glb) |
| Vector 7.62 | [awm.glb](https://github.com/AetherRadar/operation-steel-tide/blob/main/assets/models/quaternius_ultimate_guns/awm.glb) |
| Falcon DMR | [m24.glb](https://github.com/AetherRadar/operation-steel-tide/blob/main/assets/models/quaternius_ultimate_guns/m24.glb) |

The original models are available under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The game imports the geometry and vertex normals and generates weapon textures locally. The asset file stores the adjusted scale and orientation, material assignments, skin coordinates, magazine and slide animation data, and triangle indices. WebGL uses these models for weapon previews and the first-person view. Distant characters and the Canvas renderer use simpler models.

## Environment

Materials are from [Poly Haven under CC0](https://polyhaven.com/license). The game combines them with building colors, shadows and weathering. The stone height map also shapes the masonry at the base of buildings in Amber Station.

- [Stone wall](https://polyhaven.com/a/stone_wall) · [source file](https://github.com/Calinou/godot-antialiasing-comparison/blob/main/polyhaven/textures/stone_wall_diff_2k.jpg)
- [Stone height map](https://polyhaven.com/a/stone_wall) · [source file](https://github.com/Calinou/godot-antialiasing-comparison/blob/main/polyhaven/textures/stone_wall_disp_2k.jpg)
- [Plaster](https://polyhaven.com/a/plastered_wall_03) · [source file](https://github.com/Calinou/godot-palace-2000/blob/main/polyhaven/plastered_wall_03_diff_2k.jpg)
- [Brick](https://polyhaven.com/a/brick_wall_13) · [source file](https://github.com/GTJasonMK/BuCia/blob/main/3godot/assets/3d/polyhaven/textures/brick_wall_13/brick_wall_13_diff_1k.jpg)
- [Concrete](https://polyhaven.com/a/granular_concrete) · [source file](https://github.com/natelindev/command-horizon/blob/main/assets/textures/surfaces/polyhaven/granular_concrete_diff_1k.jpg)
- [Cobblestones](https://polyhaven.com/a/cobblestone_floor_04) · [source file](https://github.com/GTJasonMK/BuCia/blob/main/3godot/assets/3d/polyhaven/textures/cobblestone_floor_04/cobblestone_floor_04_diff_1k.jpg)

## Operation Steel Tide license notice

MIT License

Copyright (c) 2026 AetherRadar

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

