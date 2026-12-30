# realpkim-gif.github.io

Patrick Kim's portfolio: who I am, what I research and build, and how to reach me.

**Live site:** https://realpkim-gif.github.io/

Plain HTML, CSS and JavaScript. No framework, no build step, nothing to install.

## Project layout

```
├── index.html            all page content, meta tags and link-preview tags
├── 404.html              "page not found" (its paths start with / so it works at any address)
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
    ├── gate.js           the hero as its own screen: which links leave it and return to it
    ├── navigation.js     mobile menu, current section
    ├── contact.js        Copy email button; Email me copies too
    ├── takes.js          READ MORE buttons
    ├── scroll.js         smooth scrolling
    ├── ball.js           the 3D planet: opening, hero, contact, Back to start, and Pause motion
    ├── hero.js           hero entrance, name layers that follow the cursor and part on leaving
    ├── reveal.js         fade-ups
    ├── parallax.js       loose pieces, sliding headings, bio that fills in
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
| change how close together the pieces circle on the name page | `orbit` and `pace` in `js/ball.js` |
| change where the pieces go when you leave the hero | `turns`, `wide` and `rise` in `js/ball.js` |
| change the length of the opening | the timeline under "The burst" in `js/ball.js` |
| change the strips of Back to start | the paths in `#sweep` in `index.html`, their colors in `css/sections/hero.css`, their timing under "Back to start" in `js/ball.js` |
| change the color of its light | `--ball-ray…` in `css/tokens.css` |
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
2. Lenis, GSAP, ScrollTrigger, SplitText, Vanilla-Tilt, from jsDelivr.
3. `scroll`, `ball`, `hero`, `reveal`, `parallax`, `buttons`, `tilt`, `projects`: each checks for its library and does nothing if it is missing.

The hero does not scroll. Links and buttons leave it (`#content`, `#work`…) and return to it (`#top`), and the address decides which side a visitor lands on, so the browser's Back button and shared links work. A small hint names the button to press, and trying to scroll makes that button bounce. Without JavaScript the hero is simply the top of the page.

**Back to start** sweeps the page away, rebuilds the planet and waits at the opening. Without the 3D planet it simply returns to the hero.

The opening plays on a normal visit. Only a click, tap or key starts it, not scrolling. It is skipped for visitors who prefer reduced motion, for links to a section, and on Back.

`ball.js` loads three.js, the lighting and the Mars maps by itself. If the lighting or maps are missing it uses plainer ones. If anything else fails, or the visitor prefers reduced motion or has no graphics card, the still pictures `ball.webp` and `planet.webp` in `assets/images/` show instead. It draws only while on screen. When frames run slow it lowers the resolution, then drops the shadows, then switches to the still picture, to stay above 30 frames a second.

| Library | Version | Used for |
|---|---|---|
| [three.js](https://threejs.org) | 0.188.0 | the planet |
| [GSAP + ScrollTrigger + SplitText](https://gsap.com) | 3.15.1 | the burst, Back to start, hero, parallax, buttons, projects, fade-ups |
| [Lenis](https://github.com/darkroomengineering/lenis) | 1.3.32 | smooth wheel scrolling |
| [Vanilla-Tilt](https://github.com/micku7zu/vanilla-tilt.js) | 1.8.1 | project image tilt, mouse only |

Versions are pinned with integrity hashes. To upgrade one, change the version **and** its hash (jsDelivr shows it under "Copy HTML + SRI"), or the browser will block the file. The three.js hashes are in the `importmap` at the top of `index.html`, and its address is also in `js/ball.js`.

All movement comes from these libraries. The page is complete without them, and without JavaScript.

## Credits

- **Shatter effect and pieces:** [Exploding 3D Objects with Three.js](https://tympanus.net/codrops/2019/03/26/exploding-3d-objects-with-three-js/) by Yuri Artiukh for Codrops, reshaped into a sphere. Codrops allows using it in websites, but not reselling or republishing it as is.
- **Planet surface:** Mars color and elevation maps by James Hastings-Trew, [Planet Pixel Emporium](https://planetpixelemporium.com/planets.html). Free to use in any project, but the files may not be redistributed, so `ball.js` links to them and they are not in this repository.
- **Light rays:** volumetric light scattering, after Kenny Mitchell, [GPU Gems 3, chapter 13](https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process).
- **Lighting:** a studio HDRI from [Poly Haven](https://polyhaven.com) (CC0), through [@pmndrs/assets](https://github.com/pmndrs/assets).

## Run it locally

Open `index.html` in a browser. To test `404.html` as well, serve the folder and open http://localhost:8000:

```
python -m http.server 8000
```

## Deployment

GitHub Pages publishes the repository when changes reach `main`.
