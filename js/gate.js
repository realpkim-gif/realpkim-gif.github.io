/* The hero is a screen of its own: it does not scroll, and only links and buttons leave it
   or come back to it. Trying to scroll makes the Explore button bounce, next to its hint. No library needed; with GSAP the change slides, without it it is instant.

   The address decides which side you are on: no #, or #top, is the hero; anything else is the
   page below it. So Back, Forward, reload and shared links all work. The head of index.html
   sets .has-gate and .at-hero before anything paints, and css/sections/hero.css does the rest.

   Other files read window.heroGate: gone runs from 0 (hero) to 1 (page). */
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

  /* Places both screens for the current value of gone. */
  const place = () => {
    const height = hero.offsetHeight;
    gate.offset = gate.gone * height;
    hero.style.top = gate.gone ? `calc(var(--nav-height) - ${gate.offset}px)` : "";
    const down = (1 - gate.gone) * height;
    const isMoving = root.classList.contains("gate-moving");
    below.forEach((element) => { element.style.transform = isMoving ? `translateY(${down}px)` : ""; });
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
  };

  let wantsHero = gate.gone === 0;
  /* Straight to the hero without a slide, under the strips of Back to start (js/ball.js). */
  gate.reset = () => {
    window.gsap?.killTweensOf(gate);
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
    wantsHero = toHero;
    hero.inert = !toHero;
    below.forEach((element) => { element.inert = toHero; });
    root.classList.remove("at-hero");
    if (!toHero) {
      below.forEach((element) => { element.style.transform = ""; }); // still set when the last move was cut short
      target.scrollIntoView({ behavior: "instant" });
    }

    const { gsap } = window;
    if (!gsap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gate.gone = toHero ? 0 : 1;
      return settle(toHero, target);
    }
    root.classList.add("gate-moving");
    place();
    gsap.to(gate, {
      gone: toHero ? 0 : 1, duration: 1.7, ease: "power2.inOut", overwrite: true,
      onUpdate: place, onComplete: settle, onCompleteParams: [toHero, target],
    });
  };

  hero.inert = !wantsHero;
  below.forEach((element) => { element.inert = wantsHero; });
  place();
  window.addEventListener("resize", place);

  /* Links between the two screens. Links inside the page keep working as usual. */
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href^='#']");
    if (!link || (link.id === "back-to-start" && root.classList.contains("has-3d")) || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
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

  /* Trying to scroll the hero points at the button that starts the scrolling. */
  const explore = hero.querySelector(".hero-actions .btn-primary");
  let lastNudge = 0;
  const nudge = () => {
    const { gsap } = window;
    if (!root.classList.contains("at-hero") || root.matches(".intro-on, .is-sweeping, .hero-wait")) return;
    if (!gsap || window.matchMedia("(prefers-reduced-motion: reduce)").matches || Date.now() - lastNudge < 900) return;
    lastNudge = Date.now();
    gsap.timeline()
      .to(explore, { scale: 1.14, duration: 0.18, ease: "power2.out" })
      .to(explore, { scale: 1, duration: 0.9, ease: "elastic.out(1, 0.35)" });
  };
  window.addEventListener("intro:reveal", () => setTimeout(nudge, 4000)); // once by itself, when the pieces have settled
  window.addEventListener("wheel", nudge, { passive: true });
  window.addEventListener("touchmove", nudge, { passive: true });
  window.addEventListener("keydown", (event) => {
    if (["ArrowDown", "PageDown", "End"].includes(event.key)) nudge();
  });
})();
