/* Moving starfield (tsParticles). Edit OPTIONS to change the look.
   The library loads only after the page is ready and only if motion is welcome;
   otherwise the static stars in css/base.css stay. */
(() => {
  "use strict";

  const LIBRARY = {
    src: "https://cdn.jsdelivr.net/npm/@tsparticles/slim@4.6.0/tsparticles.slim.bundle.min.js",
    integrity: "sha384-5mKhPNWgZH1V2TDiAf6BlF0PK+h6v99tWZU/X1ku6YrbtENoaf57HUO9oMYt7vn+",
  };
  const isSmall = window.matchMedia("(max-width: 760px)").matches;

  const OPTIONS = {
    fullScreen: { enable: false },
    background: { color: "transparent" },
    detectRetina: true,
    fpsLimit: 30,
    pauseOnBlur: true,
    interactivity: { events: { onHover: { enable: false }, onClick: { enable: false } } },
    particles: {
      number: { value: isSmall ? 25 : 60 },
      paint: { color: { value: ["#f1f0f7", "#a08bff", "#70a5ff"] } },
      opacity: { value: { min: 0.15, max: 0.55 } },
      size: { value: { min: 0.5, max: 1.4 } },
      links: { enable: true, distance: 150, color: "#a08bff", opacity: 0.1, width: 1 },
      move: { enable: true, speed: 0.15, outModes: "out" },
    },
  };

  const stars = document.getElementById("stars");
  const toggle = document.getElementById("stars-toggle");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const start = async () => {
    const { tsParticles, loadSlim } = window;
    await loadSlim(tsParticles);
    const container = await tsParticles.load({ id: "stars", element: stars, options: OPTIONS });
    if (!container) return;
    stars.classList.add("is-live");

    let paused = false;
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      paused = !paused;
      if (paused) container.pause();
      else container.play(true);
      toggle.textContent = paused ? "Play background" : "Pause background";
    });
  };

  window.addEventListener("load", () => {
    const script = document.createElement("script");
    script.src = LIBRARY.src;
    script.integrity = LIBRARY.integrity;
    script.crossOrigin = "anonymous";
    script.addEventListener("load", () => start().catch(() => stars.classList.remove("is-live")));
    document.head.append(script);
  });
})();
