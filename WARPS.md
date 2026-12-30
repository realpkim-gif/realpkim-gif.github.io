# Back to start: the three warps

Clicking **Back to start** turns the page into the planet. Three ready-made effects were proposed. A is live, B is built, and C is saved as a recipe.

| | Warp | What you see | State |
|---|---|---|---|
| **A** | Page breaks into dots, then planet | The page turns into printed dots in a wave that starts at the button. The sheet of dots curls into a ball and its colors become the planet's | **In use** |
| **B** | Page wraps into planet | The page itself, still readable, curls into a ball. Its picture fades into the planet's ground | Built and tested |
| **C** | Planet's gravity swallows the page | A disk opens in the page, bends everything around it like a lens and swallows it, leaving the planet | Recipe only |

## Switch

Open `js/warp.js` and change this line near the top:

```js
const WARP = "dots"; // "dots" is A, "wrap" is B
```

Save and reload. Nothing else changes: rocks, lighting, camera, timing and fallbacks are shared.

For C, ask for "warp C" and point to this file.

## How the planet forms

A second line, right below, sets how the planet comes out of the ball. It works with A and B.

```js
const PLANET = "core"; // or "shell"
```

| Setting | What you see | State |
|---|---|---|
| `"core"` | The ball shrinks into the glowing ball inside the planet, and the rocks land on top of it | **In use, on trial** |
| `"shell"` | The ball keeps the planet's size, breaks open and shows the rocks underneath | The original |

To go back to the original, write `"shell"`. Its timing comes back with it.

## Where they come from

All are from [gl-transitions](https://github.com/gl-transitions/gl-transitions) 3.9.0, written by gre, MIT license. Each link plays the original.

| Shader | Used by | Preview |
|---|---|---|
| Halftone | A | https://gl-transitions.com/editor/Halftone |
| Globe | A and B | https://gl-transitions.com/editor/Globe |
| GravityLens | C | https://gl-transitions.com/editor/GravityLens |

- **Halftone** runs unchanged. The site only gives it a different progress for each part of the page, which makes the wave.
- **Globe** paints its light onto a flat picture, so rocks could not pass behind it or shade it. The site uses its curl formula to bend a real 3D sheet instead.
- The picture of the page comes from [snapDOM](https://github.com/zumerlab/snapdom) 3.12.0 (MIT). The soft focus on far rocks uses three.js's own blur shaders.

## Settings for A and B

| Setting | File | What it does |
|---|---|---|
| `DOTS` (30) | `js/warp.js` | Dots across the shorter side of the page. More than about 60 can shimmer |
| `angle` (45) | `ink` in `js/warp.js` | Tilt of the dot pattern, in degrees |
| `0.8` and `0.9` in `passed` | `js/warp.js` | How long the wave takes to cross, and how soft its front is |
| `BLUR_SIZE` (7), `DEEP` (-2) | `js/warp.js` | How soft far rocks are, and how far back "far" starts |
| `FALL`, `WAIT` | `js/ball.js` | How long one rock falls, and how much later the farthest one starts |
| `dolly` | the timeline in `js/ball.js` | How far the camera leans in before it draws back |
| `GROUP_MAX` and the speed limits near it | `js/ball.js` | Keep the rocks from spinning. Raise them with care |

## Timeline

It is in `playSweep` in `js/ball.js` and lasts about 4.8 seconds. The table shows `"shell"`. With `"core"` the curl ends at 2.3, the ball shrinks and starts to glow from 1.75 to 2.95, the last rock lands at 4.4, and it all lasts about 5.3 seconds.

| Seconds | A | B |
|---|---|---|
| 0 to 1.3 | Dots spread from the button | The page stays as it is |
| 0.6 to 2.5 | The sheet curls and shrinks to the planet's size | Same |
| 0.85 to 1.6 | The scene's light and shadows fade in on it | Same |
| 1.4 to 2.9 | Dots take the planet's colors, then merge into its ground | The page's picture fades into its ground |
| 1.8 to 4.2 | Rocks fall in, near ones first | Same |
| 2.7 to 3.5 | The skin gives way to the cracked planet | Same |
| 3.5 to 4.8 | The name swings in, the planet settles, the button appears | Same |

## Recipe for C

Not built, because it bends a flat picture. The page never becomes an object with real shadows.

1. **Load** `https://cdn.jsdelivr.net/npm/gl-transitions@3.9.0/transitions/GravityLens.glsl` in `load()` in `js/warp.js`, the way Halftone is loaded. Its integrity hash is `sha384-sOIswLKJaAxryOlKnrSLjg3Mbxz9BIDx5GDWP/98Kb+CqjQ6o6R3er1VmjEmRUhh`.
2. **Draw** it with `makePrinter`, as Halftone is, with the page as `getFromColor`. Run `progress` only from 0 to 0.55: that is the moment the page is gone, and after it the shader plays backwards.
3. **Settings:** `center` on the planet's place on screen, `strength` 0.6, `glow` 0.35 so it stays calm. Its disk is black by default, which does not suit this site. Cut the disk out of the sheet so the opening shows through.
4. **Keep the sheet flat:** `curl` stays 0, and the sheet is hidden once the page is swallowed.
5. **Timeline:** swallow from 0.2 to 1.9, rocks fall from 1.2, and the name from 3.0. About 4.2 seconds in all.
6. **Test** it as the others were: 30 frames a second or better, repeated clicks, resizing halfway, and each file blocked.
