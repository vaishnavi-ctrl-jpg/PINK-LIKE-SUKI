# Pink Shift

![Status · Playable](https://img.shields.io/badge/Status-Playable-ff69b4) ![Engine · Three.js](https://img.shields.io/badge/Engine-Three.js-8a2be2) ![Graphics · WebGL](https://img.shields.io/badge/Graphics-WebGL-00bfff) ![Genre · Arcade Racing](https://img.shields.io/badge/Genre-Arcade_Racing-ff1493) ![Platform · Browser](https://img.shields.io/badge/Platform-Browser-9370db) ![Language · JavaScript](https://img.shields.io/badge/Language-JavaScript-f7df1e)

[![Download game](docs/badges/download.svg)](https://github.com/vaishnavi-ctrl-jpg/PINK-LIKE-SUKI/raw/refs/heads/main/PinkShift.html) [![Source ZIP](docs/badges/source.svg)](https://github.com/vaishnavi-ctrl-jpg/PINK-LIKE-SUKI/archive/refs/heads/main.zip) [![3 modes](docs/badges/modes.svg)](#get-on-the-grid) [![Keys + touch](docs/badges/controls.svg)](#driving) [![Three.js + WebGL](docs/badges/engine.svg)](#under-the-hood)

[![GitHub stars](https://img.shields.io/github/stars/vaishnavi-ctrl-jpg/PINK-LIKE-SUKI?style=flat-square&logo=github&logoColor=ff75b5&label=Stars&labelColor=211329&color=ff94ca)](https://github.com/vaishnavi-ctrl-jpg/PINK-LIKE-SUKI/stargazers) [![GitHub forks](https://img.shields.io/github/forks/vaishnavi-ctrl-jpg/PINK-LIKE-SUKI?style=flat-square&logo=github&logoColor=ff98cc&label=Forks&labelColor=211329&color=ff98cc)](https://github.com/vaishnavi-ctrl-jpg/PINK-LIKE-SUKI/forks) [![GitHub open issues](https://img.shields.io/github/issues/vaishnavi-ctrl-jpg/PINK-LIKE-SUKI?style=flat-square&logo=github&logoColor=c298ff&label=Open%20issues&labelColor=211329&color=c298ff)](https://github.com/vaishnavi-ctrl-jpg/PINK-LIKE-SUKI/issues) [![GitHub last commit](https://img.shields.io/github/last-commit/vaishnavi-ctrl-jpg/PINK-LIKE-SUKI?style=flat-square&logo=github&logoColor=69dbf9&label=Last%20commit&labelColor=211329&color=69dbf9)](https://github.com/vaishnavi-ctrl-jpg/PINK-LIKE-SUKI/commits/main)

An arcade racing game for the browser. Drift through the neon streets of a fictional Tokyo, take the Bay Bridge, and bring it home under the cherry blossoms.

![Drifting through the Rave Tunnel in Pink Shift](docs/gameplay.png)

## Get on the grid

1. [Download the game as a single HTML file](https://github.com/vaishnavi-ctrl-jpg/PINK-LIKE-SUKI/raw/refs/heads/main/PinkShift.html). The file includes the art, music and code for offline play.
2. Open your browser’s **Downloads** list or your device’s **Downloads** folder and select `PinkShift.html`. On a computer, double-click the file. If it opens as text, choose **Open with** and select a WebGL-enabled browser.
3. Use the arrows above **Start** to choose your mode.

To work with the source, [download the ZIP](https://github.com/vaishnavi-ctrl-jpg/PINK-LIKE-SUKI/archive/refs/heads/main.zip), extract it and open `index.html`.

| Mode | Goal |
| --- | --- |
| Midnight GP | Beat three computer-controlled drivers over two laps of the 1.57 km Sakura Loop. |
| Drift Attack | Link slides for the highest score in 90 seconds. |
| Free Drive | Learn the circuit without a timer or rivals. |

## Driving

Use **WASD** or the **arrow keys** to drive, **Space** to drift, and **Shift** for nitro. Press **C** to change cameras, **P** to pause, **F** for fullscreen and **M** for sound. On touchscreens, the car accelerates automatically.

Steer into a corner and hold drift. Enter the next slide within 1.2 seconds to build the multiplier. Release and let the chain bank before a collision wipes it out. Cyan pads and drifts refill nitro.

In the garage, drag to orbit the car and pick your paint, rims, decals, underglow and wing. The game saves settings and personal records in the browser when storage is available.

## Under the hood

Pink Shift uses Three.js for the city and roadster, a custom shader for wet reflections, and Web Audio for a 148 BPM soundtrack, engine and tire sounds. Disable **Wet reflections** in Controls if your device struggles to keep up.

| File | What to edit |
| --- | --- |
| `base.js` | Circuit layout, geometry helpers and settings |
| `car.js` | Roadster geometry, paint, wheels and decals |
| `city.js` | Buildings, bridges, lighting, wet roads and boost pads |
| `music.js` | Synthesizers, drum patterns and sound effects |
| `play.js` | Steering, drift scoring, rivals, cameras and race rules |
| `index.html` and `ui.css` | Menus, controls and race display |

Run `python3 build.py` from the project root after editing. It uses the Python standard library to regenerate `game.js` and the standalone `PinkShift.html`. Make changes in the source files above so the next build keeps them.

## Credits

- [Three.js r160](three.txt) · MIT License
- [Orbitron](orbitron.txt) · SIL Open Font License
