/* The hero is a screen of its own: it does not scroll, and only links and buttons leave it
   or come back to it. Trying to scroll makes the button that leads on bounce. No library needed;
   with GSAP the change slides, without it it is instant.

   The address decides which side you are on: no #, or #top, is the hero; anything else is the
   page below it. So Back, Forward, reload and shared links all work. The head of index.html
   sets .has-gate and .at-hero before anything paints, and css/sections/hero.css does the rest.

   Other files read window.heroGate: gone runs from 0 (hero) to 1 (page). With the 3D scene, js/ball.js adds
   swirl, the rocks' part of the way there. */
(() => {
  "use strict";

  const root = document.documentElement;
  const hero = document.querySelector(".hero");
  const page = document.getElementById("content");
  const below = [page, document.querySelector(".site-footer")];
  const isHero = (hash) => hash === "" || hash === "#top";
  const find = (hash) => document.getElementById(hash.slice(1)) || page;

  const watchers = [];
  const gate = {
    gone: root.classList.contains("at-hero") ? 0 : 1,
    offset: 0, // how far up the hero has moved, in pixels
    watch: (watcher) => { watchers.push(watcher); watcher(gate.gone); },
  };
  window.heroGate = gate;

  /* How much of each part below lies above the screen's top, in pixels. A slide cuts that off,
     or sections above the one being left would show over the hero. */
  let above = [0, 0];
  const measure = () => {
    const top = hero.getBoundingClientRect().top + gate.offset; // right under the menu bar
    below.forEach((element) => { element.style.transform = ""; }); // still set when the last move was cut short
    above = below.map((element) => Math.max(0, Math.ceil(top - element.getBoundingClientRect().top)));
  };

  /* Places both screens for the current value of gone. */
  const place = () => {
    const height = hero.offsetHeight;
    gate.offset = gate.gone * height;
    hero.style.top = gate.gone ? `calc(var(--nav-height) - ${gate.offset}px)` : "";
    const down = (1 - gate.gone) * height;
    const isMoving = root.classList.contains("gate-moving");
    below.forEach((element, i) => {
      element.style.transform = isMoving ? `translateY(${down}px)` : "";
      element.style.clipPath = isMoving && above[i] ? `inset(${above[i]}px 0 0)` : "";
    });
    watchers.forEach((watcher) => watcher(gate.gone));
  };

  const settle = (toHero, target) => {
    root.classList.remove("gate-moving");
    root.classList.toggle("at-hero", toHero);
    if (toHero) window.scrollTo({ top: 0, behavior: "instant" });
    place();
    // Keyboard and screen reader users continue from where they arrived.
    if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    // The page has a scrollbar and the hero has none, so the page's width just changed.
    if (!toHero && window.ScrollTrigger) window.ScrollTrigger.refresh();
    if (toHero) remind();
  };

  let wantsHero = gate.gone === 0;
  let slide = null; // the way from one screen to the other
  /* Straight to the hero without a slide, under the page as Back to start curls it up (js/ball.js). */
  gate.reset = () => {
    rest();
    slide?.kill();
    wantsHero = true;
    gate.gone = 0;
    hero.inert = false;
    below.forEach((element) => { element.inert = true; });
    root.classList.remove("gate-moving");
    root.classList.add("at-hero");
    window.scrollTo({ top: 0, behavior: "instant" });
    place();
  };
  const go = (hash) => {
    const toHero = isHero(hash);
    const target = toHero ? hero : find(hash);
    rest();
    wantsHero = toHero;
    hero.inert = !toHero;
    below.forEach((element) => { element.inert = toHero; });
    root.classList.remove("at-hero");
    if (!toHero) {
      below.forEach((element) => { element.style.transform = ""; });
      target.scrollIntoView({ behavior: "instant" });
    }

    const { gsap } = window;
    if (!gsap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gate.gone = toHero ? 0 : 1;
      return settle(toHero, target);
    }
    root.classList.add("gate-moving");
    measure();
    place();
    slide?.kill();
    const rocks = gate.swirl?.(toHero);
    slide = gsap.timeline({ onComplete: settle, onCompleteParams: [toHero, target] })
      .to(gate, { gone: toHero ? 0 : 1, duration: 1.7, ease: "power2.inOut", onUpdate: place }, rocks ? rocks.labels.slide : 0);
    if (rocks) slide.add(rocks, 0);
  };

  hero.inert = !wantsHero;
  below.forEach((element) => { element.inert = wantsHero; });
  place();
  window.addEventListener("resize", () => {
    if (root.classList.contains("gate-moving")) measure();
    place();
  });

  /* Links between the two screens. Links inside the page keep working as usual. */
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href^='#']");
    if (!link || (link.id === "back-to-start" && root.classList.contains("has-3d")) || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    // One change at a time: until a slide is over, further clicks do nothing.
    if (root.matches(".gate-moving, .is-sweeping")) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (wantsHero && isHero(link.hash)) return event.preventDefault();
    if (!wantsHero && !isHero(link.hash)) return;
    event.preventDefault();
    event.stopPropagation(); // or Lenis would scroll to it as well
    history.pushState(null, "", link.hash);
    go(link.hash);
  }, true);
  window.addEventListener("popstate", () => {
    if (isHero(location.hash) !== wantsHero) go(location.hash);
  });

  /* This screen does not scroll. Trying to makes the button that leads on bounce, together with the
     line over it. Left alone, they also bounce every 4 seconds, three times, and then rest. */
  const next = hero.querySelector(".hero-next");
  let bounce = null;
  let reminder = null;
  const nudge = () => {
    const { gsap } = window;
    if (!root.classList.contains("at-hero") || root.matches(".intro-on, .is-sweeping, .hero-wait")) return;
    if (!gsap || window.matchMedia("(prefers-reduced-motion: reduce)").matches || bounce?.isActive()) return;
    bounce = gsap.timeline()
      .to(next, { y: -18, duration: 0.24, ease: "power2.out" })
      .to(next, { y: 0, duration: 0.8, ease: "bounce.out" });
  };
  const rest = () => reminder?.kill();
  const remind = (times = 3) => {
    rest();
    reminder = times ? window.gsap?.delayedCall(4, () => { nudge(); remind(times - 1); }) : null;
  };
  window.addEventListener("intro:reveal", () => remind());
  if (wantsHero && !root.classList.contains("intro-on")) remind();
  window.addEventListener("wheel", nudge, { passive: true });
  window.addEventListener("touchmove", nudge, { passive: true });
  window.addEventListener("keydown", (event) => {
    if (["ArrowDown", "PageDown", "End"].includes(event.key) || (event.key === " " && !event.target.closest("a, button"))) nudge();
  });
})();
