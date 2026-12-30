# Rules for this site

Patrick Kim's portfolio. Plain HTML, CSS and JavaScript with no build step. `README.md` explains the files, and `WARPS.md` the Back to start effects.

## Look
- No emojis anywhere on the site, in its text or in its code. Use the SVG icons already in `index.html`.
- No purple gradients or other generic "AI" looks. The site is sky blue and navy with one orange planet.
- Lights, materials and quality steps for every 3D scene live in `js/look.js`. Do not set them anywhere else.
- Few alignment lines: page edge, column 5 and column 9.

## Motion
- Use established libraries (three.js, GSAP, Lenis, snapDOM, gl-transitions). No hand-made animation systems and no new `@keyframes`.
- Every animation holds 30 frames a second or better, full screen on a laptop without a separate graphics card. Simplify one that does not.
- Repeated clicks and key presses must not break or restart an animation. Neither may resizing, rotating, switching tabs or the browser's Back button.
- Rocks turn slowly. Keep the speed limits in `js/ball.js`.
- Keep the fallbacks: reduced motion, no graphics card, and any library that does not load.

## Pages
- The start screen and the name page do not scroll. Something visible leads on: "Click the planet to enter", where only the planet itself starts it, then the button "View my work" under "Select below to continue".
- Text stays readable over the 3D scene, and contact is always one click away.

## Work
- Test what changed, not everything.
- Pushing to `main` publishes the site. Ask before every push.
- Pin each library's version together with its integrity hash.
