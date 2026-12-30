/* Scroll-driven layers (GSAP + ScrollTrigger): loose pieces, headings, the bio and figures. */
(() => {
  "use strict";

  const { gsap, ScrollTrigger, SplitText } = window;
  if (!gsap || !ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
    // Loose pieces of the ball cross their section at their own speed, turning as they go.
    gsap.utils.toArray(".drift").forEach((piece) => {
      const travel = Number(piece.dataset.drift);
      gsap.fromTo(piece, { yPercent: -travel, rotation: travel / 2 }, {
        yPercent: travel * 5, rotation: -travel, ease: "none",
        scrollTrigger: { trigger: piece.parentElement, start: "top bottom", end: "bottom top", scrub: 0.6 },
      });
    });

    // Large headings slide into line with the page edge.
    gsap.utils.toArray(".section-head h2").forEach((heading) => {
      gsap.from(heading, {
        x: () => window.innerWidth * 0.16, ease: "none",
        scrollTrigger: { trigger: heading, start: "top bottom", end: "top 45%", scrub: 0.4 },
      });
    });

    // The bio inks in word by word, at reading speed.
    if (SplitText) {
      gsap.registerPlugin(SplitText);
      document.fonts.ready.then(() => {
        const bio = document.querySelector("[data-read]");
        SplitText.create(bio, {
          type: "words", autoSplit: true,
          onSplit: ({ words }) => gsap.from(words, {
            opacity: 0.18, stagger: 0.1, ease: "none",
            scrollTrigger: { trigger: bio, start: "top 82%", end: "bottom 62%", scrub: 0.4 },
          }),
        });
      });
    }
  });
})();
