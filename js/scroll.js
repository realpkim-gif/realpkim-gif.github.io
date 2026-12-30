/* Smooth wheel scrolling (Lenis). Touch, keyboard and reduced motion stay native. */
(() => {
  "use strict";

  const { Lenis, gsap, ScrollTrigger } = window;
  if (!Lenis || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const useTicker = Boolean(gsap);
  const lenis = new Lenis({
    lerp: 0.14, anchors: true, stopInertiaOnNavigate: true, autoRaf: !useTicker,
    // The hero does not scroll, nor does the page while it slides in or is swept away.
    virtualScroll: () => !document.documentElement.matches(".at-hero, .gate-moving, .is-sweeping"),
  });

  // One requestAnimationFrame loop: GSAP's ticker drives Lenis when GSAP is present.
  if (useTicker) {
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    // GSAP's lag smoothing stays on: after a visit to another tab, animations go on where they stopped.
  }
  if (ScrollTrigger) lenis.on("scroll", ScrollTrigger.update);

  // Lenis measures the page as its scrollbar appears, while the page still slides in and is taller. It measures again once
  // the page is in place, or the bottom would seem to stick.
  window.heroGate?.watch(() => {
    if (!document.documentElement.classList.contains("gate-moving")) lenis.resize();
  });
})();
