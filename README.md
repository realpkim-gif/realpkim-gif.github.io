# realpkim-gif.github.io

Patrick Kim's portfolio: who I am, what I research and build, and how to reach me.

**Live site:** https://realpkim-gif.github.io/

Plain HTML, CSS and JavaScript. No framework, no build step, nothing to install.

## Project layout

```
├── index.html            all page content, meta tags and link-preview tags
├── 404.html              "page not found" (its paths start with / so it works at any address)
├── WARPS.md              the three Back to start effects, and how to switch
├── CLAUDE.md             standing rules for AI tools working on this site
├── assets/
│   ├── icons/            PK favicon and phone home-screen icon
│   ├── images/           still planets (whole and shattered), loose pieces, project images, link preview (og.png)
│   └── models/           shards.js, the pieces of the 3D planet
├── css/
│   ├── tokens.css        every color (planet included), type size and spacing step
│   ├── base.css          reset, focus styles
│   ├── layout.css        page width, 12-column grid, navbar, section headings, footer
│   ├── components.css    buttons, links, category labels, 3D stage, cards
│   └── sections/         hero (and opening), now, about, work, skills, cards, contact
└── js/
    ├── gate.js           the hero as its own screen: which links leave it and return to it, and the button that shows the way
    ├── navigation.js     mobile menu, current section
    ├── contact.js        the email address: opens Gmail on computers, the email app on phones, and copies it
    ├── takes.js          READ MORE buttons, which open a take
    ├── scroll.js         smooth scrolling
    ├── sound.js          the ambience, the planet's sounds and the Sound button
    ├── ball.js           the 3D planet and how it moves: opening, hero, contact, Back to start, and Pause motion
    ├── look.js           how every 3D scene looks: lights, shadows, materials, quality steps
    ├── warp.js           Back to start: the page that turns into the planet
    ├── hero.js           hero entrance, name layers that follow the cursor and part on leaving
    ├── reveal.js         fade-ups
    ├── parallax.js       loose pieces, sliding headings
    ├── buttons.js        buttons that lean toward the cursor
    ├── tilt.js           project image tilt
    └── projects.js       projects opening and closing
```

Text lines up on the page edge, column 5 and column 9. Keep new sections on those three.

## Common edits

| I want to... | Go to |
|---|---|
| change text, projects or links | `index.html` |
| change a color or font size | `css/tokens.css`. `--brand` is the main color, `--ball-…` are the planet's |
| change the link preview | the `og:` and `twitter:` tags in `index.html`, and `assets/images/og.png` (1200×630) |
| change where the pieces circle and gather | `.hero-ball` in `css/sections/hero.css`, `.contact-ball` in `css/sections/contact.css` |
| add a project | copy a whole `<article class="project">` in `index.html`, give it a new `id`. Keep the lead near 20 words and the text near 55 so all projects match. Images are 1100×721 |
| change the light, shadows or rock material | `js/look.js`. Every 3D scene takes them from there |
| change how close together the pieces circle on the name page | `orbit` and `pace` in `js/ball.js` |
| change the swirl when you leave the hero | `SWIRL` in `js/ball.js` sets how much of a vortex it is: 0 is a loose cloud, 0.25 the slight swirl it has now, 1 a full tornado. `SWIRL_MAX` is how fast it turns. The rest is in `swirlAt`, `unravel` and `gate.swirl` in `js/ball.js`. It comes apart in `STRIPS`, one at a time from the top down: the back half leaves to the left, far behind, and the front half to the right, close to the camera, so nothing stays over the text |
| change the swirl's depth | `NEAR`, `FAR`, `ABOVE` and `LAYERS` in `js/ball.js`, and the haze on its far side: `setHaze` in `js/look.js` |
| change how slowly the last planet forms | `GATHER_MAX` in `js/ball.js`. It is the same however fast you scroll |
| change how loud the site is | `LEVEL`, `AMBIENCE`, `EFFECTS` and `LASER` (the opening) at the top of `js/sound.js` |
| change the ambience | `CHORDS` and `STARS` in `js/sound.js`. Effects are in the same key, D major |
| use another sound | `FILES` in `js/sound.js`, with its hash |
| change the long button at the top of the page | `.page-up` in `index.html` and `css/layout.css` |
| change the length of the opening | the timeline under "The burst" in `js/ball.js` |
| change the Back to start effect | `WARP` and `PLANET` in `js/warp.js`. `WARPS.md` describes the choices and settings |
| change where "View my work" leads | the link in `.hero-next` in `index.html`. `#work` skips to the projects |
| change the color of the opening's light | `--ball-ray…` in `css/tokens.css` |
| change the words circling the planet | `RING_TEXT` in `js/ball.js` |
| turn the opening off | in the script at the top of `index.html`, set `hasIntro` to `false` |
| add a résumé | save it as `assets/documents/patrick-kim-resume.pdf`, then add the line below to `.nav-links` in `index.html` |

```html
<li><a href="assets/documents/patrick-kim-resume.pdf">Résumé</a></li>
```

## How it loads

Stylesheets load in order: tokens, base, layout, components, sections. Later files may override earlier ones.

Scripts all use `defer` and run in this order:

1. `gate`, `navigation`, `contact`, `takes`: need no library, so a slow CDN cannot delay them.
2. Lenis, GSAP, ScrollTrigger, Vanilla-Tilt, from jsDelivr.
3. `scroll`, `sound`, `ball`, `hero`, `reveal`, `parallax`, `buttons`, `tilt`, `projects`: each checks for its library and does nothing if it is missing.

