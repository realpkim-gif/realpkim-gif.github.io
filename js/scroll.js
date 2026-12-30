/* Smooth wheel scrolling (Lenis). Touch, keyboard and reduced motion stay native. */
(() => {
  "use strict";

  const { Lenis, gsap, ScrollTrigger } = window;
  if (!Lenis || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const useTicker = Boolean(gsap);
  const lenis = new Lenis({
    lerp: 0.14, anchors: true, stopInertiaOnNavigate: true, autoRaf: !useTicker,
    // The start screen does not scroll, nor does the page while Back to start sweeps it away.
    virtualScroll: () => !document.documentElement.matches(".intro-on, .is-sweeping"),
  });

  // One requestAnimationFrame loop: GSAP's ticker drives Lenis when GSAP is present.
  if (useTicker) {
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  if (ScrollTrigger) lenis.on("scroll", ScrollTrigger.update);
})();
