/* Subtle 3D tilt (Vanilla-Tilt) on project rows, for mouse users only. */
(() => {
  "use strict";

  const { VanillaTilt } = window;
  const welcome = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  if (!VanillaTilt || !welcome.matches) return;

  document.querySelectorAll("[data-tilt-card]").forEach((card) => {
    // Starts on hover, and only once the fade-up has released the card's transform.
    card.addEventListener("pointerenter", () => {
      if (card.vanillaTilt || card.style.opacity) return;
      VanillaTilt.init(card, {
        max: 3, speed: 600, perspective: 1600, glare: true, "max-glare": 0.08, gyroscope: false,
      });
    });
  });
})();
