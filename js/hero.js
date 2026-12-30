/* Hero entrance, and the name's two layers moving with the cursor and on leaving the hero (GSAP).
   The head of index.html adds .hero-wait so nothing flashes before the entrance.
   That class removes itself after a moment, so the hero shows even if GSAP never loads. */
(() => {
  "use strict";

  const root = document.documentElement;
  const show = () => root.classList.remove("hero-wait");
  const { gsap } = window;
  if (!gsap) return show();

  const enter = () => {
    // Already visible (slow connection): leave it alone rather than hide it again.
    if (!root.classList.contains("hero-wait")) return;
    show();
    gsap.timeline({ defaults: { ease: "expo.out", duration: 1.3 } })
      .from(".name-first", { opacity: 0, xPercent: -14 })
      .from(".name-last", { opacity: 0, xPercent: 22 }, 0.12)
      .from(".hero-ball img", { opacity: 0, duration: 0.8, clearProps: "opacity" }, 0.2)
      .from(".hero-main > *", { opacity: 0, y: 28, duration: 0.8, stagger: 0.07, clearProps: "opacity,transform" }, 0.45)
      .from(".hero-next", { opacity: 0, y: 28, duration: 0.8, clearProps: "opacity,transform" }, 0.8);
  };

  gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
    // Every time the opening bursts, or straight away when there is no opening.
    window.addEventListener("intro:reveal", enter);
    if (!root.classList.contains("intro-on")) document.fonts.ready.then(enter);

    // Leaving pulls the name apart. The h1 lines move here, the cursor uses other properties.
    const apart = gsap.timeline({ paused: true, defaults: { ease: "none" } })
      .to(".name-first", { x: () => window.innerWidth * -0.16, y: () => window.innerHeight * 0.22 }, 0)
      .to(".name-last", { x: () => window.innerWidth * 0.14, y: () => window.innerHeight * -0.06 }, 0)
      .to(".hero-main", { y: () => window.innerHeight * -0.12 }, 0);
    window.heroGate.watch((gone) => apart.progress(gone));
    window.addEventListener("resize", () => apart.progress(0).invalidate().progress(window.heroGate.gone)); // a phone turned on its side
  });

  // Cursor depth: the back word moves with the far wall, the front word against it.
  gsap.matchMedia().add("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
    const h1 = document.querySelector(".hero h1");
    const layers = [[".name-first", 14], [".name-last", -34]].map(([name, depth]) => {
      const element = h1.querySelector(name);
      const set = (axis) => gsap.quickTo(element, `--${axis}`, { duration: 0.9, ease: "power3.out" });
      return { depth, x: set("lean-x"), y: set("lean-y") };
    });
    window.addEventListener("pointermove", (event) => {
      if (window.heroGate.gone) return;
      const x = event.clientX / window.innerWidth - 0.5;
      const y = event.clientY / window.innerHeight - 0.5;
      layers.forEach((layer) => {
        layer.x(x * layer.depth);
        layer.y(y * layer.depth * 0.6);
      });
    }, { passive: true });
  });
})();
