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

/* Preview: a closed project's picture follows the cursor across its row (GSAP, mouse only). */
(() => {
  "use strict";

  const { gsap } = window;
  if (!gsap) return;

  gsap.matchMedia().add("(min-width: 1081px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
    const peek = document.createElement("div");
    peek.className = "peek";
    peek.setAttribute("aria-hidden", "true");
    const image = new Image();
    image.alt = "";
    peek.append(image);
    document.body.append(peek);
    gsap.set(peek, { xPercent: -50, yPercent: -50, scale: 0.6, autoAlpha: 0 });

    const x = gsap.quickTo(peek, "x", { duration: 0.6, ease: "power3.out" });
    const y = gsap.quickTo(peek, "y", { duration: 0.6, ease: "power3.out" });
    const turn = gsap.quickTo(peek, "rotation", { duration: 0.6, ease: "power3.out" });
    const show = () => gsap.to(peek, { scale: 1, autoAlpha: 1, duration: 0.35, ease: "power3.out", overwrite: "auto" });
    const hide = () => gsap.to(peek, { scale: 0.6, autoAlpha: 0, duration: 0.25, overwrite: "auto" });

    const list = document.querySelector(".project-list");
    const listeners = [...list.querySelectorAll(".project-details")].map((details) => {
      const summary = details.querySelector("summary");
      const enter = (event) => {
        if (details.open) return;
        image.src = details.querySelector("figure img").src;
        if (gsap.getProperty(peek, "opacity") < 0.05) gsap.set(peek, { x: event.clientX, y: event.clientY });
        show();
      };
      summary.addEventListener("pointerenter", enter);
      summary.addEventListener("pointerleave", hide);
      summary.addEventListener("click", hide);
      return () => {
        summary.removeEventListener("pointerenter", enter);
        summary.removeEventListener("pointerleave", hide);
        summary.removeEventListener("click", hide);
      };
    });
    const follow = (event) => {
      x(event.clientX);
      y(event.clientY);
      turn(gsap.utils.clamp(-9, 9, event.movementX * 0.6));
    };
    list.addEventListener("pointermove", follow);
    window.addEventListener("scroll", hide, { passive: true });

    return () => {
      listeners.forEach((remove) => remove());
      list.removeEventListener("pointermove", follow);
      window.removeEventListener("scroll", hide);
      peek.remove();
    };
  });
})();
