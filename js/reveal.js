/* Fade-ups (GSAP + ScrollTrigger) for every [data-reveal] element. */
(() => {
  "use strict";

  const { gsap, ScrollTrigger } = window;
  if (!gsap || !ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
    // Only hide what is still below the screen, so nothing visible ever flashes.
    const waiting = gsap.utils.toArray("[data-reveal]")
      .filter((element) => element.getBoundingClientRect().top > window.innerHeight);

    gsap.set(waiting, { opacity: 0, y: 36 });
    ScrollTrigger.batch(waiting, {
      start: "top 90%",
      once: true,
      onEnter: (batch) => gsap.to(batch, {
        opacity: 1, y: 0, duration: 0.8, ease: "power3.out", overwrite: true,
        // Capped, so jumping down the page never queues a long sequence.
        stagger: { amount: Math.min(0.06 * (batch.length - 1), 0.3) },
        clearProps: "opacity,transform",
      }),
    });
  });
})();
