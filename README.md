# realpkim-gif.github.io

Patrick Kim's portfolio: who I am, what I research and build, and how to reach me.

**Live site:** https://realpkim-gif.github.io/

Plain HTML, CSS and JavaScript. No framework, no build step, nothing to install.

## Project layout

```
├── index.html            all page content
├── 404.html              "page not found" (its paths start with / so it works at any address)
├── assets/
│   ├── icons/            PK favicon and phone home-screen icon
│   ├── images/           orb (dark and lit), project images, social sharing image (og.png)
│   └── models/           shards.js, the pieces of the opening ball
├── css/
│   ├── tokens.css        every color, type size and spacing step; print colors
│   ├── base.css          reset, focus styles, static stars
│   ├── layout.css        page width, navbar, section headings, footer
│   ├── components.css    buttons, links, category labels, bracketed frame, cards
│   └── sections/         intro, hero, about, work, skills, contact
└── js/
    ├── navigation.js     mobile menu, current section
    ├── contact.js        Copy email button
    ├── takes.js          READ MORE buttons
    ├── background.js     moving stars: settings and pause button
    ├── intro.js          opening: the 3D ball with the name around it, and the burst
    ├── scroll.js         smooth scrolling
    ├── hero.js           hero entrance, the orb lighting up, scroll fade
    ├── reveal.js         fade-ups
    ├── tilt.js           project tilt
    └── projects.js       projects opening and closing
```

## Common edits

| I want to... | Go to |
|---|---|
| change text, projects or links | `index.html` |
| change a color or font size | `css/tokens.css` |
| change the stars | `OPTIONS` in `js/background.js` (and the static stars in `css/base.css`) |
| add a project | copy a whole `<article class="project">` in `index.html`, give it a new `id`, and set `data-cat` to `nlp`, `cv`, `data` or `game`. Keep the lead near 20 words and the text near 55 so all projects match. Images are 1100×721 |
| change the words circling the ball | the `addBand` calls in `js/intro.js` |
| turn the opening off | in the script at the top of `index.html`, set `hasIntro` to `false` |
| add a résumé | save it as `assets/documents/patrick-kim-resume.pdf`, then add the line below to `.nav-links` in `index.html` |

```html
<li><a href="assets/documents/patrick-kim-resume.pdf">Résumé</a></li>
```

## How it loads

Stylesheets load in order: tokens, base, layout, components, sections. Later files may override earlier ones.

Scripts all use `defer` and run in this order:

1. `navigation`, `contact`, `takes`, `background`: need no library, so a slow CDN cannot delay them.
2. Lenis, GSAP, ScrollTrigger, SplitText, Vanilla-Tilt, from jsDelivr.
3. `scroll`, `intro`, `hero`, `reveal`, `tilt`, `projects`: each checks for its library and does nothing if it is missing.

The opening plays on a normal visit. It is skipped for visitors who prefer reduced motion, for links to a section, and on Back. `intro.js` loads three.js and the ball's pieces only when it plays, and the page shows by itself if they fail to load.

`background.js` fetches tsParticles itself after the page has loaded, and skips it for visitors who prefer reduced motion.

| Library | Version | Used for |
|---|---|---|
| [Lenis](https://github.com/darkroomengineering/lenis) | 1.3.32 | smooth wheel scrolling |
| [three.js](https://threejs.org) | 0.188.0 | the opening ball |
| [GSAP + ScrollTrigger + SplitText](https://gsap.com) | 3.15.1 | the burst, hero entrance, projects opening, fade-ups |
| [Vanilla-Tilt](https://github.com/micku7zu/vanilla-tilt.js) | 1.8.1 | project tilt, mouse only |
| [tsParticles slim](https://particles.js.org) | 4.6.0 | background stars |

Versions are pinned with sha384 integrity hashes. To upgrade one, change the version **and** its hash (jsDelivr shows it under "Copy HTML + SRI"), or the browser will block the file. The three.js hashes are in the `importmap` at the top of `index.html`, and its address is also in `js/intro.js`.

All movement comes from these libraries. The page is complete without them, and without JavaScript.

## Credits

The opening's shatter effect and the ball's pieces come from [Exploding 3D Objects with Three.js](https://tympanus.net/codrops/2019/03/26/exploding-3d-objects-with-three-js/) by Yuri Artiukh for Codrops, reshaped into a sphere. Codrops allows using it in websites, but not reselling or republishing it as is. The orb pictures are rendered from the same pieces.

## Run it locally

Open `index.html` in a browser. To test `404.html` as well, serve the folder and open http://localhost:8000:

```
python -m http.server 8000
```

## Deployment

GitHub Pages publishes the repository when changes reach `main`.
