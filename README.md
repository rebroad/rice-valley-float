# Rice Valley Float

Fly freely above the rice fields in [Rain in the Rice Valley](https://rain-in-the-rice-valley.cheekycress64.chatgpt.site/). You can also float above the trail in [Sunwind Cycling](https://sunwind-cycling-h7k9.tokengremlin.chatgpt.site/). This independent userscript changes the viewpoint in your browser. The original game stays on its creator’s site.

## Install

1. Install a userscript manager such as [Tampermonkey](https://www.tampermonkey.net/) and allow it to run on both game sites. In Chrome 138 or later, right-click Tampermonkey → **Manage extension** → turn on **Allow User Scripts**. The green Enabled toggle inside Tampermonkey alone is insufficient. [Tampermonkey instructions](https://www.tampermonkey.net/faq.php?ext=iikm&q=Q209)
2. [Install Rice Valley Float](https://raw.githubusercontent.com/rebroad/rice-valley-float/main/rice-valley-float.user.js) and confirm the installation in your manager.
3. Open or reload either game and look for the brief “Float 1.7” prompt. To upgrade, use the same install link, select Update, allow access to the Sunwind domain and reload.

## Sunwind Cycling

Hold **E** to raise the bicycle, rider and camera at 3 m/s up to 100 m above your takeoff point. For a castle flyover, start climbing about 34 seconds before you reach the island and aim for the full 100 m. Release to hold a fixed altitude over hills and valleys. The display shows clearance above the ground, which varies as the ground rises or falls. Hold **Q** to descend, even below your takeoff point. You land when the wheels reach the terrain. Pedal with **W**, brake with **S**, steer with **A/D** or cruise with **Space**. **R** returns you to the trail and resets altitude. Use the pause menu to change graphics quality, as Q now controls descent.

In flight, the bike stays level. Slopes and off-road drag no longer affect your speed. Automatic trail steering stays off unless you select cruise. The bike ignores shoreline pushback and obstacle collisions, including their speed penalties. Sunwind only checks horizontal footprints, so you can pass through tall scenery even at low altitude. Gain height first and land on clear ground. Normal collisions resume on landing.

### Lake reflections

Use **Auto** or **Ultra** graphics to see the bicycle, rider and moving cape reflected in the nearest visible lake. Fly low and angle the camera down so the reflection fits in the frame. **Light** mode disables the lake mirror.

The script runs in page context at document start. It briefly intercepts Object.assign to identify the rider at initialization, then tracks the movement step on that rider. Changes to Sunwind’s initialization or physics could break this integration.

## Rain in the Rice Valley

Resume free walking and hold **E** for a full second to rise. If you are on a guided walk, press **W** to take control first.

| Control | Effect |
| --- | --- |
| Hold **E** | Rise at 3 metres per second, up to 30 metres |
| Hold **Q** | Descend and land on the path |
| Release both | Hover at the current offset above normal eye height |
| **WASD** / **Shift** | Steer freely in flight / fly faster |
| **Space** | Preserve the guided walk control |

The height indicator fades after you release the keys. Starting a guided walk or switching to a different viewpoint resets your height. Flight is disabled while paused or guided.
## Flying off the path

While airborne, WASD steers the camera independently of walking boundaries. Vertical bounce, pitch wobble and roll are removed. Look around normally with the mouse or arrow keys. You can fly through scenery, so gain height before crossing roofs or hills.

The game still tracks a walker on the path. Altitude is relative to that walker's eye height, not the terrain under the flying camera. When you reach zero off the path, the camera glides back to the walker's current position. Press **E** during the return to resume flying. Normal collisions and walking animation resume on landing.

## Troubleshooting and development

If the prompt never appears, check the script manager’s permission for the game domain and enable page-context execution. Reload the page. Rice Valley uses the game's exposed controller and camera. A game update could change these interfaces. Disable the userscript and reload to restore the original behaviour.

Run `node test.cjs` to test input and altitude logic against a simulated controller and bicycle. No dependencies are required. The script runs only on the two linked game domains and makes no network requests. This repository contains no original game code or assets.
