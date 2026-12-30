/* READ MORE buttons: the card grows to show the rest, with GSAP. Without it the text is there at once, and without
   JavaScript the full text simply stays visible. */
(() => {
  "use strict";

  document.querySelectorAll(".card-toggle").forEach((button) => {
    const card = button.closest(".card");
    const more = card.querySelector(".card-more");
    const title = card.querySelector("h3").textContent;

    const setOpen = (open) => {
      more.hidden = !open;
      button.textContent = open ? "Close −" : "Read more +";
      button.setAttribute("aria-label", `${open ? "Close" : "Read more"}: ${title}`);
      button.setAttribute("aria-expanded", String(open));
    };

    button.addEventListener("click", () => {
      const { gsap, ScrollTrigger } = window; // they load after this file
      const moves = gsap && window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
      if (moves && gsap.isTweening(card)) return;
      const from = card.offsetHeight;
      setOpen(more.hidden);
      const isOpen = !more.hidden;
      const refresh = () => ScrollTrigger?.refresh(); // the page below has moved
      if (!moves) return refresh();
      gsap.from(card, { height: from, duration: 0.45, ease: "power2.inOut", clearProps: "height", onComplete: refresh });
      if (isOpen) gsap.from(more, { opacity: 0, duration: 0.3, delay: 0.15, clearProps: "opacity" });
    });
    button.hidden = false;
    setOpen(false);
  });
})();
