/* Mobile menu and current-section marking. No dependencies. */
(() => {
  "use strict";

  const nav = document.querySelector(".nav");
  const toggle = nav.querySelector(".nav-toggle");
  const links = [...nav.querySelectorAll(".nav-links a[href^='#']")];

  /* ---------- Mobile menu ---------- */
  const setOpen = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Close" : "Menu";
  };
  const isOpen = () => nav.classList.contains("is-open");

  nav.classList.add("is-enhanced");
  toggle.addEventListener("click", () => setOpen(!isOpen()));
  links.forEach((link) => link.addEventListener("click", () => setOpen(false)));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen()) {
      setOpen(false);
      toggle.focus();
    }
  });
  nav.addEventListener("focusout", (event) => {
    if (isOpen() && event.relatedTarget && !nav.contains(event.relatedTarget)) setOpen(false);
  });
  document.addEventListener("click", (event) => {
    if (isOpen() && !nav.contains(event.target)) setOpen(false);
  });

  /* ---------- Current section ---------- */
  if (!("IntersectionObserver" in window)) return;

  const mark = (id) => links.forEach((link) => {
    if (link.hash === `#${id}`) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
  // A thin band near the top third of the screen decides which section is current.
  const observer = new IntersectionObserver(
    (entries) => entries.forEach((entry) => entry.isIntersecting && mark(entry.target.id)),
    { rootMargin: "-35% 0px -64% 0px" }
  );
  document.querySelectorAll("main section[id]").forEach((section) => observer.observe(section));
})();
