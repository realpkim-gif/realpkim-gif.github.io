/* Buttons that feel the cursor (GSAP): they lean toward it, press down, and fill from where
   it came in (the fill itself is in css/components.css). Mouse only. */
(() => {
  "use strict";

  const { gsap } = window;
  if (!gsap) return;

  gsap.matchMedia().add("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
    document.querySelectorAll(".btn").forEach((button) => {
      const pull = button.classList.contains("btn-compact") ? 0.18 : 0.3;
      const x = gsap.quickTo(button, "x", { duration: 0.5, ease: "power3.out" });
      const y = gsap.quickTo(button, "y", { duration: 0.5, ease: "power3.out" });

      button.addEventListener("pointermove", (event) => {
        const box = button.getBoundingClientRect();
        x((event.clientX - box.left - box.width / 2) * pull);
        y((event.clientY - box.top - box.height / 2) * pull);
      });
      ["pointerenter", "pointerleave"].forEach((type) => button.addEventListener(type, (event) => {
        const box = button.getBoundingClientRect();
        button.style.setProperty("--x", `${event.clientX - box.left}px`);
        button.style.setProperty("--y", `${event.clientY - box.top}px`);
      }));
      button.addEventListener("pointerleave", () => {
        gsap.to(button, { x: 0, y: 0, scale: 1, duration: 0.9, ease: "elastic.out(1, 0.4)" });
      });
      button.addEventListener("pointerdown", () => gsap.to(button, { scale: 0.94, duration: 0.15 }));
      button.addEventListener("pointerup", () => gsap.to(button, { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.4)" }));
    });
  });
})();
