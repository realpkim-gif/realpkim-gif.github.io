/* The 3D planet: it waits whole in the opening, fills with light, bursts, and stays shattered
   in the hero, its pieces circling close together. Leaving the hero opens them up in a slight
   swirl that passes the camera and unravels off both sides of the screen, the top first, clear of the text. In Get in touch
   they slowly gather into the ringed planet. Back to start turns the page itself into the planet, and the rocks fall into place
   around it. One scene does all of it.
   js/look.js holds its lights, materials and quality steps, and js/warp.js the page that curls up.

   three.js draws it, GSAP times it, and a studio HDRI lights it. The shatter follows
   "Exploding 3D Objects with Three.js" by Yuri Artiukh for Codrops
   (https://tympanus.net/codrops/?p=39110), whose pieces are in assets/models/shards.js.

   In Get in touch, the .ball box in CSS says where the pieces gather. In the hero they fill the
   screen, and keep clear of the text.
   The head of index.html decides whether the opening runs (.intro-on). With reduced motion,
   or if anything fails to load, the still picture in .ball stays instead. */
(() => {
  "use strict";

  const THREE_BASE = "https://cdn.jsdelivr.net/npm/three@0.188.0";
  const HDRI_URL = "https://cdn.jsdelivr.net/npm/@pmndrs/assets@1.7.0/hdri/studio.exr.js"; // Poly Haven, CC0
  // Mars surface color and elevation, by James Hastings-Trew (planetpixelemporium.com). Free to use
  // in a project but not to redistribute, so they are linked, not copied into this repository.
  const SKIN = "https://cdn.jsdelivr.net/gh/jeromeetienne/threex.planets@3de707594b1178ba32c62199bf29efdf90f59cf0/images/";
  const RING_TEXT = "Patrick Kim";
  const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--ball-${name}`).trim();

  const root = document.documentElement;
  const intro = document.getElementById("intro");
  const gate = window.heroGate; // js/gate.js: 0 in the hero, 1 on the page below it
  const main = document.querySelector("main");
  const footer = document.querySelector(".site-footer");
  /* Out of reach while the opening covers them. In the hero the footer stays out of reach. */
  const holdBack = (isHeld) => {
    main.inert = isHeld;
    footer.inert = isHeld || gate.gone === 0;
  };
  const { gsap, ScrollTrigger } = window;
  const isOn = () => root.classList.contains("intro-on");

  let burst = null; // set once the scene is ready
  let stopSweep = () => {}; // ends Back to start at once

  /* Hands the page over: unlocks scrolling and starts the hero entrance. */
  const reveal = () => {
    if (!isOn()) return;
    root.classList.remove("intro-on");
    holdBack(false);
    window.dispatchEvent(new Event("intro:reveal"));
  };
  const enter = () => {
    if (!isOn()) return;
    if (burst) burst();
    else reveal();
  };

  /* ---------- Ways in: the planet, which is a real button for the keyboard too ---------- */
  {
    const hint = document.getElementById("intro-hint");
    document.addEventListener("click", (event) => {
      if (!isOn() || root.classList.contains("is-sweeping")) return;
      if (event.target.closest(".intro-enter")) enter();
      // Section links go straight there. Email and the menu work without leaving the opening.
      else if (event.target.closest(".site-header a, .skip-link")?.hash) reveal();
      // Beside the planet, the words point to it.
      else if (intro.contains(event.target) && !gsap.isTweening(hint)) gsap.fromTo(hint, { y: 0 }, { y: -10, duration: 0.16, ease: "sine.out", repeat: 3, yoyo: true, clearProps: "transform" });
    }, true);
    // The browser's Back button, after Back to start, leads to a section again.
    window.addEventListener("popstate", () => {
      stopSweep();
      if (location.hash) reveal();
    });
    if (window.matchMedia("(pointer: coarse)").matches) intro.querySelector("button").textContent = "Tap to enter";
  }

  /* ---------- Loading ---------- */
  const loadScript = (src) => new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });

  /* Format: Uint16 count, then (vertex values, index count) per shard; Int16 positions
     scaled by 32000; Uint16 indices. */
  const readShards = () => {
    const bytes = Uint8Array.from(atob(window.BALL_SHARDS), (char) => char.charCodeAt(0)).buffer;
    const count = new Uint16Array(bytes, 0, 1)[0];
    const sizes = new Uint16Array(bytes, 2, count * 2);
    const totals = [0, 0];
    sizes.forEach((size, i) => { totals[i % 2] += size * (i % 2 ? 1 : 3); });
    const start = 2 + count * 4;
    const positions = new Int16Array(bytes, start, totals[0]);
    const indices = new Uint16Array(bytes, start + totals[0] * 2, totals[1]);
    let p = 0;
    let q = 0;
    return Array.from({ length: count }, (_, i) => ({
      positions: positions.subarray(p, p += sizes[i * 2] * 3),
      indices: indices.subarray(q, q += sizes[i * 2 + 1]),
    }));
  };

  /* Same numbers every visit, so the live ball matches its still picture. */
  let seed = 11;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  /* ---------- Scene ---------- */
  const build = async (THREE, hdri, skin) => {
    const { Vector3 } = THREE;
    const CAMERA = 10;
    const renderer = new THREE.WebGLRenderer({
      antialias: true, alpha: true, powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: true, // no graphics card: the still picture is smoother
    });

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(26, 1, 2, 60);
    const pixelsHigh = 2 * CAMERA * Math.tan(THREE.MathUtils.degToRad(13)); // scene units from top to bottom

    const place = new THREE.Group(); // where the ball is and how big
    const world = new THREE.Group(); // how it is turned
    world.rotation.set(0.3, 0, -0.2);
    const ball = new THREE.Group();
    world.add(ball);
    place.add(world);
    scene.add(place);

    const broken = new Vector3(-0.6, -0.42, 0.68).normalize(); // the side that is cracked open
    const look = window.ballLook(THREE, { renderer, scene, place, token, hdri, skin, broken }); // js/look.js
    const { key, wall, core, glow, air } = look;
    const warp = window.ballWarp(THREE, { renderer, scene, look, token, skin }); // js/warp.js
    ball.add(core, glow, air);

    const shards = readShards().map((shape) => {
      const { geometry, center } = look.carve(shape);
      const way = center.clone().normalize();
      const angle = way.angleTo(broken);
      const near = Math.max(0, 1 - angle / 0.95); // 1 in the middle of the broken side
      return {
        geometry, center, way, near,
        rest: near ? near * (0.1 + random() * 0.8) : 0,
        tilt: near * (random() - 0.5) * 2.4,
        // Shattered in the hero: where it circles, as radius, height and starting angle, and how fast.
        orbit: { radius: 0.75 + random() ** 0.8 * 1.35, height: way.y * 0.7 + (random() - 0.5) * 0.5, angle: random() * Math.PI * 2 },
        pace: 0.05 + random() * 0.07, // idle orbit, in radians a second
        looseTilt: (random() - 0.5) * 5,
        phase: random() * Math.PI * 2,
        reach: 1.5 + random() * 6,
        // Leaving: when it goes (0 to 0.35), how briskly it circles, and how far out and up it ends.
        leave: random() * 0.35,
        tall: 0, // how high up it swirls, from 0 to 1
        turns: (0.7 + random() * 0.5) * Math.PI * 2,
        wide: 0.45 + random() * 0.75, // of half the screen
        rise: random() * 1.3 - 0.35,
        spin: 0.1 + random() * 0.14, // idle tumble, in radians a second
        axis: new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
        lift: 0,
        angle: 0, // how far it has tumbled, and how fast it is tumbling
        speed: 0,
        around: 0, // how far it has circled
        strip: 0, // of the swirl, counted from the top
        isBack: false, // whether it is in the back half of its strip as that unravels, the side of the screen it
        side: 1, //       leaves by, and its place in line: the first leaves at 0, the last at 1
        inLine: 0,
        layer: 1, // of the swirl: 0 in its core, 1 in its wall, 2 around it
        spread: { radius: 1, angle: 0, depth: 0 }, // place during Back to start, set by spreadOut
        turnToFall: 0, // then the nearest falls first (0) and the farthest last (1)
        before: new Vector3(), // where it was a frame ago, and how fast it moved: its sound comes from that
        rush: 0,
      };
    });

    /* The swirl is made of strips, one above the other, with more rocks in the wide ones at the top. */
    const STRIPS = 6;
    [...shards].sort((one, two) => one.orbit.height - two.orbit.height).forEach((shard, i) => {
      const down = (1 - (i / (shards.length - 1)) ** 0.6) * STRIPS;
      shard.strip = Math.min(STRIPS - 1, Math.floor(down));
      shard.tall = 1 - (shard.strip + 0.5 + (down - shard.strip - 0.5) * 0.8) / STRIPS;
      shard.layer = i % 3;
    });

    /* Get in touch: where each piece comes from, always on the planet's side of the text, and how loosely it sits in the planet:
       further out on the broken side, closer at the top. */
    shards.forEach((shard) => {
      const { way, near } = shard;
      shard.goal = new Vector3(random(), random(), random() * 5.5 - 3); // across and up its share of the screen, and depth
      shard.loose = (0.1 + random() * 0.3 + near * random() * 0.9) * (way.y > 0.3 ? 0.6 : 1);
      shard.crooked = (random() - 0.5) * (0.7 + near * 2);
      shard.angle = isOn() ? shard.tilt : shard.looseTilt;
    });

    /* The planet's rings there: flat bands of dust that take its shadow and cast their own. */
    const RINGS = [1.2, 1.55];
    const dust = document.createElement("canvas");
    dust.width = 1024;
    dust.height = 1024;
    const pen = dust.getContext("2d");
    for (let r = RINGS[0] / RINGS[1]; r < 0.995; r += 0.004) {
      const isGap = r > 0.905 && r < 0.925;
      pen.globalAlpha = isGap ? 0 : 0.55 + random() * 0.45;
      pen.strokeStyle = random() > 0.45 ? token("light") : token("mantle");
      pen.lineWidth = 2.6;
      pen.beginPath();
      pen.arc(512, 512, r * 512, 0, Math.PI * 2);
      pen.stroke();
    }
    const dustMap = new THREE.CanvasTexture(dust);
    dustMap.colorSpace = THREE.SRGBColorSpace;
    dustMap.anisotropy = 8;
    const rings = new THREE.Mesh(
      new THREE.RingGeometry(...RINGS, 192),
      look.printed(dustMap)
    );
    rings.customDepthMaterial = new THREE.MeshDepthMaterial({ map: dustMap, alphaTest: 0.3, side: THREE.DoubleSide });
    rings.rotation.x = -Math.PI / 2;
    rings.castShadow = true;
    rings.receiveShadow = true;
    rings.renderOrder = 2;
    world.add(rings);

    const vertexCount = shards.reduce((sum, shard) => sum + shard.geometry.attributes.position.count, 0);
    const pieces = new THREE.BatchedMesh(shards.length, vertexCount, 0, look.rock);
    pieces.castShadow = true;
    pieces.receiveShadow = true;
    pieces.frustumCulled = false;
    pieces.perObjectFrustumCulled = false;
    shards.forEach((shard) => {
      shard.id = pieces.addInstance(pieces.addGeometry(shard.geometry));
      shard.geometry.dispose();
    });
    ball.add(pieces);
    warp.setRocks(pieces);

    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const spot = new Vector3();
    const size = new Vector3();
    const circling = new Vector3();
    const toBall = new THREE.Matrix4(); // from the scene into the turning ball
    const { clamp, lerp, smoothstep } = THREE.MathUtils;
    /* Speed limits in every phase, in radians a second: a rock on its own axis, a rock around
       the middle, and the whole group. */
    const TUMBLE_MAX = 1.2;
    const ORBIT_MAX = 1;
    const SWIRL_MAX = 0.75; // around the middle as they leave the hero, all in the same direction
    const GROUP_MAX = 0.4; // plus its idle sway
    const lead = new Vector3();
    const turnGroup = (x, y, z, seconds) => {
      const { rotation } = world;
      lead.set(x - rotation.x, y - rotation.y, z - rotation.z).multiplyScalar(4).clampLength(0, GROUP_MAX).multiplyScalar(seconds);
      rotation.set(rotation.x + lead.x, rotation.y + lead.y, rotation.z + lead.z);
    };
    /* Back to start: the pieces swing around the whole screen, about as far out as the burst throws
       them. Radius 1 reaches the edge of the screen, whatever its shape. */
    const thrown = new THREE.Euler(0.3, 1.1, -0.2); // how the planet is turned when it bursts
    const spreadOut = () => {
      shards.forEach(({ center, way, rest, reach, spread }) => {
        spot.copy(center).addScaledVector(way, rest + reach).applyEuler(thrown).multiplyScalar(middle.scale);
        const closer = CAMERA / (CAMERA - Math.min(spot.z, 6));
        const x = (spot.x * closer) / edge.x;
        const y = (spot.y * closer) / edge.y;
        spread.angle = Math.atan2(y, x);
        spread.radius = 0.86 * Math.hypot(x, y);
        spread.depth = clamp(spot.z, -5, 2.4);
      });
      [...shards].sort((one, two) => one.spread.radius - two.spread.radius)
        .forEach((shard, i) => { shard.turnToFall = i / (shards.length - 1); });
    };
    /* Then the planet's gravity takes them: each hangs for a moment and falls faster the closer it gets,
       near ones first. It lands with a tiny rebound. state.fall counts the seconds. */
    const FALL = 1; // how long one piece falls
    const WAIT = warp.isCore ? 1.5 : 1.1; // how much later the farthest one starts
    const heldUp = ({ turnToFall }) => {
      const fallen = clamp((state.fall - turnToFall * WAIT) / FALL, 0, 1);
      return 1 - fallen ** 2.6;
    };
    const rebound = ({ turnToFall }) => {
      const after = state.fall - turnToFall * WAIT - FALL;
      return after > 0 ? 0.016 * Math.exp(-6 * after) * Math.abs(Math.sin(after * 10)) : 0;
    };
    const swing = new Vector3();
    const swingAt = ({ spread, around, wide }, out) => {
      const angle = spread.angle + around;
      const radius = lerp(spread.radius, wide, out);
      const away = 1 - spread.depth / CAMERA; // x and y are as seen on screen
      return swing.set(Math.cos(angle) * radius * edge.x * away, Math.sin(angle) * radius * edge.y * away, spread.depth).applyMatrix4(toBall);
    };

    /* Leaving the hero: the pieces open up around the screen in a slight swirl, and pass close to the camera. SWIRL
       mixes a little of a tornado into the loose cloud they already are. twisted is twistedCylinder from three.js's
       own example webgpu_tsl_vfx_tornado (MIT), with the example's numbers: how far from the middle the wind blows at
       each height.
       Then it unravels, one strip at a time from the top down: the wind carries the back half of a strip to the left
       and the front half to the right, so each is pulled out into a line, one rock after the other, off that side of the
       screen. So the page's text is left clear.
       It is seen from a little above, so every strip is a ring with depth: its back stands higher, far away in the haze,
       and leaves behind everything, and its front hangs lower, close to the camera, and leaves in front of everything.
       Three layers of rocks, one inside the other, slide past each other. */
    const SWIRL = 0.25; // how much of a tornado it is: at 0 the cloud of rocks only opens up, at 1 it is a full funnel
    const LAYERS = [{ wide: 0.6, pace: 1 }, { wide: 0.9, pace: 0.86 }, { wide: 1.14, pace: 0.74 }];
    const NEAR = 4.6; // toward the camera, which stands at 10, and away from it
    const FAR = -6.8;
    const ABOVE = 0.2; // how much higher the back stands than the middle, as a share of half the screen
    const NEXT = 0.135; // shares of the time it all takes: from one strip to the next, from the first rock of a strip to
    const LINE = 0.11; //  its last, and how long one rock is on its way. Five times NEXT and the other two make 1
    const FLIGHT = 0.215;
    const unravel = (shard) => { // how far off it is, from 0 to 1
      const start = shard.strip * NEXT;
      if (state.aside <= start || state.aside === 1) { // still whole, or all gone
        // On the way back they fly in the way the wind blows as well, and join a little further around.
        const place = (shard.orbit.angle + shard.around + (isReturning ? 0.7 : 0)) / Math.PI;
        shard.isBack = Math.floor(place) % 2 === 0;
        shard.side = shard.isBack === isReturning ? 1 : -1;
        shard.inLine = isReturning ? place % 1 : 1 - place % 1;
      }
      return clamp((state.aside - start - shard.inLine * LINE) / FLIGHT, 0, 1);
    };
    const twisted = (elevation, angle, time, amplitude) => (elevation - 0.3) ** 2 + amplitude + Math.sin((elevation - time) * 20 + angle * 2) * 0.05;
    const swirlAt = (shard, left) => {
      const angle = shard.orbit.angle + shard.around;
      const { wide } = LAYERS[shard.layer];
      const funnel = (twisted(0.25 + shard.tall * 0.75, angle, clock * 0.2, 0.13) / lerp(0.9, 0.52, state.open)) * wide; // narrow at the foot
      const radius = lerp(shard.orbit.radius * lerp(0.3, 0.42, state.open), funnel, SWIRL);
      const line = smoothstep(left, 0, 0.6);
      const deep = lerp(Math.min(1, radius * 1.15), 0.72 + shard.layer * 0.14, line);
      const back = lerp(Math.sin(angle), shard.isBack ? 1 : -1, line); // 1 at the back, -1 at the front
      const depth = lerp(NEAR, FAR, 0.5 + 0.5 * back * deep);
      const away = 1 - depth / CAMERA; // near pieces cross the whole height of the screen too
      // The front rushes past the camera, and the back, far away, drifts off more evenly.
      const x = lerp(Math.cos(angle) * radius * edge.x * 1.1 * lerp(1, away, 0.5), shard.side * (edge.x * (1 + shard.wide * 0.4) + 0.6) * Math.max(away, 0.5), left ** (shard.isBack ? 1.4 : 2));
      return swing.set(x, (shard.tall * 2.3 - 1.15 + back * deep * ABOVE) * edge.y * away, depth).applyMatrix4(toBall);
    };

    /* Pieces drift while loose, and turn the short way home when they gather. Only speeds are set
       here, never angles, so no change of phase can make a rock jump or race. */
    const tumble = (shard, left, sweeping, isHero, seconds) => {
      const stir = isSwirling ? 0.3 * state.vortex : Math.max(state.burst, left, sweeping);
      let free = left;
      if (isHero) free = isHoming ? 0 : Math.min(1, state.loose + state.burst * 5);
      const off = (isHero ? shard.tilt : shard.crooked) - shard.angle;
      const homeward = clamp(Math.atan2(Math.sin(off), Math.cos(off)) * (isHoming ? 4 : 2), -TUMBLE_MAX, TUMBLE_MAX);
      const drifting = isPaused ? 0 : Math.min(TUMBLE_MAX, shard.spin * (1 + 4 * stir));
      shard.speed += (lerp(homeward, drifting, free) - shard.speed) * (1 - Math.exp(-8 * seconds));
      shard.angle += shard.speed * seconds;
      const orbiting = isSwirling ? lerp(shard.pace, SWIRL_MAX * (0.85 + shard.leave * 0.43) * LAYERS[shard.layer].pace, state.pull) * (1 - left) : Math.min(ORBIT_MAX, shard.pace + shard.turns * 0.12 * stir);
      if (!isPaused) shard.around += orbiting * seconds;
    };

    /* The rocks' sound (js/sound.js): it follows how fast they move, and each one that stops short knocks. */
    let moved = 0;
    const listen = (shard, seconds, isSeen) => {
      const speed = isSeen && seconds ? (spot.distanceTo(shard.before) * place.scale.x) / seconds : 0;
      shard.before.copy(spot);
      if (speed > 60) return; // the scene changed
      moved += speed;
      if (isSeen && shard.rush - speed > 1.6) window.siteSound?.knock(Math.min(1, (shard.rush - speed) / 6), clamp(spot.x / 1.2, -1, 1));
      shard.rush = speed;
    };

    let isBeside = true; // Get in touch: the planet stands beside the text, or below it on narrow screens
    const moveShards = (cursor, gone, isHero, seconds) => shards.forEach((shard) => {
      const loose = isSweeping ? heldUp(shard) : state.loose;
      const float = Math.sin(clock * 0.6 + shard.phase) * loose;
      const rising = 1 - Math.exp(-7.7 * seconds);
      const sooner = isSweeping ? 1 + 0.45 * smoothstep(shard.wide, 0.7, 1.2) : 1;
      const left = isHero && !isSweeping ? unravel(shard) : clamp((gone * sooner - shard.leave) / 0.65, 0, 1);
      const sweeping = state.whirl;
      tumble(shard, left, sweeping, isHero, seconds);
      let scale;
      if (isHero) {
        spot.copy(shard.center).addScaledVector(shard.way, shard.rest + shard.reach * state.burst + (isSweeping ? rebound(shard) : 0));
        if (loose) {
          const angle = shard.orbit.angle + shard.around;
          circling.set(Math.cos(angle) * shard.orbit.radius, shard.orbit.height + float * 0.04, -Math.sin(angle) * shard.orbit.radius);
          if (sweeping) circling.lerp(swingAt(shard, left * (2 - left)), sweeping);
          else if (state.vortex && !isSweeping) circling.lerp(swirlAt(shard, left), state.vortex);
          spot.lerp(circling, loose);
        }
        // Pieces under the cursor rise toward it, then settle back.
        const pull = cursor ? Math.max(0, 1 - spot.angleTo(cursor) / 0.6) : 0;
        shard.lift += (pull * pull * 0.34 - shard.lift) * rising;
        spot.multiplyScalar(1 + shard.lift);
        scale = lerp(0.985, lerp(0.72, isSweeping ? 1.2 : 0.985, isSweeping ? sweeping : state.vortex), loose) * (1 - smoothstep(left, sweeping ? 0.1 : 0.9, 1));
      } else {
        const pull = cursor ? Math.max(0, 1 - shard.way.angleTo(cursor) / 0.6) : 0;
        shard.lift += (pull * pull * 0.34 - shard.lift) * rising;
        spot.copy(shard.center).addScaledVector(shard.way, shard.loose + float * 0.05 + shard.lift);
        const { goal } = shard;
        if (isBeside) circling.set(lerp(0.36, 1.7, goal.x) * edge.x, lerp(-1.3, 1.3, goal.y) * edge.y, goal.z);
        else circling.set(lerp(-1.5, 1.5, goal.x) * edge.x, lerp(-edge.y * 1.2, home.y + home.scale * 1.3, goal.y), goal.z);
        circling.applyMatrix4(toBall);
        spot.lerp(circling, left * (2 - left));
        scale = 0.985 * (1 - smoothstep(left, 0.05, 0.95));
      }
      listen(shard, seconds, scale > 0.05 && left < 0.95);
      turn.setFromAxisAngle(shard.axis, shard.angle + float * 0.12);
      pieces.setMatrixAt(shard.id, matrix.compose(spot, turn, size.setScalar(Math.max(0.0001, scale))));
    });

    /* Light rays from inside, while the planet charges up and bursts. The pieces are drawn black
       in front of the bright core, then that picture is smeared away from the core: volumetric
       light scattering, as in GPU Gems 3, chapter 13, by Kenny Mitchell. They are soft, so they are worked
       out at half size and then laid over the scene. */
    const mask = new THREE.WebGLRenderTarget(1, 1);
    const black = new THREE.MeshBasicMaterial({ color: "#000000" });
    const light = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    const shafts = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false,
        uniforms: {
          mask: { value: mask.texture }, from: { value: new THREE.Vector2() }, wide: { value: 1 },
          reach: { value: 1 }, amount: { value: 0 }, shine: { value: 1 },
          ...Object.fromEntries(["ray-deep", "ray", "ray-hot"].map((name) => [name.replace("-", ""), { value: new THREE.Color().setStyle(token(name), THREE.LinearSRGBColorSpace) }])),
        },
        vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: `
          uniform sampler2D mask;
          uniform vec2 from;
          uniform float wide, reach, amount, shine;
          uniform vec3 raydeep, ray, rayhot;
          varying vec2 at;
          const int STEPS = 56;
          void main() {
            vec2 way = (at - from) / float(STEPS);
            float start = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); // evens out between neighbors
            vec2 spot = at - way * start;
            float light = 0.0, fade = 1.0;
            for (int i = 0; i < STEPS; i++) {
              light += texture2D(mask, spot).r * fade;
              fade *= 0.982;
              spot -= way;
            }
            light /= float(STEPS);
            float far = length((at - from) * vec2(wide, 1.0)) / reach; // 1 at the planet's edge
            float shaft = smoothstep(0.02, 0.5, light * shine) * 1.5 * exp(-far * 0.1) * (1.0 - smoothstep(1.4, 4.8, far));
            float glow = exp(-far * far * 0.5) * 0.5 * smoothstep(0.55, 1.05, far); // the cracks stay visible
            float power = (shaft + glow) * amount;
            float cover = smoothstep(0.02, 0.7, power);
            // Blood orange in the body of the light, white-hot in the middle, and a pale gold edge:
            // a red one would turn gray against the blue page.
            vec3 color = mix(vec3(1.0, 0.88, 0.68), rayhot, smoothstep(0.08, 0.3, power));
            color = mix(color, mix(ray, raydeep, 0.45 * smoothstep(0.5, 1.2, far)), smoothstep(0.22, 0.75, power));
            color = mix(color, rayhot, 0.9 * smoothstep(0.95, 1.6, power));
            color = mix(color, vec3(1.0, 0.93, 0.78), smoothstep(1.3, 1.9, power) * exp(-far * 0.7));
            gl_FragColor = vec4(color * cover, cover);
          }`,
      })
    );
    shafts.frustumCulled = false;
    const rays = new THREE.Mesh(shafts.geometry, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true,
      uniforms: { light: { value: light.texture } }, vertexShader: shafts.material.vertexShader,
      fragmentShader: `
        uniform sampler2D light;
        varying vec2 at;
        void main() { // the average of the neighbors, so no grain is left
          vec2 near = 1.0 / vec2(textureSize(light, 0));
          vec2 side = vec2(near.x, -near.y);
          gl_FragColor = (texture2D(light, at + near) + texture2D(light, at - near) + texture2D(light, at + side) + texture2D(light, at - side)) / 4.0;
        }`,
    }));
    rays.frustumCulled = false;
    rays.renderOrder = 9;
    scene.add(rays);
    const drawRays = () => {
      const hidden = [wall, air, ring, rings, rays].filter((part) => part.visible);
      hidden.forEach((part) => { part.visible = false; });
      pieces.material = black;
      core.scale.multiplyScalar(1.42);
      core.updateMatrixWorld();
      renderer.shadowMap.enabled = false;
      renderer.setRenderTarget(mask);
      renderer.setClearColor("#000000", 1);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setClearColor("#000000", 0);
      renderer.setRenderTarget(light);
      renderer.render(shafts, camera);
      renderer.setRenderTarget(null);
      renderer.shadowMap.enabled = true;
      core.scale.divideScalar(1.42);
      core.updateMatrixWorld();
      pieces.material = look.rock;
      hidden.forEach((part) => { part.visible = true; });
    };

    /* The name, wrapped around the ball during the opening. */
    let ring = null;
    {
      const radius = 1.5;
      const height = 0.5;
      const canvas = document.createElement("canvas");
      canvas.width = 4096;
      const pixels = canvas.width / (2 * Math.PI * radius);
      canvas.height = Math.round(height * pixels);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = getComputedStyle(document.querySelector(".hero")).color;
      ctx.font = `800 ${0.4 * pixels}px Archivo, sans-serif`;
      ctx.fontStretch = "expanded";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < 3; i += 1) {
        ctx.fillText(RING_TEXT, (canvas.width * (i + 0.5)) / 3, canvas.height * 0.53, canvas.width / 3.1);
      }
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      ring = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, height, 160, 1, true),
        look.printed(map, { emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.4, toneMapped: false })
      );
      ring.customDepthMaterial = new THREE.MeshDepthMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide });
      ring.castShadow = true;
      ring.receiveShadow = true;
      ring.renderOrder = 2; // in front of the air
      ring.rotation.y = 0.25 - Math.PI / 3;
      ring.visible = isOn();
      world.add(ring);
    }

    /* ---------- Where the ball goes ---------- */
    const stages = {};
    document.querySelectorAll(".stage").forEach((stage) => {
      const section = stage.parentElement;
      stages[stage.dataset.stage] = { stage, section, box: section.querySelector(".ball") };
    });
    /* charge: light building up inside. loose: 0 is whole, 1 is shattered.
       apart runs from 0 to 1, all pieces gone: in Get in touch. In the hero, gate.gone does that.
       During Back to start: swept does the same, whirl brings the rocks onto their wide swing and fall
       lets them drop, dolly moves the camera, calm stills the cursor's lean, shine lights the air and ember lets the core light the rocks landing on it.
       Leaving the hero: pull is how fast they swirl, vortex takes them from their orbit into the swirl, open
       widens it, and aside runs from 0 to 1 while it unravels. */
    const isWhole = isOn();
    const state = { charge: 0, burst: 0, squeeze: 1, home: isWhole ? 0 : 1, loose: isWhole ? 0 : 1, apart: 1, swept: 0, whirl: 0, fall: 0, shade: 1, dolly: 1, calm: 1, shine: 0, ember: 0, pull: 0, vortex: 0, open: 0, aside: 0 };
    let current = stages.hero;
    const home = { x: 0, y: 0, scale: 1 };
    const middle = { x: 0, y: 0, scale: 1 };
    const edge = { x: 1, y: 1 }; // the screen's right and top edge, in scene units

    const navbar = document.querySelector(".nav");
    const canvasShape = { wide: 1, high: 1 }; // width over height, and scene units from top to bottom
    const layout = () => {
      // Back to start uses the hero's view, so nothing shifts as one becomes the other.
      const isHero = current !== stages.contact;
      const { stage, box } = isHero ? stages.hero : current;
      // The hero is composed below the navbar, and its view extends up behind it.
      const above = isHero ? navbar.offsetHeight : 0;
      const width = stage.clientWidth;
      const height = stage.clientHeight - above;
      if (!width || height <= 0) return;
      const top = stage.getBoundingClientRect().top + above;
      const old = renderer.getSize(new THREE.Vector2());
      if (old.x !== width || old.y !== height + above) renderer.setSize(width, height + above, false); // setting it blanks the canvas
      camera.aspect = width / height;
      canvasShape.wide = width / (height + above);
      canvasShape.high = pixelsHigh * (1 + above / height);
      if (above) camera.setViewOffset(width, height, 0, -above, width, height + above);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      const unit = pixelsHigh / height;
      edge.x = (width / 2) * unit;
      edge.y = (height / 2) * unit;
      mask.setSize(Math.ceil(width / 3), Math.ceil(height / 3));
      light.setSize(Math.ceil(width / 2), Math.ceil((height + above) / 2));
      const to = (target, x, y, radius) => {
        target.x = (x - width / 2) * unit;
        target.y = (height / 2 - y) * unit;
        target.scale = radius * unit;
      };
      const rest = box.getBoundingClientRect();
      // The picture leaves room around the ball for loose pieces: its radius is 26.5% of the box.
      to(home, rest.left + rest.width / 2, rest.top + (isHero ? gate.offset : 0) - top + rest.height / 2, rest.width * 0.265);
      const screen = Math.min(height, window.innerHeight - top);
      to(middle, width / 2, screen * 0.45, Math.min(width * 0.29, screen * 0.27));
      if (isHero) spreadOut();
      else isBeside = home.x > edge.x * 0.3;
      const reach = Math.max(3.4 * home.scale, 3.4 * middle.scale, edge.x * 1.2 + 0.8);
      Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: -6, far: 24 }); // also from behind the light, where they pass the camera
      key.shadow.camera.updateProjectionMatrix();
    };
    const moveTo = (name) => {
      if (current === stages[name] && renderer.domElement.isConnected) return;
      current = stages[name];
      current.stage.append(renderer.domElement);
      layout();
    };
    moveTo("hero");
    new ResizeObserver(layout).observe(document.body);

    let isAtContact = false;
    let opening = null; // the burst, while it plays
    let sweep = null; // Back to start
    let isSweeping = false; // the rocks are over the page
    let isSwirling = false; // and here too, between the hero and the page
    let isReturning = false; // on the way back to the hero
    let isHoming = false; // they turn back to how they fit together
    const watcher = new IntersectionObserver(([entry]) => { isAtContact = entry.isIntersecting; });
    watcher.observe(stages.contact.section);

    /* ---------- Cursor: moves the camera, so near and far shift by different amounts ---------- */
    const lean = { x: 0, y: 0 };
    const leanX = gsap.quickTo(lean, "x", { duration: 0.9, ease: "power3.out" });
    const leanY = gsap.quickTo(lean, "y", { duration: 0.9, ease: "power3.out" });
    const pointer = new THREE.Vector2(9, 9);
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      window.addEventListener("pointermove", (event) => {
        if (isSweeping) return;
        leanX(event.clientX / window.innerWidth - 0.5);
        leanY(event.clientY / window.innerHeight - 0.5);
        const frame = current.stage.getBoundingClientRect();
        pointer.set(((event.clientX - frame.left) / frame.width) * 2 - 1, 1 - ((event.clientY - frame.top) / frame.height) * 2);
      }, { passive: true });
    }
    const ray = new THREE.Raycaster();
    const sphere = new THREE.Sphere();
    const touch = new Vector3();
    const findCursor = (isHero) => {
      ray.setFromCamera(pointer, camera);
      sphere.center.copy(place.position);
      sphere.radius = place.scale.x * (isHero ? lerp(1.05, 1.6, state.loose) : 1.05);
      return ray.ray.intersectSphere(sphere, touch) ? ball.worldToLocal(touch).normalize() : null;
    };

    /* ---------- Scrolling: the pieces go with the hero, and gather again at the end ----------
       The page's position says how far they may gather. They follow it slowly, however fast the visitor scrolls, and
       every visit starts with all of them apart. */
    const GATHER_MAX = 0.36; // the share of the way they go in a second, at most
    let atEnd = { progress: 1 };
    if (ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      const { section, box } = stages.contact;
      atEnd = ScrollTrigger.create({
        trigger: section, start: "top 60%",
        end: () => { // where the menu's link stops, if the planet shows there, or else the end of the page
          const { top } = section.getBoundingClientRect();
          const planet = box.getBoundingClientRect();
          const link = top + window.scrollY - navbar.offsetHeight;
          const isShown = planet.top + planet.height / 2 - top < window.innerHeight - navbar.offsetHeight;
          return Math.min(isShown ? link : Infinity, ScrollTrigger.maxScroll(window));
        },
      });
    }
    const gather = (seconds) => {
      if (root.classList.contains("is-sweeping")) return; // Back to start sends them off
      const most = GATHER_MAX * seconds;
      state.apart += clamp((1 - atEnd.progress - state.apart) * (1 - Math.exp(-3.6 * seconds)), -most, most);
    };

    /* ---------- Frame loop, on GSAP's ticker ---------- */
    let isPaused = false;
    let clock = 0;
    /* Aims well above 30 frames a second. When frames run slow, a weaker graphics card moves down the
       quality steps in js/look.js, and at last to the still picture, rather than to fewer frames. */
    let strain = 0;
    let calmFrames = 0;
    const climbed = new Set(); // the steps it has gone back up from, once each
    let lastFrame = 0;
    const keepSmooth = () => {
      const now = performance.now();
      const delta = now - lastFrame;
      lastFrame = now;
      if (delta > 250) return; // back from another tab, not slow
      const isLast = look.step === look.TIERS.length - 1;
      const limit = isLast ? 45 : 22; // a phone saving power shows 30 frames a second, and that is fine
      strain = Math.max(0, strain + (delta > limit * 2 ? 3 : delta > limit * 1.4 ? 2 : delta > limit ? 1 : -0.5));
      calmFrames = delta < 13 ? calmFrames + 1 : 0;
      // A step takes a moment itself, so it waits for a pause in the animation unless it is badly needed. Giving up 3D
      // is for good, so that takes seconds of slow frames: a computer that is busy for a moment keeps it.
      if (strain >= (isLast ? 60 : isSweeping || isSwirling || opening?.isActive() ? 24 : 7)) {
        strain = 0;
        if (isLast) retire();
        else look.setStep(look.step + 1);
      } else if (calmFrames > 400 && look.step && !climbed.has(look.step) && !isSweeping && !isSwirling && !opening?.isActive()) {
        climbed.add(look.step); // a step that failed twice is not tried again
        calmFrames = 0;
        look.setStep(look.step - 1);
      }
    };
    const mix = (from, to) => from + (to - from) * state.home;
    const WALL = wall.position.z;
    const frame = (time, delta) => {
      const isHero = isSweeping || isSwirling || gate.gone < 1;
      if (!isSwirling) {
        state.vortex = gate.gone;
        state.aside = gate.gone;
      }
      const loose = isSweeping ? 1 - smoothstep(state.fall, WAIT + 0.1, WAIT + 0.8) : state.loose; // of the planet as a whole
      const isSeen = isHero || isAtContact;
      renderer.domElement.style.visibility = isSeen ? "" : "hidden"; // a jump down the page leaves nothing behind
      if (isHero || !isSeen) state.apart = 1;
      if (!isSeen && clock) {
        window.siteSound?.gather(1, 0);
        window.siteSound?.hover(null);
        return;
      }
      moveTo(isSweeping || isSwirling ? "sweep" : isHero ? "hero" : "contact");
      keepSmooth();
      const seconds = Math.min(delta, 100) / 1000;
      if (!isPaused) clock += seconds;
      if (!isHero) gather(seconds);
      const gone = isSweeping ? state.swept : isHero ? state.aside : state.apart;

      // Pieces coming in for Back to start circle the middle of the screen rather than the planet's own place.
      const near = isSweeping ? 1 - smoothstep(gone, 0, 0.8) : 1;
      place.position.set(mix(middle.x, home.x) * near, mix(middle.y, home.y) * near, 0);
      place.scale.setScalar(mix(middle.scale, home.scale) * state.squeeze);
      turnGroup(
        0.3 + lean.y * state.calm * 0.35 + (isHero ? gone * 0.25 : 0),
        lean.x * state.calm * 0.6 + (isHero ? state.burst * 1.1 : gone * 0.5),
        -0.2 * near,
        seconds
      );
      ball.rotation.y = Math.sin(clock * 0.3) * 0.42; // sways, so the broken side stays in view
      ball.rotation.x = Math.sin(clock * 0.23) * 0.1;
      ring.rotation.y -= isPaused ? 0 : 0.32 * seconds;
      // The rings belong to the planet in Get in touch. They arrive last and are the first to go.
      rings.material.opacity = isHero ? 0 : Math.max(0, 1 - gone * 3);
      rings.visible = rings.material.opacity > 0.01 || !clock; // drawn once up front, so they never stutter in
      rings.scale.setScalar(1.06 + gone);
      // Only the whole planet holds its air.
      const { shared } = look;
      const shattered = isHero ? Math.min(1, Math.max(state.burst * 5, loose * 2)) : 1;
      shared.airy.value = Math.max(0, 1 - Math.max(state.charge, state.burst * 5, loose * 5));
      shared.glowing.value = 0.4 + 0.35 * state.shine;
      air.visible = isHero && shared.airy.value > 0;
      shared.drift.value = clock * 0.035;
      shared.ridge.value = 0.15 * place.scale.x;
      shared.closed.value = 1 - shattered;
      // Loose rocks shade each other while they crowd together, and stop as they fly apart.
      shared.dense.value = 0.85 * shattered * (1 - Math.min(1, state.burst * 2)) * (1 - Math.min(1, gone * 1.6)) * (1 - Math.min(1, state.whirl * 2)) * (isHero && !isSweeping ? 1 - state.vortex : 1);
      shared.crowd.value = place.scale.x * (isHero ? 2 : 1.5);
      // The core heats up, bursts with the planet, and only its light stays among the pieces.
      core.scale.setScalar(Math.max(0.001, isHero ? (1 + state.charge * 0.12) * (isSweeping ? smoothstep(warp.flow.curl, 0.8, 1) : Math.max(0, 1 - loose * 6)) - state.burst * 1.2 : 1 - gone * 1.7));
      wall.visible = !isSweeping || warp.flow.curl > 0.004; // until then the page covers it
      const swirling = isSwirling ? state.vortex : 0;
      wall.position.z = lerp(WALL, -3.4, swirling); // the page stands farther back, so the shadows on it grow softer
      look.setHaze(swirling, gate.gone);
      wall.material.opacity = 0.42 * state.shade * Math.max(0, 1 - gone * 1.8);
      look.setHeat(state.charge * (1 - 0.8 * smoothstep(state.burst, 0.1, 0.6)), (lerp(2.6, isHero ? 0.7 : 2, shattered) + state.charge * 40 + state.ember * 9) * Math.max(0, 1 - gone * 1.2));
      camera.position.set(lean.x * state.calm * 1.3, -lean.y * state.calm * 0.9, CAMERA * state.dolly);
      camera.lookAt(0, 0, 0);
      ball.updateWorldMatrix(true, false);
      toBall.copy(ball.matrixWorld).invert();
      const cursor = gone < 0.1 && !isSweeping && !isSwirling ? findCursor(isHero) : null;
      moved = 0;
      moveShards(cursor, gone, isHero, seconds);
      moved /= shards.length;
      window.siteSound?.hover(cursor);
      window.siteSound?.move(moved);
      window.siteSound?.gather(isHero ? 1 : gone, moved);
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      look.update(camera, ball);
      if (isSweeping) warp.update(viewNow());

      rays.visible = state.charge > 0.004 || !clock; // drawn once up front, so they never stutter in
      if (rays.visible) {
        const { from, wide, reach, amount, shine } = shafts.material.uniforms;
        spot.copy(place.position).project(camera);
        from.value.set(spot.x / 2 + 0.5, spot.y / 2 + 0.5);
        wide.value = canvasShape.wide;
        reach.value = place.scale.x / canvasShape.high;
        amount.value = state.charge;
        shine.value = 2.2 - 1.2 * smoothstep(state.burst, 0.06, 0.3); // strongest while it has to squeeze through the cracks
        drawRays();
      }
      renderer.render(scene, camera);
    };
    /* What js/warp.js needs to know to lay the page over this view. */
    const view = { camera, edge, middle: place.position, distance: CAMERA, turn: new THREE.Quaternion() };
    const viewNow = () => Object.assign(view, {
      width: renderer.domElement.clientWidth, height: renderer.domElement.clientHeight,
      above: canvasShape.high - edge.y * 2, radius: place.scale.x, shade: wall.material.opacity, turn: ball.getWorldQuaternion(view.turn),
      depths: shards.map(({ spread }) => spread.depth),
    });
    warp.warmUp(true);
    // The graphics card gets all materials ready side by side, and the page answers clicks meanwhile.
    await Promise.race([renderer.compileAsync(scene, camera).catch(() => {}), new Promise((resolve) => { setTimeout(resolve, 4000); })]);
    frame(0, 0);
    warp.warmUp(false);
    root.classList.add("has-3d");
    gsap.ticker.add(frame);
    if (isWhole) gsap.from(renderer.domElement, { opacity: 0, duration: 0.6, ease: "sine.out", clearProps: "opacity" });

    /* Back to the still picture. */
    const retire = () => {
      opening?.kill();
      sweep?.kill();
      endSweep();
      endSwirl();
      gate.swirl = null;
      gsap.ticker.remove(frame);
      backButton.removeEventListener("click", backToStart);
      watcher.disconnect();
      renderer.domElement.remove();
      root.classList.remove("has-3d");
      document.getElementById("motion-toggle").hidden = true;
      holdBack(false);
      reveal();
    };
    renderer.domElement.addEventListener("webglcontextlost", retire);

    const toggle = document.getElementById("motion-toggle");
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      isPaused = !isPaused;
      toggle.textContent = isPaused ? "Play motion" : "Pause motion";
    });

    /* Leaving the opening without the burst (a section link): the planet is simply home, shattered. */
    window.addEventListener("intro:reveal", () => { if (!opening) finish(); });
    const finish = () => {
      state.home = 1;
      state.loose = 1;
      ring.visible = false;
    };
    if (isWhole && !isOn()) finish(); // left while the planet was still loading

    /* ---------- The burst: light builds until the cracks give way, the pieces fly out, then
       are drawn into orbit ---------- */
    burst = () => {
      if (opening) return;
      root.classList.add("intro-open");
      window.siteSound?.beam(1.6);
      opening = gsap.timeline()
        .call(() => window.siteSound?.laser(), null, 1.6)
        .to(state, { charge: 1, duration: 1.6, ease: "sine.inOut" }, 0)
        .to(state, { burst: 0.055, squeeze: 0.95, duration: 1.6, ease: "power1.in" }, 0)
        .to(state, { burst: 1, squeeze: 1, duration: 1.5, ease: "expo.out" }, 1.6)
        .to(ring.scale, { x: 5, y: 2.4, z: 5, duration: 1.6, ease: "expo.out" }, 1.6)
        .to(ring.material, { opacity: 0, duration: 0.7 }, 1.65)
        .to(state, { charge: 0, duration: 1.1, ease: "power1.out" }, 1.75)
        .call(reveal, null, 2.4)
        .to(state, { burst: 0, home: 1, loose: 1, duration: 2.4, ease: "power2.inOut" }, 2.5)
        .call(finish);
    };

    /* ---------- Back to start: the page breaks into dots and curls into the planet, the rocks fall
       into place around it, and the opening waits again ---------- */
    const backButton = document.getElementById("back-to-start");
    const cover = document.getElementById("sweep");
    const enterButton = intro.querySelector("button");
    const header = document.querySelector(".site-header");
    ["wheel", "touchmove"].forEach((type) => cover.addEventListener(type, (event) => event.preventDefault(), { passive: false }));

    /* The sheet hides the page: put the opening in place underneath. */
    const setOpening = () => {
      root.classList.remove("intro-open");
      root.classList.add("intro-on", "hero-wait");
      opening = null;
      history.replaceState(null, "", location.pathname + location.search);
      gate.reset();
    };

    /* On the name page, Kim, the text and the button stand in front of the rocks. A copy of them stays there while the
       rocks come forward, and fades, so nothing jumps. */
    const keepFront = () => {
      const { section } = stages.hero;
      const front = section.cloneNode(false);
      front.removeAttribute("id");
      front.classList.add("sweep-front");
      front.inert = true;
      front.append(...[...section.querySelectorAll(".hero-grid, .hero-next")].map((part) => part.cloneNode(true)));
      cover.append(front);
      return front;
    };

    /* ---------- Between the hero and the page: the rocks come forward over everything, swirl around the whole
       screen while the page changes behind them, and unravel strip by strip. Coming back is the same the other way
       around. js/gate.js plays this together with its slide, which starts at the label ---------- */
    const endSwirl = () => {
      isSwirling = false;
      cover.hidden = true;
      cover.querySelector(".sweep-front")?.remove();
      Object.assign(state, { pull: 0, dolly: 1 });
      moveTo("hero");
    };
    gate.swirl = (toHero) => {
      isReturning = toHero;
      cover.hidden = false; // catches clicks and scrolling
      cover.querySelector(".sweep-front")?.remove(); // turned around halfway
      const swirl = gsap.timeline({ onComplete: endSwirl }).addLabel("slide", 0.5);
      if (toHero) {
        if (!isSwirling) state.open = 1;
        swirl.to(state, { aside: 0, duration: 2.5, ease: "none" }, 0)
          .to(state, { pull: 1, duration: 0.5, ease: "sine.inOut" }, 0)
          .to(state, { open: 0, duration: 1.6, ease: "sine.inOut" }, 2.2)
          .to(state, { vortex: 0, duration: 1.45, ease: "power2.inOut" }, 2.35)
          .to(state, { pull: 0, duration: 1.2, ease: "sine.inOut" }, 2.6)
          // The words that stand in front of the rocks come back over them.
          .call(() => gsap.from(keepFront(), { opacity: 0, duration: 0.4 }), null, 3.3);
      } else {
        const front = keepFront();
        if (!isSwirling) state.open = 0;
        swirl.to(front, { opacity: 0, duration: 0.35, onComplete: () => front.remove() }, 0)
          .to(state, { pull: 1, duration: 0.7, ease: "sine.inOut" }, 0)
          .to(state, { vortex: 1, duration: 1.3, ease: "power2.inOut" }, 0)
          .to(state, { open: 1, duration: 1.6, ease: "sine.inOut" }, 0)
          .to(state, { aside: 1, duration: 2.8, ease: "none" }, 1.1);
      }
      swirl.to(state, { dolly: 0.95, duration: 1.4, ease: "sine.inOut" }, 0)
        .to(state, { dolly: 1, duration: 2.4, ease: "sine.inOut" }, 1.4);
      isSwirling = true;
      return swirl;
    };

    let sweepCount = 0; // tells a sweep that it was cut short
    const endSweep = (isShort = true) => {
      sweepCount += 1;
      sweep?.kill();
      sweep = null;
      isSweeping = false;
      isHoming = false;
      warp.end();
      if (isShort) window.siteSound?.hush();
      cover.hidden = true;
      cover.querySelector(".sweep-front")?.remove();
      header.inert = false;
      root.classList.remove("is-sweeping");
      gsap.set([backButton, ...intro.children], { clearProps: "opacity,visibility" });
      leanX(0, 0);
      leanY(0, 0);
      Object.assign(state, { swept: 0, whirl: 0, fall: 0, shade: 1, dolly: 1, calm: 1, shine: 0, ember: 0, squeeze: 1 });
    };
    /* The opening waits: the planet is whole, with the name around it. */
    const showOpening = (isShort = true) => {
      endSweep(isShort);
      Object.assign(state, { loose: 0, home: 0 });
      ring.visible = true;
      ring.scale.setScalar(1);
      ring.material.opacity = 1;
    };
    stopSweep = () => {
      if (!root.classList.contains("is-sweeping")) return;
      if (isOn()) return showOpening(); // if the address leads to a section, reveal comes next
      endSweep();
      holdBack(false);
      finish();
    };
    const nextFrame = () => new Promise((resolve) => { requestAnimationFrame(() => resolve()); });
    const within = (promise, ms) => Promise.race([promise, new Promise((resolve) => { setTimeout(resolve, ms, null); })]);

    const playSweep = async () => {
      const count = sweepCount;
      const isCut = () => count !== sweepCount;
      // Pieces in Get in touch fly off while the page is photographed.
      const away = isAtContact && gate.gone === 1
        ? new Promise((resolve) => { gsap.to(state, { apart: 1, duration: 0.5, ease: "power2.in", onComplete: resolve }); })
        : null;
      const button = backButton.getBoundingClientRect();
      gsap.to(backButton, { autoAlpha: 0, duration: 0.3 });
      const [picture] = await Promise.all([within(warp.capture(), 600), away]);
      if (isCut()) return;

      // The sheet takes the page's place, looking exactly like it. Only then does the page change underneath.
      const isAtHero = gate.gone < 1;
      const front = isAtHero ? keepFront() : null;
      Object.assign(state, { charge: 0, burst: 0, squeeze: 1, swept: gate.gone, whirl: isAtHero ? 0 : 1, fall: 0 });
      isSweeping = true;
      moveTo("sweep");
      warp.begin(picture, viewNow(), { x: button.left + button.width / 2, y: button.top + button.height / 2 });
      gsap.set(intro.children, { autoAlpha: 0 });
      await nextFrame();
      await nextFrame();
      if (isCut()) return;
      setOpening();
      await nextFrame();
      await nextFrame(); // changing the page takes a long frame, so it passes while nothing moves
      if (isCut()) return;

      const { flow, isCore } = warp;
      const later = isCore ? 0.5 : 0; // the rocks wait for the ball to shrink
      window.siteSound?.warp();
      sweep = gsap.timeline({ onComplete: () => {
        showOpening(false);
        enterButton.focus({ preventScroll: true });
      } })
        .to(state, { swept: 0, whirl: 1, duration: 1.3, ease: "sine.inOut" }, 0)
        .to(state, { shade: 0.6, duration: 0.5 }, 0) // light shadows on the page
        // The page
        .to(flow, { spread: 1, duration: 1.3, ease: "sine.inOut" }, 0)
        .to(flow, { curl: 1, duration: isCore ? 1.7 : 1.9, ease: "power2.inOut" }, 0.6)
        .to(flow, { lit: 1, duration: 0.75, ease: "sine.inOut" }, 0.85)
        .to(flow, { tint: 1, duration: isCore ? 1.1 : 1.2, ease: "sine.inOut" }, isCore ? 1.1 : 1.4)
        .to(flow, { merge: 1, duration: isCore ? 0.8 : 0.9, ease: "sine.inOut" }, isCore ? 1.5 : 2)
        .to(flow, { skin: 0, duration: isCore ? 0.3 : 0.8, ease: "sine.inOut" }, isCore ? 3.05 : 2.7)
        .to(flow, { blur: 0, duration: 0.7, ease: "sine.inOut" }, 1.8) // the far rocks come into focus as they fall
        // The camera leans in, then draws back to where the opening has it
        .to(state, { dolly: 0.92, duration: 0.7, ease: "sine.inOut" }, 0.15)
        .to(state, { dolly: 1, duration: 1.95, ease: "sine.inOut" }, 0.85)
        .to(state, { calm: 0, duration: 1.4, ease: "sine.inOut" }, 0.9)
        .to(state, { home: 0, duration: 1.5, ease: "sine.inOut" }, 0.5)
        // The rocks
        .to(state, { fall: FALL + WAIT + 0.7, duration: FALL + WAIT + 0.7, ease: "none" }, isCore ? 1.9 : 1.8)
        .to(state, { shade: 1, duration: 1 }, 2.4)
        .to(state, { squeeze: 0.989, duration: 0.12, ease: "power2.out" }, 3.72 + later)
        .to(state, { squeeze: 1, duration: 0.7, ease: "elastic.out(1, 0.5)" }, 3.84 + later)
        .to(state, { shine: 1, duration: 0.55, ease: "sine.out" }, 3.45 + later)
        .to(state, { shine: 0, duration: 0.8, ease: "sine.inOut" }, 4 + later)
        // The name, and at last the way in
        .call(() => window.siteSound?.formed(), null, 3.5 + later) // the ding comes as the planet settles
        .set(ring, { visible: true }, 3.5 + later)
        .fromTo(ring.scale, { x: 3, y: 1.6, z: 3 }, { x: 1, y: 1, z: 1, duration: 1.3, ease: "expo.out" }, 3.5 + later)
        .fromTo(ring.material, { opacity: 0 }, { opacity: 1, duration: 0.6 }, 3.5 + later)
        .to(intro.children, { autoAlpha: 1, duration: 0.4 }, 4.3 + later);
      if (isCore) {
        // The ball shrinks into the planet's glowing core, which cools once the rocks cover it.
        sweep.to(flow, { shrink: 1, duration: 1.15, ease: "power2.inOut" }, 1.75)
          .to(flow, { glow: 1, duration: 1.05, ease: "sine.inOut" }, 1.9)
          .to(state, { ember: 1, duration: 0.8, ease: "sine.inOut" }, 2.1)
          .to(state, { ember: 0, duration: 1.2, ease: "sine.inOut" }, 3.5);
      }
      if (front) sweep.to(front, { opacity: 0, duration: 0.22, onComplete: () => front.remove() }, 0);
    };
    const backToStart = (event) => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      event.stopPropagation(); // or Lenis would scroll up as well
      // One animation at a time: until this one, the burst or the slide is over, further clicks do nothing.
      if (isOn() || root.matches(".is-sweeping, .gate-moving") || opening?.isActive()) return;
      root.classList.add("is-sweeping");
      cover.hidden = false; // catches clicks and scrolling from now on
      isHoming = true;
      finish();
      holdBack(true);
      header.inert = true;
      playSweep().catch(() => {
        // Whatever went wrong, the opening still comes back.
        setOpening();
        showOpening();
      });
    };
    backButton.addEventListener("click", backToStart);
    // Photograph the page as the button is about to be pressed, so the click feels instant.
    ["pointerenter", "focus", "pointerdown"].forEach((type) => backButton.addEventListener(type, () => {
      if (!root.matches(".is-sweeping, .gate-moving, .intro-on")) warp.capture(type !== "pointerdown");
    }));
    // The rest of the warp loads once the opening is over and the page is idle.
    const loadWarp = () => (window.requestIdleCallback || setTimeout)(() => warp.load());
    if (isOn()) window.addEventListener("intro:reveal", () => setTimeout(loadWarp, 3500), { once: true });
    else loadWarp();
  };

  /* ---------- Start ---------- */
  if (!gsap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return reveal();
  const start = () => Promise.all([
    import(`${THREE_BASE}/build/three.module.min.js`),
    // Without the HDRI the ball still works, with plainer light.
    Promise.all([import(`${THREE_BASE}/examples/jsm/loaders/EXRLoader.js`), import(HDRI_URL)])
      .then(([{ EXRLoader }, { default: url }]) => new EXRLoader().loadAsync(url))
      .catch(() => null),
    Promise.all([loadScript("assets/models/shards.js"), loadScript("js/look.js"), loadScript("js/warp.js")]),
    // Nor does it need the Mars maps.
    import(`${THREE_BASE}/build/three.module.min.js`)
      .then(({ TextureLoader }) => Promise.all(["marsmap1k.jpg", "marsbump1k.jpg"].map((file) => new TextureLoader().loadAsync(SKIN + file))))
      .catch(() => null),
    document.fonts.load("800 expanded 64px Archivo").catch(() => {}),
  ]).then(async ([THREE, hdri, , skin]) => {
    await build(THREE, hdri, skin);
    root.classList.add("intro-ready"); // also for visitors who arrived at a section: Back to start leads here
    if (isOn()) holdBack(true);
  }).catch(reveal);

  if (isOn() || document.readyState === "complete") start();
  else window.addEventListener("load", start);
})();
