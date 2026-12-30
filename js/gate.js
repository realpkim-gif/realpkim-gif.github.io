/* The hero is a screen of its own: it does not scroll, and only links and buttons leave it
   or come back to it. No library needed; with GSAP the change slides, without it it is instant.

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
    if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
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
})();
