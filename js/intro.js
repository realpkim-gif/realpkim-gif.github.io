/* Opening scene: a 3D ball ringed by the name. A click, tap, scroll or key press
   shatters it and reveals the page.

   Three.js draws it and GSAP times it. The shatter follows "Exploding 3D Objects with
   Three.js" by Yuri Artiukh for Codrops (https://tympanus.net/codrops/?p=39110), whose
   shard model is in assets/models/shards.js.

   The head of index.html decides whether the opening runs (.intro-on). It is skipped for
   reduced motion, links to a section and Back, and drops out if anything fails to load. */
(() => {
  "use strict";

  const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.min.js";
  const NAME = "Patrick Kim";
  const SMALL_BANDS = ["ML Researcher  ·  Student Developer  ·  ", "AskWatt  ·  Radiant  ·  "];

  const root = document.documentElement;
  const intro = document.getElementById("intro");
  const covered = [document.querySelector("main"), document.querySelector(".site-footer")];
  const { gsap } = window;
  const isOn = () => root.classList.contains("intro-on");
  if (!isOn()) return;

  let burst = null; // set once the scene is ready
  let cleanUp = () => {};

  /* Hands the page over: unlocks scrolling and starts the hero entrance. */
  const reveal = () => {
    root.classList.remove("intro-on");
    covered.forEach((element) => { element.inert = false; });
    window.dispatchEvent(new Event("intro:reveal"));
  };
  const skip = () => {
    if (!isOn()) return;
    reveal();
    intro.remove();
    cleanUp();
  };
  const enter = () => {
    if (!isOn()) return;
    if (burst) burst();
    else skip();
  };

  /* ---------- Ways in ---------- */
  document.addEventListener("click", (event) => {
    if (!isOn()) return;
    const control = event.target.closest(".site-header a, .site-header button, .skip-link");
    if (!control) enter();
    // Section links go straight there. Email and the menu work without leaving the opening.
    else if (control.hash) skip();
  }, true);
  document.addEventListener("keydown", (event) => {
    const isModified = event.ctrlKey || event.metaKey || event.altKey;
    const isPassive = ["Tab", "Shift", "Control", "Alt", "Meta", "CapsLock"].includes(event.key);
    if (!isOn() || isModified || isPassive || event.target.closest("a, button")) return;
    event.preventDefault();
    enter();
  });
  // Scrolling counts too, but the page itself holds still until the burst hands over.
  ["wheel", "touchmove"].forEach((type) => window.addEventListener(type, (event) => {
    if (!isOn()) return;
    event.preventDefault();
    enter();
  }, { passive: false }));
  // A reload restores the old scroll position: go straight back to it.
  window.addEventListener("scroll", () => window.scrollY > 0 && skip(), { passive: true });
  if (window.matchMedia("(pointer: coarse)").matches) intro.querySelector("button").textContent = "Tap to enter";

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
    const bytes = Uint8Array.from(atob(window.INTRO_SHARDS), (char) => char.charCodeAt(0)).buffer;
    const count = new Uint16Array(bytes, 0, 1)[0];
    const sizes = new Uint16Array(bytes, 2, count * 2);
    const totals = [0, 0];
    sizes.forEach((size, i) => { totals[i % 2] += size * (i % 2 ? 1 : 3); });
    const start = 2 + count * 4;
    const positions = new Int16Array(bytes, start, totals[0]);
    const indices = new Uint16Array(bytes, start + totals[0] * 2, totals[1]);

    let p = 0;
    let q = 0;
    return Array.from({ length: count }, (_, i) => {
      const shard = {
        positions: positions.subarray(p, p += sizes[i * 2] * 3),
        indices: indices.subarray(q, q += sizes[i * 2 + 1]),
      };
      return shard;
    });
  };

  /* ---------- Scene ---------- */
  const build = (THREE) => {
    const { Vector3, Color } = THREE;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    intro.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new Color("#050509");
    scene.fog = new THREE.Fog("#050509", 7, 15);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

    const draw = (width, height, paint) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      paint(canvas.getContext("2d"), width, height);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      return texture;
    };

    /* Studio panels, only seen as reflections on the glossy ball. */
    const studio = new THREE.Scene();
    const panel = (color, strength, width, height, position) => {
      const material = new THREE.MeshBasicMaterial({ color: new Color(color).multiplyScalar(strength), side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
      mesh.position.set(...position);
      mesh.lookAt(0, 0, 0);
      studio.add(mesh);
    };
    studio.background = new Color("#07040f");
    panel("#ffffff", 9, 3, 2, [-4, 5, 4]);
    panel("#e9d9ff", 5, 1.2, 5, [6, 1, 3]);
    panel("#8a3dff", 9, 6, 3, [-6, -1, -2]);
    panel("#ff4fd8", 6, 4, 2, [4, -4, 2]);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(studio, 0.02).texture;
    scene.environmentIntensity = 0.75;

    /* Colored lights: each one's shadow is filled by the others, so shadows are colored. */
    const spot = (color, strength, position, casts) => {
      const light = new THREE.SpotLight(color, strength, 0, 0.5, 0.7);
      light.position.set(...position);
      if (casts) {
        light.castShadow = true;
        light.shadow.mapSize.set(1024, 1024);
        light.shadow.radius = 5;
        light.shadow.bias = -0.0008;
        light.shadow.normalBias = 0.02;
        light.shadow.camera.near = 2;
        light.shadow.camera.far = 16;
      }
      scene.add(light);
    };
    spot("#8a5bff", 330, [-4, 6.5, 4], true);
    spot("#ff4fc8", 260, [5, 5.5, 2.5], true);
    spot("#4f7dff", 120, [0, 4, -6], false);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(14, 64),
      new THREE.MeshStandardMaterial({ color: "#251d45", roughness: 0.62, metalness: 0.15, envMapIntensity: 0.15 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.7;
    floor.receiveShadow = true;
    scene.add(floor);

    /* Soft glow and light streaks behind the ball. */
    const glowTexture = draw(256, 256, (ctx) => {
      const fill = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      fill.addColorStop(0, "rgb(190 140 255 / 1)");
      fill.addColorStop(0.35, "rgb(120 50 240 / 0.45)");
      fill.addColorStop(1, "rgb(60 10 160 / 0)");
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, 256, 256);
    });
    const glowMesh = (width, height, position, turn, opacity) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({
          map: glowTexture, transparent: true, opacity, fog: false, depthWrite: false,
          blending: THREE.AdditiveBlending, toneMapped: false,
        })
      );
      mesh.position.set(...position);
      mesh.rotation.z = turn;
      scene.add(mesh);
      return mesh;
    };
    glowMesh(11, 8, [0, 0.4, -4], 0, 0.4);
    glowMesh(18, 0.12, [0, 0.35, -2.5], -0.36, 0.9);
    glowMesh(16, 0.5, [1, 1, -3], -0.36, 0.35);
    const flare = glowMesh(1, 1, [0, 0, 1.2], 0, 0);

    /* Ball: black shards with raised violet plates. */
    const ball = new THREE.Group();
    const world = new THREE.Group();
    world.rotation.set(0.22, 0, -0.3);
    world.add(ball);
    scene.add(world);

    const shards = readShards().map(({ positions, indices }) => {
      const point = (i) => new Vector3(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]).divideScalar(32000);
      const center = new Vector3();
      const total = positions.length / 3;
      for (let i = 0; i < total; i += 1) center.addScaledVector(point(i), 1 / total);

      const vertices = [];
      const normals = [];
      for (let i = 0; i < indices.length; i += 3) {
        const corners = [point(indices[i]), point(indices[i + 1]), point(indices[i + 2])];
        const isSurface = corners.every((corner) => corner.length() > 0.985);
        const flat = new Vector3().subVectors(corners[1], corners[0])
          .cross(new Vector3().subVectors(corners[2], corners[0])).normalize();
        corners.forEach((corner) => {
          normals.push(...(isSurface ? corner.clone().normalize() : flat).toArray());
          vertices.push(...corner.sub(center).toArray());
        });
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));

      const way = center.clone().normalize();
      const isPlate = Math.sin(way.x * 3.1 + 0.6) + Math.sin(way.y * 3.7 + way.z * 2.2) + Math.sin(way.z * 4.1 - 1) > 0.75;
      return {
        geometry, center, way, isPlate,
        rest: isPlate ? 0.045 : 0,
        reach: 1.5 + Math.random() * 6,
        spin: (Math.random() - 0.5) * 14,
        axis: new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      };
    });

    const gloss = { roughness: 0.16, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 };
    const batch = (members, material) => {
      const size = members.reduce((sum, shard) => sum + shard.geometry.attributes.position.count, 0);
      const mesh = new THREE.BatchedMesh(members.length, size, 0, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.perObjectFrustumCulled = false;
      mesh.sortObjects = false;
      members.forEach((shard) => {
        shard.mesh = mesh;
        shard.id = mesh.addInstance(mesh.addGeometry(shard.geometry));
        shard.geometry.dispose();
      });
      ball.add(mesh);
    };
    batch(shards.filter((shard) => !shard.isPlate), new THREE.MeshPhysicalMaterial({ ...gloss, color: "#0a0812" }));
    batch(shards.filter((shard) => shard.isPlate), new THREE.MeshPhysicalMaterial({ ...gloss, color: "#7a22e6", emissive: "#2c0670" }));

    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const place = new Vector3();
    const unit = new Vector3(1, 1, 1);
    const moveShards = (amount) => shards.forEach((shard) => {
      place.copy(shard.center).addScaledVector(shard.way, shard.rest + shard.reach * amount);
      turn.setFromAxisAngle(shard.axis, shard.spin * amount);
      shard.mesh.setMatrixAt(shard.id, matrix.compose(place, turn, unit));
    });
    moveShards(0);

    /* Text bands wrapped around the ball. */
    const bands = [];
    const addBand = ({ text, repeat, radius, height, y, size, speed, start = 0 }) => {
      const width = 4096;
      const pixels = width / (2 * Math.PI * radius);
      const texture = draw(width, Math.round(height * pixels), (ctx, w, h) => {
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, w, Math.max(2, h * 0.018));
        ctx.fillRect(0, h - Math.max(2, h * 0.018), w, h);
        ctx.font = `400 ${size * pixels}px Syncopate, Inter, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (let i = 0; i < repeat; i += 1) {
          ctx.fillText(text.toUpperCase(), (w * (i + 0.5)) / repeat, h * 0.53, w / repeat);
        }
      });
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, height, 160, 1, true),
        new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })
      );
      mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ map: texture, alphaTest: 0.4, side: THREE.DoubleSide });
      mesh.castShadow = true;
      mesh.position.y = y;
      mesh.rotation.y = start;
      world.add(mesh);
      bands.push({ mesh, speed });
    };
    addBand({ text: NAME, repeat: 3, radius: 1.42, height: 0.44, y: 0, size: 0.335, speed: -0.32, start: 0.25 - Math.PI / 3 });
    addBand({ text: SMALL_BANDS[0].repeat(2), repeat: 1, radius: 0.86, height: 0.15, y: 0.66, size: 0.082, speed: -0.22 });
    addBand({ text: SMALL_BANDS[1].repeat(5), repeat: 1, radius: 0.86, height: 0.15, y: -0.66, size: 0.082, speed: -0.28 });

    /* Star dust that rushes out with the shards. */
    const dustPositions = [];
    const dustColors = [];
    const palette = ["#f1f0f7", "#a08bff", "#c46bff", "#70a5ff"].map((color) => new Color(color));
    for (let i = 0; i < 1400; i += 1) {
      const way = new Vector3().randomDirection().multiplyScalar(0.15 + Math.random() * 0.8);
      dustPositions.push(...way.toArray());
      dustColors.push(...palette[i % palette.length].toArray());
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute("position", new THREE.Float32BufferAttribute(dustPositions, 3));
    dustGeometry.setAttribute("color", new THREE.Float32BufferAttribute(dustColors, 3));
    const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({
      map: glowTexture, size: 0.09, vertexColors: true, transparent: true, opacity: 0, fog: false,
      depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    scene.add(dust);

    /* ---------- Frame loop, on GSAP's ticker ---------- */
    const state = { burst: 0, squeeze: 1, distance: 8 };
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = intro;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      // Far enough back that the name ring always fits, including on phones.
      state.distance = Math.max(7.4, 6.1 / camera.aspect);
      scene.fog.near = state.distance;
      scene.fog.far = state.distance + 8;
    };
    resize();
    window.addEventListener("resize", resize);

    const lean = { x: 0, y: 0 };
    const leanX = gsap.quickTo(lean, "x", { duration: 0.8, ease: "power2.out" });
    const leanY = gsap.quickTo(lean, "y", { duration: 0.8, ease: "power2.out" });
    const follow = (event) => {
      leanX((event.clientY / window.innerHeight - 0.5) * 0.25);
      leanY((event.clientX / window.innerWidth - 0.5) * 0.4);
    };
    window.addEventListener("pointermove", follow, { passive: true });

    const frame = (time, delta) => {
      const seconds = Math.min(delta, 100) / 1000;
      ball.rotation.y += 0.16 * seconds;
      bands.forEach(({ mesh, speed }) => { mesh.rotation.y += speed * seconds; });
      world.rotation.x = 0.22 + lean.x;
      world.rotation.y = lean.y;
      world.scale.setScalar(state.squeeze);
      camera.position.set(0, 0.75 * (1 - state.burst), state.distance * (1 - 0.35 * state.burst));
      camera.lookAt(0, -0.12 * (1 - state.burst), 0);
      renderer.render(scene, camera);
    };
    frame(0, 0);
    gsap.ticker.add(frame);

    cleanUp = () => {
      gsap.ticker.remove(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", follow);
      renderer.dispose();
      renderer.forceContextLoss();
    };
    renderer.domElement.addEventListener("webglcontextlost", skip);

    /* ---------- The burst ---------- */
    let hasBurst = false;
    burst = () => {
      if (hasBurst) return;
      hasBurst = true;
      intro.classList.add("is-bursting");
      gsap.timeline({ onComplete: () => { intro.remove(); cleanUp(); } })
        .to(state, { squeeze: 0.92, duration: 0.26, ease: "power2.in" })
        .to(state, { squeeze: 1, duration: 0.2 })
        .to(state, { burst: 1, duration: 2, ease: "expo.out", onUpdate: () => moveShards(state.burst) }, 0.26)
        .to(flare.material, { opacity: 0.85, duration: 0.18 }, 0.2)
        .to(flare.scale, { x: 15, y: 15, duration: 1.4, ease: "expo.out" }, 0.22)
        .to(flare.material, { opacity: 0, duration: 1.1 }, 0.42)
        .to(dust.material, { opacity: 1, duration: 0.15 }, 0.26)
        .to(dust.scale, { x: 9, y: 9, z: 9, duration: 2, ease: "expo.out" }, 0.26)
        .to(bands.map(({ mesh }) => mesh.scale), { x: 4.5, y: 2, z: 4.5, duration: 1.5, ease: "expo.out" }, 0.26)
        .to(bands.map(({ mesh }) => mesh.material), { opacity: 0, duration: 0.7 }, 0.3)
        .call(reveal, null, 0.85)
        .to(intro, { opacity: 0, duration: 0.9, ease: "power1.inOut" }, 0.9);
    };
  };

  /* ---------- Start ---------- */
  if (!gsap) return skip();
  Promise.all([
    import(THREE_URL),
    loadScript("assets/models/shards.js"),
    document.fonts.load("400 64px Syncopate").catch(() => {}),
  ]).then(([THREE]) => {
    if (!isOn()) return;
    build(THREE);
    covered.forEach((element) => { element.inert = true; });
    root.classList.add("intro-ready");
  }).catch(skip);
})();
