/* READ MORE buttons. Without JavaScript the full text simply stays visible. */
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

    button.addEventListener("click", () => setOpen(more.hidden));
    button.hidden = false;
    setOpen(false);
  });
})();
