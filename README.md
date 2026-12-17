# Rice Valley Float

Fly freely above the rice fields in [Rain in the Rice Valley](https://rain-in-the-rice-valley.cheekycress64.chatgpt.site/). This independent userscript changes the viewpoint in your browser. The original game stays on its creator’s site.

## Install

1. Install a userscript manager such as [Tampermonkey](https://www.tampermonkey.net/) and allow it to run on the game site. In Chrome 138 or later, right-click Tampermonkey → **Manage extension** → turn on **Allow User Scripts**. The green Enabled toggle inside Tampermonkey alone is insufficient. [Tampermonkey instructions](https://www.tampermonkey.net/faq.php?ext=iikm&q=Q209)
2. [Install Rice Valley Float](https://raw.githubusercontent.com/rebroad/rice-valley-float/main/rice-valley-float.user.js) and confirm the installation in your manager.
3. Open or reload [the game](https://rain-in-the-rice-valley.cheekycress64.chatgpt.site/). Look for the brief “Float 1.2” prompt. To upgrade, use the same install link and select Update, then reload the game. Resume free walking and hold **E** for a full second to rise. If you are on a guided walk, press **W** to take control first.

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

If the prompt never appears, check the script manager’s permission for the game domain and enable page-context execution. Reload the page. The mod uses the game's exposed controller and camera. A game update could change these interfaces. Disable the userscript and reload to restore the original behaviour.

Run `node test.cjs` to test input and altitude logic against a simulated controller. No dependencies are required. The script runs only on the linked game domain and makes no network requests. This repository contains no original game code or assets.
