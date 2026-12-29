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
│   └── images/           planet, project images, social sharing image (og.png)
├── css/
│   ├── tokens.css        every color, type size and spacing step; print colors
│   ├── base.css          reset, focus styles, static stars
│   ├── layout.css        page width, navbar, section headings, footer
│   ├── components.css    buttons, links, category labels, bracketed frame, cards
│   └── sections/         hero, about, work, skills, contact
└── js/
    ├── navigation.js     mobile menu, current section
    ├── contact.js        Copy email button
    ├── takes.js          READ MORE buttons
    ├── background.js     moving stars: settings and pause button
    ├── scroll.js         smooth scrolling
    ├── reveal.js         fade-ups
    └── tilt.js           project tilt
```

## Common edits

| I want to... | Go to |
|---|---|
| change text, projects or links | `index.html` |
| change a color or font size | `css/tokens.css` |
| change the stars | `OPTIONS` in `js/background.js` (and the static stars in `css/base.css`) |
| add a project | copy a `project-row` in `index.html`; set `data-cat` to `nlp`, `cv`, `data` or `game` |
| add a résumé | save it as `assets/documents/patrick-kim-resume.pdf`, then add the line below to `.nav-links` in `index.html` |

```html
<li><a href="assets/documents/patrick-kim-resume.pdf">Résumé</a></li>
```

## How it loads

Stylesheets load in order: tokens, base, layout, components, sections. Later files may override earlier ones.

Scripts all use `defer` and run in this order:

1. `navigation`, `contact`, `takes`, `background`: need no library, so a slow CDN cannot delay them.
2. Lenis, GSAP, ScrollTrigger, Vanilla-Tilt, from jsDelivr.
3. `scroll`, `reveal`, `tilt`: each checks for its library and does nothing if it is missing.

`background.js` fetches tsParticles itself after the page has loaded, and skips it for visitors who prefer reduced motion.

| Library | Version | Used for |
|---|---|---|
| [Lenis](https://github.com/darkroomengineering/lenis) | 1.3.32 | smooth wheel scrolling |
| [GSAP + ScrollTrigger](https://gsap.com) | 3.15.1 | fade-ups |
| [Vanilla-Tilt](https://github.com/micku7zu/vanilla-tilt.js) | 1.8.1 | project tilt, mouse only |
| [tsParticles slim](https://particles.js.org) | 4.6.0 | background stars |

Versions are pinned with sha384 integrity hashes. To upgrade one, change the version **and** its hash (jsDelivr shows it under "Copy HTML + SRI"), or the browser will block the file.

All movement comes from these libraries. The page is complete without them, and without JavaScript.

## Run it locally

Open `index.html` in a browser. To test `404.html` as well, serve the folder and open http://localhost:8000:

```
python -m http.server 8000
```

## Deployment

GitHub Pages publishes the repository when changes reach `main`.
