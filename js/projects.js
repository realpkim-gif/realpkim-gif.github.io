/* Expanding projects. The browser's own <details> does the work, so they open without
   JavaScript too. This adds a GSAP unfold and opens a project when a link points at it. */
(() => {
  "use strict";

  const { gsap, ScrollTrigger } = window;
  const moves = gsap && window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
  const refresh = () => ScrollTrigger && ScrollTrigger.refresh();
  const all = [...document.querySelectorAll(".project-details")];

  all.forEach((details) => {
    const panel = details.querySelector(".project-panel");
    details.querySelector("summary").addEventListener("click", (event) => {
      if (!moves) return;
      event.preventDefault();
      if (gsap.isTweening(panel)) return;
      const closing = details.open;
      details.classList.toggle("is-closing", closing);
      if (!closing) details.open = true;
      gsap.fromTo(panel,
        { height: closing ? panel.offsetHeight : 0, opacity: closing ? 1 : 0 },
        {
          height: closing ? 0 : panel.scrollHeight, opacity: closing ? 0 : 1,
          duration: 0.4, ease: "power2.inOut", clearProps: "height,opacity",
          onComplete: () => {
            if (closing) details.open = false;
            details.classList.remove("is-closing");
            refresh();
          },
        });
    });
  });

  /* Links such as the three results open their project before the page scrolls to it. */
  const openTarget = (hash) => {
    const target = hash.length > 1 && document.getElementById(hash.slice(1));
    const details = target && target.querySelector(":scope > .project-details");
    if (details && !details.open) {
      details.open = true;
      refresh();
    }
  };
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href^='#']");
    if (link) openTarget(link.hash);
  }, true);
  window.addEventListener("hashchange", () => openTarget(location.hash));
  openTarget(location.hash);

  window.addEventListener("beforeprint", () => all.forEach((details) => { details.open = true; }));
})();
