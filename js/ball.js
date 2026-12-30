/* The 3D planet: it waits whole in the opening, fills with light, bursts, and stays shattered
   in the hero, its pieces circling slowly across the whole screen. Scrolling away sweeps them
   around it until they are gone. In Get in touch they gather into the ringed planet. Back to start covers the
   page with strips and rocks, and the rocks form the planet again. One scene does all of it.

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
  const behind = [document.querySelector("main"), document.querySelector(".site-footer")]; // held back while the opening covers them
  const holdBack = (isHeld) => behind.forEach((part) => { part.inert = isHeld; });
  const { gsap, ScrollTrigger } = window;
  const isOn = () => root.classList.contains("intro-on");

  let burst = null; // set once the scene is ready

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

  /* ---------- Ways in ---------- */
  {
    document.addEventListener("click", (event) => {
      if (!isOn() || root.classList.contains("is-sweeping")) return;
      const control = event.target.closest(".site-header a, .site-header button, .skip-link");
      if (!control) enter();
      // Section links go straight there. Email and the menu work without leaving the opening.
      else if (control.hash) reveal();
    }, true);
    document.addEventListener("keydown", (event) => {
      const isModified = event.ctrlKey || event.metaKey || event.altKey;
      const isPassive = ["Tab", "Shift", "Control", "Alt", "Meta", "CapsLock"].includes(event.key);
      if (!isOn() || isModified || isPassive || event.target.closest("a, button:not(.intro-enter)")) return;
      event.preventDefault();
      enter();
    });
    // The browser's Back button, after Back to start, leads to a section again.
    window.addEventListener("popstate", () => { if (location.hash) reveal(); });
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
  const build = (THREE, hdri, skin) => {
    const { Vector3, Color } = THREE;
    const CAMERA = 10;
    const renderer = new THREE.WebGLRenderer({
      antialias: true, alpha: true, powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: true, // no graphics card: the still picture is smoother
    });
    let sharpness = Math.min(window.devicePixelRatio, 1.75);
    renderer.setPixelRatio(sharpness);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap; // soft without grain

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
    const pixelsHigh = 2 * CAMERA * Math.tan(THREE.MathUtils.degToRad(13)); // scene units from top to bottom

    /* Studio: the HDRI gives reflections and fill, one key light gives the shadow. */
    if (hdri) {
      hdri.mapping = THREE.EquirectangularReflectionMapping;
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromEquirectangular(hdri).texture;
      scene.environmentIntensity = 0.85;
      pmrem.dispose();
      hdri.dispose();
    } else {
      scene.add(new THREE.HemisphereLight("#ffffff", "#9dbcff", 2.2));
    }

    const place = new THREE.Group(); // where the ball is and how big
    const world = new THREE.Group(); // how it is turned
    const ball = new THREE.Group();
    world.add(ball);
    place.add(world);
    scene.add(place);

    const key = new THREE.DirectionalLight("#ffffff", 2.6);
    key.position.set(-3.2, 4.4, 5.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 7;
    key.shadow.blurSamples = 16;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.03;
    place.add(key, key.target);

    /* The studio wall: only the shadow on it is drawn, over the page's own blue. */
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: token("shadow"), opacity: 0.42 }));
    wall.position.z = -1.5;
    wall.receiveShadow = true;
    place.add(wall);

    /* Glowing core, seen through the cracks and the broken side. */
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.66, 64, 48),
      new THREE.MeshBasicMaterial({ color: new Color(token("core")).multiplyScalar(1.3), toneMapped: false })
    );
    ball.add(core);
    const glow = new THREE.PointLight(token("core"), 5, 0, 1.6);
    ball.add(glow);
    const cool = core.material.color.clone();
    const warm = glow.color.clone();
    const hot = new Color(token("ray"));

    /* The planet, painted per pixel from where each point sat before it cracked (home).
       Outside: a skin of real Mars terrain, graded to the site's orange, with ridges raised
       from its elevation map and hollows shaded. Inside: crust, mantle and hot rock.
       Without the maps, noise stands in for the terrain. */
    const NOISE = `
      float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
          f.z);
      }
      float cloudy(vec3 p) { return noise(p) * 0.5 + noise(p * 2.1) * 0.27 + noise(p * 4.3) * 0.15 + noise(p * 8.7) * 0.08; }
      /* Dust in the air: long wisps, open above the cracked side. */
      uniform float drift;
      float dustAt(vec3 at) {
        float c = cos(drift), s = sin(drift);
        vec3 p = vec3(at.x * c - at.z * s, at.y, at.x * s + at.z * c);
        float wisps = cloudy(p * vec3(2.4, 6.5, 2.4) + cloudy(p * 3.0) * 1.6);
        return smoothstep(0.5, 0.74, wisps) * smoothstep(0.35, 0.75, distance(at, vec3(BROKEN)));
      }`;
    const broken = new Vector3(-0.6, -0.42, 0.68).normalize(); // the side that is cracked open
    const defines = { BROKEN: broken.toArray().map((n) => n.toFixed(4)).join(", ") };
    const drift = { value: 0 };
    const ridge = { value: 0 };
    const heat = { value: 0 }; // light inside, shining through the cracks
    const colors = Object.fromEntries(["shell", "light", "dark", "mantle", "inside", "scatter", "ray"]
      .map((name) => [name, { value: new Color(token(name)) }]));

    if (skin) {
      skin.forEach((map) => {
        map.wrapS = THREE.RepeatWrapping;
        map.anisotropy = 4;
      });
      defines.HAS_SKIN = "";
    }
    const planet = new THREE.MeshPhysicalMaterial({
      roughness: 0.85, metalness: 0, specularIntensity: 0.15, clearcoat: 0.08, clearcoatRoughness: 0.4, defines,
    });
    planet.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, colors, { drift, ridge, heat });
      if (skin) Object.assign(shader.uniforms, { surfaceMap: { value: skin[0] }, heightMap: { value: skin[1] } });
      shader.vertexShader = `attribute vec4 home;\nvarying vec4 vHome;\n${shader.vertexShader}`
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvHome = home;");
      shader.fragmentShader = `
        uniform vec3 shell, light, dark, mantle, inside, scatter, ray;
        uniform float ridge, heat;
        varying vec4 vHome;
        ${NOISE}
        #ifdef HAS_SKIN
          uniform sampler2D surfaceMap, heightMap;
          vec2 mapAt(vec3 at) { return vec2(atan(at.z, -at.x) / 6.28319 + 0.5, asin(clamp(at.y, -1.0, 1.0)) / 3.14159 + 0.5); }
          float heightAt(vec3 at, float blur) { return textureLod(heightMap, mapAt(at), blur).r; }
          float surfaceAt(vec3 at, float blur) { return dot(textureLod(surfaceMap, mapAt(at), blur).rgb, vec3(0.45, 0.4, 0.15)); }
        #else
          float heightAt(vec3 at, float blur) { return 1.0 - abs(cloudy(at * 4.0) * 2.0 - 1.0) * (1.0 - blur * 0.1); }
          float surfaceAt(vec3 at, float blur) { return cloudy(at * 2.6 + 4.0) * 0.55; }
        #endif
        vec3 tilt(vec3 position, vec3 normal, float dx, float dy) {
          vec3 sx = dFdx(position), sy = dFdy(position);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          return normalize(abs(det) * normal - sign(det) * (dx * r1 + dy * r2));
        }
        ${shader.fragmentShader}`
        .replace("#include <color_fragment>", `
        vec3 at = normalize(vHome.xyz);
        vec3 atX = dFdx(at), atY = dFdy(at);
        float blur = max(0.0, log2(max(length(atX), length(atY)) * 163.0));
        float ground = heightAt(at, blur);
        {
          float depth = length(vHome.xyz) + (cloudy(vHome.xyz * 7.0) - 0.5) * 0.05;
          vec3 rock = mix(inside, mantle, smoothstep(0.7, 0.76, depth));
          rock = mix(rock, dark, smoothstep(0.9, 0.93, depth));

          float tone = surfaceAt(at, blur);
          vec3 land = mix(dark * 0.55, dark, smoothstep(0.14, 0.34, tone));
          land = mix(land, shell, smoothstep(0.3, 0.52, tone));
          land = mix(land, light, smoothstep(0.56, 0.92, tone));
          float hollow = ground - heightAt(at, blur + 4.5); // lower than its surroundings
          land *= clamp(1.0 + hollow * 3.6, 0.35, 1.25);
          land *= 1.0 - 0.45 * dustAt(normalize(at + vec3(-0.03, 0.045, 0.0))); // shadow of the dust above
          diffuseColor.rgb = mix(rock, land, step(0.5, vHome.w));
        }`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        if (vHome.w > 0.5) {
          normal = tilt(-vViewPosition, normal,
            (heightAt(normalize(at + atX), blur) - ground) * ridge,
            (heightAt(normalize(at + atY), blur) - ground) * ridge);
        }`)
        /* Light from behind passes through thin edges: subsurface scattering, approximated as in
           Barré-Brisebois and Bouchard, "Approximating Translucency", 2011. */
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        {
          vec3 eye = normalize(vViewPosition);
          vec3 behind = normalize(vec3(0.75, -0.45, -0.7));
          float through = pow(saturate(dot(eye, -normalize(behind + normal * 0.55))), 3.0);
          float thin = pow(1.0 - saturate(dot(normal, eye)), 2.2);
          totalEmissiveRadiance += scatter * diffuseColor.rgb * (through * 0.3 + thin * 0.4);
          float deep = 1.0 - smoothstep(0.62, 1.02, length(vHome.xyz));
          totalEmissiveRadiance += ray * heat * mix(0.25 + deep * 2.2, 0.12 + thin * 0.5, step(0.5, vHome.w));
        }`);
    };

    /* A separate layer of air above the ground: drifting dust and a bright edge. */
    const air = new THREE.Mesh(
      new THREE.SphereGeometry(1.03, 96, 64),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        defines,
        uniforms: { drift, light: colors.light, amount: { value: 1 } },
        vertexShader: `
          varying vec3 vAt, vNormalSeen, vEye;
          void main() {
            vAt = normalize(position);
            vec4 seen = modelViewMatrix * vec4(position, 1.0);
            vNormalSeen = normalize(normalMatrix * normal);
            vEye = normalize(-seen.xyz);
            gl_Position = projectionMatrix * seen;
          }`,
        fragmentShader: `
          uniform vec3 light;
          uniform float amount;
          varying vec3 vAt, vNormalSeen, vEye;
          ${NOISE}
          void main() {
            vec3 at = normalize(vAt);
            vec3 normal = normalize(vNormalSeen);
            float lit = 0.62 + 0.5 * max(0.0, dot(normal, normalize(vec3(-3.2, 4.4, 5.5))));
            float edge = 1.0 - max(0.0, dot(normal, normalize(vEye)));
            float rim = edge * edge * (1.0 - smoothstep(0.68, 0.9, edge)); // gone before the outline
            float dust = dustAt(at) * (1.0 - smoothstep(0.6, 0.88, edge));
            gl_FragColor = vec4(mix(light, vec3(1.0), 0.55) * lit, max(dust * 0.78, rim * 0.5) * amount);
            #include <colorspace_fragment>
          }`,
      })
    );
    ball.add(air);

    const shards = readShards().map(({ positions, indices }) => {
      const point = (i) => new Vector3(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]).divideScalar(32000);
      const center = new Vector3();
      const total = positions.length / 3;
      for (let i = 0; i < total; i += 1) center.addScaledVector(point(i), 1 / total);

      const vertices = [];
      const normals = [];
      const homes = [];
      for (let i = 0; i < indices.length; i += 3) {
        const corners = [point(indices[i]), point(indices[i + 1]), point(indices[i + 2])];
        const isSurface = corners.every((corner) => corner.length() > 0.985);
        const flat = new Vector3().subVectors(corners[1], corners[0])
          .cross(new Vector3().subVectors(corners[2], corners[0])).normalize();
        corners.forEach((corner) => {
          normals.push(...(isSurface ? corner.clone().normalize() : flat).toArray());
          homes.push(...corner.toArray(), isSurface ? 1 : 0);
          vertices.push(...corner.sub(center).toArray());
        });
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
      geometry.setAttribute("home", new THREE.Float32BufferAttribute(homes, 4));

      const way = center.clone().normalize();
      const angle = way.angleTo(broken);
      const near = Math.max(0, 1 - angle / 0.95); // 1 in the middle of the broken side
      return {
        geometry, center, way, near,
        rest: near ? near * (0.1 + random() * 0.8) : 0,
        tilt: near * (random() - 0.5) * 2.4,
        pace: 0.05 + random() * 0.07,
        looseTilt: (random() - 0.5) * 5,
        phase: random() * Math.PI * 2,
        reach: 1.5 + random() * 6,
        // Leaving: when it goes (0 to 0.35), how far around, and the wide orbit it ends on.
        leave: random() * 0.35,
        turns: (0.7 + random() * 0.5) * Math.PI * 2,
        wide: 0.45 + random() * 0.75, // of half the screen
        rise: random() * 1.3 - 0.35,
        spin: (random() - 0.5) * 14,
        axis: new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
        lift: 0,
        spread: { radius: 1, angle: 0, depth: 0 }, // place in the hero, set by spreadOut
      };
    });

    /* Get in touch: where on the screen each piece comes from, and how loosely it sits in the planet:
       further out on the broken side, closer at the top. */
    shards.forEach((shard) => {
      const { way, near } = shard;
      const x = way.x * 0.7 + (random() - 0.5) * 1.6;
      const y = 0.25 + way.y * 0.4 + (random() - 0.5) * 1.5;
      shard.goal = new Vector3(x, y, x < 0 || y < 0 ? -1 - random() * 5 : random() * 4 - 1); // small and far where the text is
      shard.loose = (0.1 + random() * 0.3 + near * random() * 0.9) * (way.y > 0.3 ? 0.6 : 1);
      shard.crooked = (random() - 0.5) * (0.7 + near * 2);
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
      new THREE.MeshStandardMaterial({ map: dustMap, transparent: true, side: THREE.DoubleSide, roughness: 0.8, depthWrite: false })
    );
    rings.customDepthMaterial = new THREE.MeshDepthMaterial({ map: dustMap, alphaTest: 0.3, side: THREE.DoubleSide });
    rings.rotation.x = -Math.PI / 2;
    rings.castShadow = true;
    rings.receiveShadow = true;
    world.add(rings);

    const vertexCount = shards.reduce((sum, shard) => sum + shard.geometry.attributes.position.count, 0);
    const pieces = new THREE.BatchedMesh(shards.length, vertexCount, 0, planet);
    pieces.castShadow = true;
    pieces.receiveShadow = true;
    pieces.frustumCulled = false;
    pieces.perObjectFrustumCulled = false;
    pieces.sortObjects = false;
    shards.forEach((shard) => {
      shard.id = pieces.addInstance(pieces.addGeometry(shard.geometry));
      shard.geometry.dispose();
    });
    ball.add(pieces);

    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const spot = new Vector3();
    const size = new Vector3();
    const circling = new Vector3();
    const toBall = new THREE.Matrix4(); // from the scene into the turning ball
    const { clamp, lerp, smoothstep } = THREE.MathUtils;
    /* Shattered in the hero: each piece stays about where the burst threw it, drawn slightly back
       toward the middle. Radius 1 reaches the edge of the area, whatever its shape. */
    const area = { x: 0, y: 0, wide: 1, high: 1, fit: 1 }; // fit: size of the pieces in it
    const quiet = { x: 0, y: 0, wide: 0, high: 0 }; // the hero text: pieces shrink away behind it
    const thrown = new THREE.Euler(0.3, 1.1, -0.2); // how the planet is turned when it bursts
    const spreadOut = () => shards.forEach(({ center, way, rest, reach, spread }) => {
      spot.copy(center).addScaledVector(way, rest + reach).applyEuler(thrown).multiplyScalar(middle.scale);
      const closer = CAMERA / (CAMERA - Math.min(spot.z, 6));
      const x = (spot.x * closer) / edge.x;
      const y = (spot.y * closer) / edge.y;
      spread.angle = Math.atan2(y, x);
      spread.radius = 0.86 * Math.hypot(x, y);
      spread.depth = clamp(spot.z, -0.9, 2.4);
    });
    /* Sets circling to the piece's place in the hero and returns its size there. */
    const spreadAt = (shard, left, out, cursor) => {
      const { spread } = shard;
      const angle = spread.angle + (clock - shattered) * shard.pace * 0.5 + (left * 0.7 + state.whirl) * shard.turns;
      const radius = lerp(spread.radius, shard.wide, out);
      const x = lerp(area.x, 0, out) + Math.cos(angle) * radius * lerp(area.wide, edge.x, out);
      const y = lerp(area.y, shard.rise * edge.y * 0.4, out) + Math.sin(angle) * radius * lerp(area.high, edge.y, out);
      // Pieces under the cursor rise toward it, then settle back.
      const pull = cursor ? Math.max(0, 1 - Math.hypot(x - cursor.x, y - cursor.y) / 0.8) : 0;
      shard.lift += (pull * pull * 0.34 - shard.lift) * 0.12;
      const depth = spread.depth + shard.lift * 4;
      const away = 1 - depth / CAMERA; // x and y are as seen on screen
      circling.set(x * away, y * away, depth);
      const toText = Math.hypot(Math.max(0, Math.abs(x - quiet.x) - quiet.wide), Math.max(0, Math.abs(y - quiet.y) - quiet.high));
      const sweeping = Math.min(1, state.whirl * 4);
      return lerp(smoothstep(toText, 0.05, 0.65), 1, Math.max(out, sweeping)) * lerp(area.fit, 1.3, sweeping);
    };
    const moveShards = (cursor, gone, isHero) => shards.forEach((shard) => {
      const float = Math.sin(clock * 0.6 + shard.phase) * state.loose;
      let left;
      let tilt;
      let scale;
      if (isHero) {
        spot.copy(shard.center).addScaledVector(shard.way, shard.rest + shard.reach * state.burst);
        // The farther out a piece is, the sooner it goes.
        left = clamp((gone * (1 + 0.45 * smoothstep(shard.spread.radius, 0.45, 1.2)) - shard.leave) / 0.65, 0, 1);
        let fit = 1;
        if (state.loose) {
          fit = spreadAt(shard, left, left * (2 - left), cursor);
          spot.lerp(circling.applyMatrix4(toBall), state.loose);
        }
        tilt = lerp(shard.tilt, shard.looseTilt + clock * shard.pace * 2, state.loose) + shard.spin * state.burst;
        scale = lerp(0.985, 0.92 * fit, state.loose) * (1 - smoothstep(left, 0.1, 1));
      } else {
        // Pieces under the cursor rise toward it, then settle back.
        const pull = cursor ? Math.max(0, 1 - shard.way.angleTo(cursor) / 0.6) : 0;
        shard.lift += (pull * pull * 0.34 - shard.lift) * 0.12;
        spot.copy(shard.center).addScaledVector(shard.way, shard.loose + float * 0.05 + shard.lift);
        left = clamp((gone - shard.leave) / 0.65, 0, 1);
        circling.set(shard.goal.x * edge.x, shard.goal.y * edge.y, shard.goal.z).applyMatrix4(toBall);
        spot.lerp(circling, left * (2 - left));
        tilt = shard.crooked;
        scale = 0.985 * (1 - smoothstep(left, 0.05, 0.95));
      }
      turn.setFromAxisAngle(shard.axis, tilt + float * 0.12 + shard.lift * 0.8 + shard.spin * left * 0.35);
      pieces.setMatrixAt(shard.id, matrix.compose(spot, turn, size.setScalar(Math.max(0.0001, scale))));
    });

    /* Light rays from inside, while the planet charges up and bursts. The pieces are drawn black
       in front of the bright core, then that picture is smeared away from the core: volumetric
       light scattering, as in GPU Gems 3, chapter 13, by Kenny Mitchell. */
    const mask = new THREE.WebGLRenderTarget(1, 1);
    const black = new THREE.MeshBasicMaterial({ color: "#000000" });
    const rays = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true,
        uniforms: {
          mask: { value: mask.texture }, from: { value: new THREE.Vector2() }, wide: { value: 1 },
          reach: { value: 1 }, amount: { value: 0 }, shine: { value: 1 },
          ...Object.fromEntries(["ray-deep", "ray", "ray-hot"].map((name) => [name.replace("-", ""), { value: new Color().setStyle(token(name), THREE.LinearSRGBColorSpace) }])),
        },
        vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: `
          uniform sampler2D mask;
          uniform vec2 from;
          uniform float wide, reach, amount, shine;
          uniform vec3 raydeep, ray, rayhot;
          varying vec2 at;
          const int STEPS = 40;
          void main() {
            vec2 way = (at - from) / float(STEPS);
            float start = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
            vec2 spot = at - way * start;
            float light = 0.0, fade = 1.0;
            for (int i = 0; i < STEPS; i++) {
              light += texture2D(mask, spot).r * fade;
              fade *= 0.975;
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
    rays.frustumCulled = false;
    rays.renderOrder = 9;
    scene.add(rays);
    const drawMask = () => {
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
      renderer.setRenderTarget(null);
      renderer.setClearColor("#000000", 0);
      renderer.shadowMap.enabled = true;
      core.scale.divideScalar(1.42);
      core.updateMatrixWorld();
      pieces.material = planet;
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
        new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })
      );
      ring.customDepthMaterial = new THREE.MeshDepthMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide });
      ring.castShadow = true;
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
       scrolled and apart run from 0 to 1, all pieces gone: below the hero, and in Get in touch.
       swept does the same during Back to start, and whirl is how far the rocks have circled. */
    const isWhole = isOn();
    const state = { charge: 0, burst: 0, squeeze: 1, home: isWhole ? 0 : 1, loose: isWhole ? 0 : 1, scrolled: 0, apart: 1, arriving: 1, swept: 0, whirl: 0, shade: 1 };
    let current = stages.hero;
    const home = { x: 0, y: 0, scale: 1 };
    const middle = { x: 0, y: 0, scale: 1 };
    const heroText = stages.hero.section.querySelector(".hero-main");
    let shattered = 0; // when the planet broke
    const edge = { x: 1, y: 1 }; // the screen's right and top edge, in scene units

    const layout = () => {
      // Back to start draws the hero's own view, extended up behind the navbar.
      const isHero = current !== stages.contact;
      const { stage, box } = isHero ? stages.hero : current;
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      if (!width || !height) return;
      const frame = stage.getBoundingClientRect();
      const above = current === stages.sweep ? frame.top : 0;
      const old = renderer.getSize(new THREE.Vector2());
      if (old.x !== width || old.y !== height + above) renderer.setSize(width, height + above, false); // setting it blanks the canvas
      camera.aspect = width / height;
      if (above) camera.setViewOffset(width, height, 0, -above, width, height + above);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      const unit = pixelsHigh / height;
      edge.x = (width / 2) * unit;
      edge.y = (height / 2) * unit;
      mask.setSize(Math.ceil(width / 3), Math.ceil(height / 3));
      const to = (target, x, y, radius) => {
        target.x = (x - width / 2) * unit;
        target.y = (height / 2 - y) * unit;
        target.scale = radius * unit;
      };
      const rest = box.getBoundingClientRect();
      // The picture leaves room around the ball for loose pieces: its radius is 26.5% of the box.
      to(home, rest.left - frame.left + rest.width / 2, rest.top - frame.top + rest.height / 2, rest.width * 0.265);
      const screen = Math.min(height, window.innerHeight - frame.top);
      to(middle, width / 2, screen * 0.45, Math.min(width * 0.29, screen * 0.27));
      if (isHero) {
        Object.assign(home, middle);
        const { offsetLeft: left, offsetTop: top, offsetWidth: wide, offsetHeight: high } = heroText;
        quiet.x = (left + wide / 2 - width / 2) * unit;
        quiet.y = (height / 2 - top - high / 2) * unit;
        quiet.wide = (wide / 2) * unit;
        quiet.high = (high / 2) * unit;
        // Where the text takes the full width, the pieces fill the space above it.
        const isStacked = wide > width * 0.6;
        const free = isStacked ? top : screen;
        Object.assign(area, { x: 0, y: (height / 2 - free / 2) * unit, wide: edge.x, high: (free / 2) * unit, fit: isStacked ? 0.72 : 1 });
        spreadOut();
      }
      const reach = Math.max(3.4 * home.scale, 3.4 * middle.scale, edge.x * 1.2 + 0.8);
      Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.1, far: 30 });
      key.shadow.camera.updateProjectionMatrix();
    };
    const moveTo = (name) => {
      if (current === stages[name] && renderer.domElement.isConnected) return;
      current = stages[name];
      current.stage.append(renderer.domElement);
      layout();
      if (name === "contact") gsap.fromTo(state, { arriving: 1 }, { arriving: 0, duration: 1.4, ease: "power2.out" });
    };
    moveTo("hero");
    new ResizeObserver(layout).observe(document.body);

    let isAtContact = false;
    let opening = null; // the burst, while it plays
    let sweep = null; // Back to start
    let isSweeping = false; // the rocks are over the page
    const watcher = new IntersectionObserver(([entry]) => { isAtContact = entry.isIntersecting; });
    watcher.observe(stages.contact.section);

    /* ---------- Cursor: moves the camera, so near and far shift by different amounts ---------- */
    const lean = { x: 0, y: 0 };
    const leanX = gsap.quickTo(lean, "x", { duration: 0.9, ease: "power3.out" });
    const leanY = gsap.quickTo(lean, "y", { duration: 0.9, ease: "power3.out" });
    const pointer = new THREE.Vector2(9, 9);
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      window.addEventListener("pointermove", (event) => {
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
      if (isHero && state.loose) return touch.set(pointer.x * edge.x, pointer.y * edge.y, 0);
      ray.setFromCamera(pointer, camera);
      sphere.center.copy(place.position);
      sphere.radius = place.scale.x * 1.05;
      return ray.ray.intersectSphere(sphere, touch) ? ball.worldToLocal(touch).normalize() : null;
    };

    /* ---------- Scrolling: the pieces go with the hero, and gather again at the end ---------- */
    if (ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      gsap.to(state, { scrolled: 1, ease: "none", scrollTrigger: { start: 0, end: () => window.innerHeight * 1.95, scrub: 0.5 } });
      gsap.to(state, { apart: 0, ease: "none", scrollTrigger: { trigger: ".contact", start: "top bottom", end: "top 35%", scrub: 0.4 } });
    } else {
      state.scrolled = 1;
      state.apart = 0;
    }

    /* ---------- Frame loop, on GSAP's ticker ---------- */
    let isPaused = false;
    let clock = 0;
    /* Aims well above 30 frames a second. When frames run slow, a weaker graphics card gets
       fewer pixels, then no shadows, and at last the still picture, rather than fewer frames. */
    let slowFrames = 0;
    const keepSmooth = (delta) => {
      slowFrames = Math.max(0, slowFrames + (delta > 60 ? 3 : delta > 24 ? 1 : -1));
      if (slowFrames < 10) return;
      slowFrames = 0;
      if (sharpness > 0.5) {
        sharpness = Math.max(0.5, sharpness * 0.7);
        renderer.setPixelRatio(sharpness);
      } else if (key.castShadow) {
        key.castShadow = false;
      } else {
        retire();
      }
    };
    const mix = (from, to) => from + (to - from) * state.home;
    const frame = (time, delta) => {
      const isHero = isSweeping || state.scrolled < 1;
      const isSeen = isHero || isAtContact;
      renderer.domElement.style.visibility = isSeen ? "" : "hidden"; // a jump down the page leaves nothing behind
      if (!isSeen && clock) return;
      moveTo(isSweeping ? "sweep" : isHero ? "hero" : "contact");
      keepSmooth(delta);
      const seconds = Math.min(delta, 100) / 1000;
      if (!isPaused) clock += seconds;
      const gone = isSweeping ? state.swept : isHero ? state.scrolled : Math.max(state.apart, state.arriving);

      // Leaving pieces circle the middle of the screen rather than the planet's own place.
      const near = isHero ? 1 - smoothstep(gone, 0, 0.8) : 1;
      place.position.set(mix(middle.x, home.x) * near, mix(middle.y, home.y) * near, 0);
      place.scale.setScalar(mix(middle.scale, home.scale) * state.squeeze);
      world.rotation.set(0.3 + lean.y * 0.35, lean.x * 0.6 + (isHero ? state.burst * 1.1 : gone * 0.5), -0.2 * near);
      ball.rotation.y = Math.sin(clock * 0.3) * 0.42; // sways, so the broken side stays in view
      ball.rotation.x = Math.sin(clock * 0.23) * 0.1;
      ring.rotation.y -= isPaused ? 0 : 0.32 * seconds;
      // The rings belong to the planet in Get in touch. They arrive last and are the first to go.
      rings.material.opacity = isHero ? 0 : Math.max(0, 1 - gone * 3);
      rings.visible = rings.material.opacity > 0.01 || !clock; // drawn once up front, so they never stutter in
      rings.scale.setScalar(1.06 + gone);
      // Only the whole planet holds its air.
      air.material.uniforms.amount.value = Math.max(0, 1 - Math.max(state.charge, state.burst * 5, state.loose * 5));
      air.visible = air.material.uniforms.amount.value > 0;
      drift.value = clock * 0.035;
      ridge.value = 0.15 * place.scale.x;
      heat.value = state.charge;
      // The core heats up, bursts with the planet, and only its light stays among the pieces.
      core.material.color.copy(cool).lerp(hot, state.charge);
      core.scale.setScalar(Math.max(0.001, isHero ? (1 + state.charge * 0.12) * Math.max(0, 1 - state.loose * 6) - state.burst * 1.2 : 1 - gone * 1.7));
      wall.material.opacity = 0.42 * state.shade * Math.max(0, 1 - gone * 1.8);
      glow.color.copy(warm).lerp(hot, state.charge);
      glow.intensity = (5 + state.charge * 40) * Math.max(0, 1 - gone * 1.2);
      camera.position.set(lean.x * 1.3, -lean.y * 0.9, CAMERA);
      camera.lookAt(0, 0, 0);
      ball.updateWorldMatrix(true, false);
      toBall.copy(ball.matrixWorld).invert();
      moveShards(gone < 0.1 && !isSweeping ? findCursor(isHero) : null, gone, isHero);
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();

      rays.visible = state.charge > 0.004 || !clock; // drawn once up front, so they never stutter in
      if (rays.visible) {
        const { from, wide, reach, amount, shine } = rays.material.uniforms;
        spot.copy(place.position).project(camera);
        from.value.set(spot.x / 2 + 0.5, spot.y / 2 + 0.5);
        wide.value = camera.aspect;
        reach.value = place.scale.x / pixelsHigh;
        amount.value = state.charge;
        shine.value = 2.2 - 1.2 * smoothstep(state.burst, 0.06, 0.3); // strongest while it has to squeeze through the cracks
        drawMask();
      }
      renderer.render(scene, camera);
    };
    frame(0, 0);
    root.classList.add("has-3d");
    gsap.ticker.add(frame);

    /* Back to the still picture. */
    const retire = () => {
      opening?.kill();
      sweep?.kill();
      if (isSweeping || sweep?.isActive()) endSweep();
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

    /* ---------- The burst: light builds until the cracks give way, the pieces fly out, then
       drift slightly back and keep circling ---------- */
    burst = () => {
      if (opening) return;
      root.classList.add("intro-open");
      opening = gsap.timeline()
        .to(state, { charge: 1, duration: 1.6, ease: "sine.inOut" })
        .to(state, { burst: 0.055, squeeze: 0.95, duration: 1.6, ease: "power1.in" }, 0)
        .to(state, { burst: 1, squeeze: 1, duration: 1.5, ease: "expo.out" }, 1.6)
        .to(ring.scale, { x: 5, y: 2.4, z: 5, duration: 1.6, ease: "expo.out" }, 1.6)
        .to(ring.material, { opacity: 0, duration: 0.7 }, 1.65)
        .to(state, { charge: 0, duration: 1.1, ease: "power1.out" }, 1.75)
        .call(() => { shattered = clock; reveal(); }, null, 2.4)
        .to(state, { home: 1, loose: 1, duration: 2.4, ease: "power2.inOut" }, 2.5)
        .call(finish);
    };

    /* ---------- Back to start: strips sweep over the page while the rocks swing around it, then
       the rocks close into the planet and the opening waits again ---------- */
    const backButton = document.getElementById("back-to-start");
    const cover = document.getElementById("sweep");
    const strips = cover.querySelector("svg");
    const colored = strips.querySelectorAll("path:not(.strip-sky)");
    const sky = strips.querySelectorAll(".strip-sky");
    const header = document.querySelector(".site-header");
    cover.addEventListener("wheel", (event) => event.preventDefault(), { passive: false });

    /* The page is fully covered: put the opening in place underneath. */
    const setOpening = () => {
      root.classList.remove("intro-open");
      root.classList.add("intro-on", "hero-wait");
      opening = null;
      history.replaceState(null, "", location.pathname + location.search);
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    const endSweep = () => {
      isSweeping = false;
      root.classList.remove("is-sweeping");
      cover.hidden = true;
      header.inert = false;
      Object.assign(state, { swept: 0, whirl: 0, shade: 1 });
    };
    const backToStart = (event) => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      event.stopPropagation(); // or Lenis would scroll up as well
      if (isOn() || root.classList.contains("is-sweeping")) return;
      opening?.kill();
      finish();
      const isAtHero = state.scrolled < 1;
      const lead = isAtHero || !isAtContact ? 0 : 0.45; // pieces in Get in touch swing out first
      root.classList.add("is-sweeping");
      holdBack(true);
      header.inert = true;
      cover.hidden = false;
      sweep = gsap.timeline()
        .set(strips, { opacity: 1 })
        .set(state, { charge: 0, squeeze: 1, swept: isAtHero ? state.scrolled : 1 })
        .to(state, { arriving: 1, duration: 0.45, ease: "power2.in" }, 0)
        .call(() => { isSweeping = true; }, null, lead || 0.001)
        .fromTo(colored, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.3, ease: "power2.inOut", stagger: 0.16 }, 0)
        .fromTo(sky, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.3, ease: "power2.inOut", stagger: 0.14 }, 0.85)
        .to(state, { swept: 0, duration: 1.7, ease: "power2.out" }, lead)
        .to(state, { whirl: 1, duration: 3.6 - lead, ease: "sine.inOut" }, lead)
        .to(state, { burst: 0, duration: 1.2 }, lead)
        .to(state, { shade: 0.4, duration: 0.4 }, 0) // light shadows on the strips
        .to(state, { shade: 1, duration: 0.6 }, 2)
        .call(setOpening, null, 2.65)
        .to(state, { loose: 0, duration: 1.7, ease: "power3.inOut" }, 2.2)
        .set(ring, { visible: true }, 3)
        .fromTo(ring.scale, { x: 3, y: 1.6, z: 3 }, { x: 1, y: 1, z: 1, duration: 1.3, ease: "expo.out" }, 3)
        .fromTo(ring.material, { opacity: 0 }, { opacity: 1, duration: 0.6 }, 3)
        .to(strips, { opacity: 0, duration: 0.5 }, 3.7)
        .call(() => {
          endSweep();
          intro.querySelector("button").focus({ preventScroll: true });
        }, null, 4.3);
    };
    backButton.addEventListener("click", backToStart);
  };

  /* ---------- Start ---------- */
  if (!gsap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return reveal();
  const start = () => Promise.all([
    import(`${THREE_BASE}/build/three.module.min.js`),
    // Without the HDRI the ball still works, with plainer light.
    Promise.all([import(`${THREE_BASE}/examples/jsm/loaders/EXRLoader.js`), import(HDRI_URL)])
      .then(([{ EXRLoader }, { default: url }]) => new EXRLoader().loadAsync(url))
      .catch(() => null),
    loadScript("assets/models/shards.js"),
    // Nor does it need the Mars maps.
    import(`${THREE_BASE}/build/three.module.min.js`)
      .then(({ TextureLoader }) => Promise.all(["marsmap1k.jpg", "marsbump1k.jpg"].map((file) => new TextureLoader().loadAsync(SKIN + file))))
      .catch(() => null),
    document.fonts.load("800 expanded 64px Archivo").catch(() => {}),
  ]).then(([THREE, hdri, , skin]) => {
    build(THREE, hdri, skin);
    if (!isOn()) return;
    holdBack(true);
    window.scrollTo({ top: 0, behavior: "instant" });
    root.classList.add("intro-ready");
  }).catch(reveal);

  if (isOn() || document.readyState === "complete") start();
  else window.addEventListener("load", start);
})();
