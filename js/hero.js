/* Hero entrance and scroll effect (GSAP + SplitText + ScrollTrigger).
   The head of index.html adds .hero-wait so nothing flashes before the entrance.
   That class removes itself after a moment, so the hero shows even if GSAP never loads. */
(() => {
  "use strict";

  const root = document.documentElement;
  const show = () => root.classList.remove("hero-wait");
  const { gsap, ScrollTrigger, SplitText } = window;
  if (!gsap || !ScrollTrigger || !SplitText) return show();
  gsap.registerPlugin(ScrollTrigger, SplitText);

  const enter = () => {
    // Already visible (slow connection): leave it alone rather than hide it again.
    if (!root.classList.contains("hero-wait")) return;
    show();

    const name = SplitText.create(".hero h1", { type: "chars", charsClass: "hero-char" });
    gsap.timeline({ defaults: { ease: "power2.out" } })
      .from(name.chars, {
        opacity: 0, yPercent: 40, filter: "blur(6px)", duration: 0.7, stagger: 0.05,
        onComplete: () => name.revert(),
      })
      // Only opacity is cleared: the scroll effect below shares this image's transform.
      .from(".hero-planet img", { opacity: 0, scale: 0.85, duration: 1.1, clearProps: "opacity" }, 0.1)
      .from(".hero-main > *, .recently", { opacity: 0, y: 20, duration: 0.5, stagger: 0.07, clearProps: "opacity,transform" }, 0.35)
      .from(".proof li", { opacity: 0, y: 12, duration: 0.4, stagger: 0.1, clearProps: "opacity,transform" }, 0.8);
  };

  gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
    // After the opening bursts, or straight away when there is no opening.
    if (root.classList.contains("intro-on")) window.addEventListener("intro:reveal", enter, { once: true });
    else document.fonts.ready.then(enter);

    // Scrolling away: the name blurs out and the planet turns.
    gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: ".hero", start: "top top+=64", end: "55% top", scrub: 0.4 },
    })
      .to(".hero h1", { opacity: 0, scale: 0.92, y: 200, filter: "blur(10px)" }, 0)
      .to(".hero-planet img", { rotation: 14, y: 40 }, 0);
  });
})();