The hero does not scroll. Links and buttons leave it (`#content`, `#work`…) and return to it (`#top`), and the address decides which side a visitor lands on, so the browser's Back button and shared links work. One button leads on, under the line "Select below to continue". Trying to scroll makes both bounce. Without JavaScript the hero is simply the top of the page.

**Back to start** turns the page into the planet and waits at the opening. It photographs the page, breaks the picture into dots and curls it into a ball in the 3D scene, so the rocks shade it and pass behind it. Its parts load once the page is idle. If one is missing the effect gets simpler: without the picture the sheet is plain, and without the dots it only curls. Without the 3D planet the button simply returns to the hero. While an animation plays, further clicks do nothing.

**The start screen** opens only with the planet: `.intro-enter` in `css/sections/hero.css` is a real, see-through button right over it, so the keyboard reaches it too. A click beside it makes the hint bounce.

**Sound** starts with the first click or key press, because browsers block it until then. The Sound button is on every screen, and its choice is remembered. It starts off for visitors who prefer reduced motion. `ball.js` tells `sound.js` how fast the rocks really move, so the same rock sounds fit every animation. The library starts while the page loads, so the first click loses no frame. Chrome may note in the console that sound has to wait for a click, which is expected.

The opening plays on a normal visit. Only a click, tap or key starts it, not scrolling. It is skipped for visitors who prefer reduced motion, for links to a section, and on Back.

`ball.js` loads `look.js`, `warp.js`, three.js, the lighting and the Mars maps by itself. If the lighting or maps are missing it uses plainer ones. If anything else fails, or the visitor prefers reduced motion or has no graphics card, the still pictures `ball.webp` and `planet.webp` in `assets/images/` show instead. It draws only while on screen. To stay above 30 frames a second, it moves down these steps when frames run slow:

| Step | Changes |
|---|---|
| High | full sharpness (up to 2.8 million pixels), shadows that soften with distance, soft focus on far rocks during Back to start |
| Medium | lower resolution, no soft focus |
| Low | lowest resolution, simpler shadows, no fine rock detail. The light stays the same |
| Still | the still pictures |

The still pictures, the loose pieces and `og.png` are rendered from the live scene. Render them again after changing `look.js`.

| Library | Version | Used for |
|---|---|---|
| [three.js](https://threejs.org) | 0.188.0 | the planet, and the soft focus on far rocks |
| [snapDOM](https://github.com/zumerlab/snapdom) | 3.12.0 | the picture of the page for Back to start |
| [gl-transitions](https://github.com/gl-transitions/gl-transitions) | 3.9.0 | Halftone, the dots of Back to start |
| [GSAP + ScrollTrigger](https://gsap.com) | 3.15.1 | the burst, Back to start, hero, parallax, buttons, projects, fade-ups |
| [Lenis](https://github.com/darkroomengineering/lenis) | 1.3.32 | smooth wheel scrolling |
| [Vanilla-Tilt](https://github.com/micku7zu/vanilla-tilt.js) | 1.8.1 | project image tilt, mouse only |
| [Tone.js](https://github.com/Tonejs/Tone.js) | 15.1.22 | all sound: it plays the recordings and makes the ambience |
| [game-sound-effects](https://www.npmjs.com/package/game-sound-effects) | 0.2.6 | the recordings: rocks, lasers, engines, whoosh, bell |

Versions are pinned with integrity hashes. To upgrade one, change the version **and** its hash (jsDelivr shows it under "Copy HTML + SRI"), or the browser will block the file. The three.js and snapDOM hashes are in the `importmap` at the top of `index.html`, and their addresses are also in `js/ball.js` and `js/warp.js`. The Halftone hash is in `js/warp.js`, and those for sound are in `js/sound.js`. A new three.js version may also change the shadow code that `js/look.js` builds on, so check that shadows are still soft.

All movement comes from these libraries. The page is complete without them, and without JavaScript.

## Credits

- **Shatter effect and pieces:** [Exploding 3D Objects with Three.js](https://tympanus.net/codrops/2019/03/26/exploding-3d-objects-with-three-js/) by Yuri Artiukh for Codrops, reshaped into a sphere. Codrops allows using it in websites, but not reselling or republishing it as is.
- **Planet surface:** Mars color and elevation maps by James Hastings-Trew, [Planet Pixel Emporium](https://planetpixelemporium.com/planets.html). Free to use in any project, but the files may not be redistributed, so `ball.js` links to them and they are not in this repository.
- **Back to start:** [Halftone](https://gl-transitions.com/editor/Halftone) and the curl of [Globe](https://gl-transitions.com/editor/Globe), both by gre, MIT license, from gl-transitions.
- **The swirl:** the twisted cylinder of three.js's own [tornado example](https://threejs.org/examples/webgpu_tsl_vfx_tornado.html), MIT license.
- **Sound:** recordings by [Kenney](https://kenney.nl) and authors on [OpenGameArt](https://opengameart.org), CC0, through game-sound-effects. The ambience is made in the browser.
- **Shadows that soften with distance:** the idea of percentage-closer soft shadows, from NVIDIA's [Soft Shadow Mapping](https://developer.download.nvidia.com/presentations/2008/GDC/GDC08_SoftShadowMapping.pdf), GDC 2008.
- **Light rays:** volumetric light scattering, after Kenny Mitchell, [GPU Gems 3, chapter 13](https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process).
- **Lighting:** a studio HDRI from [Poly Haven](https://polyhaven.com) (CC0), through [@pmndrs/assets](https://github.com/pmndrs/assets).

## Run it locally

Open `index.html` in a browser. To test `404.html` as well, serve the folder and open http://localhost:8000:

```
python -m http.server 8000
```

## Deployment

GitHub Pages publishes the repository when changes reach `main`.
