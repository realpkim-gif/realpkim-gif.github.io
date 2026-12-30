/* Back to start: the page you are looking at breaks into printed dots, and that sheet of dots
   curls up into the planet. js/ball.js plays it together with the rocks, the camera and the ring.

   Three ready-made parts do the work:
   - snapDOM (Zumerlab, MIT) turns the page on screen into a picture.
   - Halftone.glsl (gl-transitions, MIT) draws the dots. It runs unchanged: it only gets a different
     progress for each part of the page, so the dots form in a wave that starts at the button.
   - Globe.glsl (gl-transitions, MIT) gives the curl. Its formula bends a real sheet here,
     so the rocks pass in front of it, behind it and throw their shadows on it.

   To switch the effect, change WARP. WARPS.md describes all three. */
window.ballWarp = (THREE, { renderer, scene, look, token, skin }) => {
  const WARP = "dots"; // "dots": the page breaks into dots, then curls. "wrap": the page itself curls.
  const DOTS = 30; // across the shorter side of the page
  /* How the planet comes out of that ball. "core": it shrinks into the glowing ball inside the planet, and the rocks
     land on top of it. "shell": it is the planet's ground, which breaks open and shows the rocks underneath. */
  const PLANET = "core";

  const BLUR = "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/shaders/";
  const SNAPDOM = "https://cdn.jsdelivr.net/npm/@zumer/snapdom@3.12.0/dist/snapdom.mjs";
  const HALFTONE = "https://cdn.jsdelivr.net/npm/gl-transitions@3.9.0/transitions/Halftone.glsl";
  const HALFTONE_HASH = "sha384-skZ6VmLZE4VQxyxt2TIbCR0OKCKpxzGwhv0UvhyxsypwDn/KG5sSgPkTvhFWB8KW";
  const LEFT_OUT = [".stage", ".ball", ".sweep", ".intro", ".back-button", ".sound-button"]; // the rocks are already real
  const { Vector2, Vector3, Vector4, Quaternion } = THREE;
  const { clamp, smoothstep } = THREE.MathUtils;
  const value = (start) => ({ value: start });
  /* These pictures hold the page's own color values, exactly as the browser shows them. */
  const asShown = (name) => new Vector4(...new THREE.Color().setStyle(name, THREE.LinearSRGBColorSpace).toArray(), 1);
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  /* What the timeline moves. Every part of spread, tint and merge rolls across the page as a wave. */
  const flow = { spread: 0, tint: 0, merge: 0, curl: 0, lit: 0, skin: 1, blur: 0, shrink: 0, glow: 0 };

  /* ---------- The page as a picture ---------- */
  const page = document.createElement("canvas");
  page.width = 2;
  page.height = 2;
  const pen = page.getContext("2d", { alpha: false });
  const pageMap = new THREE.CanvasTexture(page);
  pageMap.minFilter = THREE.LinearMipmapLinearFilter; // each dot takes the average color of what it covers
  pageMap.anisotropy = 4;
  let snapdom = null;
  let taken = { canvas: null, at: 0, place: "" };
  let taking = null;

  /* Photographs the visible page. A picture from the last moment, at the same place, is used again. */
  const where = () => [location.hash, Math.round(scrollY), innerWidth, innerHeight].join();
  const capture = (isQuiet = false) => {
    if (!snapdom) return Promise.resolve(null);
    if (taken.canvas && taken.place === where() && performance.now() - taken.at < 1500) return Promise.resolve(taken.canvas);
    const place = where();
    // Pictures still arriving on screen get a moment to finish.
    const arriving = [...document.images].filter((image) => !image.complete && image.checkVisibility()
      && image.getBoundingClientRect().bottom > 0 && image.getBoundingClientRect().top < innerHeight);
    taking ||= Promise.race([
      Promise.all(arriving.map((image) => image.decode().catch(() => {}))),
      new Promise((resolve) => { setTimeout(resolve, 200); }),
    ]).then(() => snapdom.toCanvas(document.documentElement, {
      clip: "viewport", exclude: LEFT_OUT, dpr: Math.min(devicePixelRatio, 1.5), scale: 1, fast: !isQuiet,
    })).then((canvas) => {
      taken = { canvas, at: performance.now(), place };
      return canvas;
    }, () => null).finally(() => { taking = null; });
    return taking;
  };

  /* ---------- The planet's ground as a flat map, drawn once ---------- */
  const flat = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  flat.frustumCulled = false;
  const camera = new THREE.Camera();
  const draw = (material, target) => {
    flat.material = material;
    const { autoUpdate } = renderer.shadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target);
    renderer.render(flat, camera);
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = autoUpdate;
  };
  const FLAT = "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const ground = new THREE.WebGLRenderTarget(1024, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  ground.texture.wrapS = THREE.RepeatWrapping;
  {
    const map = new THREE.ShaderMaterial({
      depthTest: false, defines: look.defines, uniforms: look.landUniforms, vertexShader: FLAT,
      fragmentShader: `
        varying vec2 at;
        ${look.NOISE}
        ${look.LAND}
        void main() {
          float lon = (at.x - 0.5) * 6.28319, lat = (at.y - 0.5) * 3.14159;
          vec3 spot = vec3(sin(lon) * cos(lat), sin(lat), cos(lon) * cos(lat));
          gl_FragColor = sRGBTransferOETF(vec4(landAt(spot, 0.0, heightAt(spot, 0.0)), 1.0));
        }`,
    });
    draw(map, ground);
    map.dispose();
  }

  /* ---------- The dots ---------- */
  const print = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  print.texture.anisotropy = 4;
  const ink = {
    page: value(pageMap), ground: value(ground.texture), clouds: look.shared.clouds,
    ratio: value(1), dots: value(DOTS), angle: value(45), paper: value(new Vector4()),
    button: value(new Vector2(0.9, 0.06)), fit: value(new Vector2(1, 1)), waves: value(new Vector3()),
  };
  const makePrinter = (halftone) => new THREE.ShaderMaterial({
    depthTest: false, uniforms: ink, vertexShader: FLAT,
    fragmentShader: `
      varying vec2 at;
      uniform sampler2D page, ground;
      uniform highp sampler3D clouds;
      uniform float ratio;
      uniform vec2 button, fit;
      uniform vec3 waves;
      float progress;
      // The point itself is read sharp. A dot takes the average of what it covers.
      vec4 getFromColor(vec2 spot) { return vec4(textureLod(page, (spot - 0.5) * fit + 0.5, distance(spot, at) < 0.00001 ? 0.0 : 4.0).rgb, 1.0); }
      vec4 getToColor(vec2 spot) { return vec4(textureLod(ground, spot, distance(spot, at) < 0.00001 ? 0.0 : 3.0).rgb, 1.0); }
      ${halftone || ""}
      void main() {
        vec2 way = (at - button) * vec2(ratio, 1.0);
        float reach = length(max(button, 1.0 - button) * vec2(ratio, 1.0));
        float far = length(way) / reach + (texture(clouds, vec3(at * vec2(ratio, 1.0) * 0.55, 0.3)).r - 0.5) * 0.5;
        vec3 passed = clamp((waves * 1.95 - max(far, 0.0) * 0.8 - 0.05) / 0.9, 0.0, 1.0);
        // Where the wave has not arrived, or is long gone, there are no dots to work out.
        // The sheet shows its own sharp picture there (alpha 0).
        if (passed.x <= 0.0) { gl_FragColor = vec4(getFromColor(at).rgb, 0.0); return; }
        if (passed.z >= 1.0) { gl_FragColor = getToColor(at); return; }
        ${halftone ? `
          // Halftone's middle part also sweeps from left to right. That is undone here, so the only wave is ours.
          progress = passed.x < 1.0 ? 0.3 * passed.x : 0.3 + 0.4 * (passed.y + 1.5 * at.x) / 2.5;
          if (passed.z > 0.0) progress = 0.7 + 0.3 * passed.z;
          gl_FragColor = transition(at);` : `
          gl_FragColor = mix(getFromColor(at), getToColor(at), smoothstep(0.0, 1.0, passed.y));`}
        gl_FragColor.a = smoothstep(0.0, 0.12, passed.x);
      }`,
  });
  let printer = makePrinter(null);

  /* ---------- The sheet ---------- */
  const bend = {
    curl: value(0), globe: value(1), sheet: value(new Vector2(1, 1)),
    page: value(pageMap), fit: ink.fit, isSharp: value(true), lit: value(0), skinned: value(1), clouds: look.shared.clouds, wallDepth: look.shared.wallDepth, hot: value(new THREE.Color(token("ray-hot"))), shade: value(1), shadowColor: value(asShown(token("shadow"))),
    glow: value(0), coreHot: look.core.material.uniforms.hot, coreRim: look.core.material.uniforms.rim, heat: look.shared.heat,
  };
  /* Globe's curl: a flat sheet is a piece of a ball so large that it looks flat. As the ball shrinks to
     the planet's size, the sheet wraps all the way around it. */
  const BEND = `
    uniform float curl, globe;
    uniform vec2 sheet;
    vec3 bendAt(vec2 spot, out vec3 facing) {
      vec2 p = spot - 0.5;
      float w = max(curl, 0.0004);
      float R = globe / w;
      float ax = mix(1.0, sheet.x / (2.0 * PI * globe), w);
      float ay = mix(1.0, sheet.y / (PI * globe), w);
      float lon = p.x * sheet.x * w / (globe * ax);
      float lat = p.y * sheet.y * w / (globe * ay);
      facing = vec3(sin(lon) * cos(lat), sin(lat), cos(lon) * cos(lat));
      float s = sin(lon * 0.5), t = sin(lat * 0.5); // exact near zero, where 1 - cos is not
      return vec3(facing.xy, -2.0 * (s * s * cos(lat) + t * t)) * R;
    }`;
  const material = new THREE.MeshPhysicalMaterial({
    map: print.texture, roughness: 0.86, metalness: 0, specularIntensity: 0.2, transparent: true,
  });
  if (skin) {
    skin[1].offset.x = 0.25; // where the planet's map starts, on this sheet
    material.bumpMap = skin[1];
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, bend);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vFacing;\n${BEND}`)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal;\nvec3 bent = bendAt(uv, objectNormal);\nvFacing = objectNormal;")
      .replace("#include <begin_vertex>", "vec3 transformed = bent;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float lit, skinned, shade, curl, glow, heat;
        uniform vec3 coreHot, coreRim;
        uniform vec4 shadowColor;
        uniform vec3 hot;
        uniform sampler2D page;
        uniform vec2 fit;
        uniform bool isSharp;
        uniform highp sampler3D clouds;
        varying vec3 vFacing;`)
      // The curling sheet must not shadow itself, so the more it curls, the farther away a caster has to be.
      .replace("#include <shadowmap_pars_fragment>", `#include <shadowmap_pars_fragment>
        float shadowOnSheet() {
          #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
            DirectionalLightShadow light = directionalLightShadows[0];
            return getShadow(directionalShadowMap[0], light.shadowMapSize, light.shadowIntensity,
              light.shadowBias - 0.03 * min(curl * 5.0, 1.0), light.shadowRadius, vDirectionalShadowCoord[0]);
          #else
            return 1.0;
          #endif
        }`)
      // Flat, it looks exactly like the page: no light on it, only the same shadows. The light fades in as it curls.
      .replace("#include <map_fragment>", `
        vec4 seen = texture2D(map, vMapUv);
        if (isSharp) seen.rgb = mix(texture2D(page, (vMapUv - 0.5) * fit + 0.5).rgb, seen.rgb, seen.a);
        seen.a = 1.0;
        vec3 plain = seen.rgb;
        float shadowHere = shadowOnSheet();
        if (lit < 1.0) plain = mix(seen.rgb, shadowColor.rgb, shade * (1.0 - shadowHere));
        if (lit <= 0.0) { gl_FragColor = vec4(plain, 1.0); return; }
        diffuseColor.rgb = sRGBTransferEOTF(seen).rgb;
        // The ground gives way in patches, with a thin warm edge, and the rocks show underneath.
        float hold = 1.0;
        if (skinned < 1.0) {
          float strength = texture(clouds, vFacing * 0.42).r * 0.75 + texture(clouds, vFacing * 1.3 + 0.4).r * 0.25;
          hold = strength - mix(0.75, 0.22, skinned);
          diffuseColor.a = smoothstep(0.0, max(fwidth(hold) * 1.5, 0.004), hold);
          if (diffuseColor.a <= 0.0) discard;
        }`)
      .replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin
        .replace(/directLight\.color \*= [^;]*getShadow\( directionalShadowMap[^;]*;/, "directLight.color *= shadowHere;")) // worked out above already
      .replace("#include <normal_fragment_maps>", skin ? "if (bumpScale > 0.0) {\n#include <normal_fragment_maps>\n}" : "") // no relief yet, no work
      .replace("#include <emissivemap_fragment>", `
        if (skinned < 1.0) totalEmissiveRadiance += hot * 0.55 * (1.0 - smoothstep(0.0, 0.05, hold));`)
      .replace("#include <fog_fragment>", `
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth));
        gl_FragColor.rgb = mix(plain, gl_FragColor.rgb, lit);
        if (glow > 0.0) { // it takes the core's own colors, hottest parts first, until the two look the same
          float face = max(0.0, dot(normalize(vNormal), normalize(vViewPosition)));
          vec4 core = linearToOutputTexel(vec4(mix(coreRim, coreHot, max(heat, smoothstep(0.15, 0.85, face))), 1.0));
          float spots = texture(clouds, vFacing * 0.5).r;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, core.rgb, smoothstep(0.0, 0.35, glow * 1.35 - (1.0 - spots)));
        }`);
  };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 128, 80), material);
  sheet.customDepthMaterial = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  sheet.customDepthMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, bend);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${BEND}`)
      .replace("#include <begin_vertex>", "vec3 unused;\nvec3 transformed = bendAt(uv, unused);");
  };
  sheet.frustumCulled = false;
  sheet.receiveShadow = true;
  sheet.renderOrder = 1; // after the core, before the name
  scene.add(sheet);

  /* ---------- Depth of field ----------
     The rocks far behind the planet are drawn by themselves at half size, softened with three.js's own blur
     shaders and slipped in behind everything else. The page hides them until it curls, and the blur is gone
     before they land, so they never switch while anyone can see it. They keep their place in the shadows. */
  const BEHIND = 1; // the layer that holds only the rocks
  const DEEP = -2; // rocks farther back than this
  const BLUR_SIZE = 7; // how far one pixel spreads, in thousandths of the screen's height
  const layers = [0, 1].map(() => {
    const layer = new THREE.WebGLRenderTarget(2, 2, { colorSpace: THREE.SRGBColorSpace });
    layer.isXRRenderTarget = true; // three.js's sign to draw into it exactly as onto the screen
    return layer;
  });
  let blurs = null;
  const behind = new THREE.Mesh(flat.geometry, new THREE.ShaderMaterial({
    uniforms: { layer: value(layers[0].texture) },
    vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }", // as far away as can be
    fragmentShader: "varying vec2 at; uniform sampler2D layer; void main() { gl_FragColor = texture2D(layer, at); }",
    transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstAlphaFactor, blendDst: THREE.OneFactor,
  }));
  behind.frustumCulled = false;
  behind.renderOrder = 4; // under all but the shadows on the page
  behind.visible = false;
  scene.add(behind);

  let rocks = null;
  let deep = [];
  let isAll = true; // whether every rock is set to be drawn
  const show = (isDeep, isRest) => deep.forEach((is, id) => rocks.setVisibleAt(id, is ? isDeep : isRest));
  const setRocks = (pieces) => {
    rocks = pieces;
    rocks.layers.enable(BEHIND);
    scene.traverse((part) => { if (part.isLight) part.layers.enable(BEHIND); });
    const { onBeforeShadow, onBeforeRender } = rocks;
    rocks.onBeforeShadow = function castAll(...given) {
      if (!isAll) show(true, true);
      onBeforeShadow.apply(this, given);
    };
    rocks.onBeforeRender = function drawSome(...given) {
      if (behind.visible) show(false, true);
      else if (!isAll) show(true, true);
      isAll = !behind.visible;
      onBeforeRender.apply(this, given);
    };
  };
  const fitLayers = () => {
    const wide = Math.ceil(renderer.domElement.width / 2);
    const high = Math.ceil(renderer.domElement.height / 2);
    if (layers[0].width !== wide || layers[0].height !== high) layers.forEach((layer) => layer.setSize(wide, high));
    return [wide, high];
  };
  const softenBehind = (view) => {
    const wasVisible = behind.visible;
    behind.visible = Boolean(blurs) && look.tier.hasBlur && flow.blur > 0 && flow.curl > 0.02; // until then the page still covers them
    if (!behind.visible) return;
    const [wide, high] = fitLayers();
    if (!wasVisible) deep = view.depths.map((depth) => depth < DEEP);
    const { autoUpdate } = renderer.shadowMap;
    renderer.shadowMap.autoUpdate = false; // the last frame's shadows do
    view.camera.layers.set(BEHIND);
    behind.visible = false;
    const { onBeforeRender } = rocks;
    rocks.onBeforeRender = function drawDeep(...given) {
      show(true, false);
      isAll = false;
      Object.getPrototypeOf(this).onBeforeRender.apply(this, given);
    };
    renderer.setRenderTarget(layers[0]);
    renderer.clear();
    renderer.render(scene, view.camera);
    renderer.setRenderTarget(null);
    rocks.onBeforeRender = onBeforeRender;
    behind.visible = true;
    view.camera.layers.set(0);
    renderer.shadowMap.autoUpdate = autoUpdate;
    const step = (BLUR_SIZE / 1000 / 4) * flow.blur;
    blurs[0].uniforms.h.value = (step * high) / wide;
    blurs[1].uniforms.v.value = step;
    draw(blurs[0], layers[1]);
    draw(blurs[1], layers[0]);
  };

  /* ---------- Loading, once the page is idle ---------- */
  let isOn = false; // the warp is playing
  let late = []; // parts that arrived meanwhile: they wait for the next one, so nothing changes halfway
  const whenStill = (use) => { if (isOn) late.push(use); else use(); };
  /* A moment when nothing on the page moves, nor the cursor, so loading never costs an animation a frame. */
  let stirred = 0;
  window.addEventListener("pointermove", () => { stirred = performance.now(); }, { passive: true });
  const calm = async () => {
    const isMoving = () => document.documentElement.matches(".gate-moving, .is-sweeping, .intro-on") || performance.now() - stirred < 600;
    while (isMoving()) await new Promise((resolve) => { setTimeout(resolve, 250); });
    await new Promise((resolve) => { (window.requestIdleCallback || setTimeout)(resolve); });
    if (isMoving()) await calm();
  };
  /* Gets a material ready for drawing into a picture, while the page goes on. */
  const prepare = (material) => {
    renderer.setRenderTarget(print);
    const ready = renderer.compileAsync(new THREE.Mesh(flat.geometry, material), camera);
    renderer.setRenderTarget(null);
    return ready.then(calm);
  };
  let loading = null;
  const load = () => {
    loading ||= Promise.allSettled([
      Promise.all(["HorizontalBlurShader", "VerticalBlurShader"].map((name) => import(`${BLUR}${name}.js`))).then(async (files) => {
        const next = files.map((file, i) => {
          const blur = new THREE.ShaderMaterial({ ...Object.values(file)[0], depthTest: false, depthWrite: false, toneMapped: false });
          blur.uniforms = THREE.UniformsUtils.clone(blur.uniforms);
          blur.uniforms.tDiffuse.value = layers[i].texture;
          return blur;
        });
        await Promise.all(next.map(prepare));
        whenStill(() => {
          next.forEach((blur, i) => draw(blur, layers[1 - i]));
          blurs = next;
        });
      }),
      import(SNAPDOM).then((library) => { snapdom = library.snapdom; }),
      WARP === "dots" && fetch(HALFTONE, { integrity: HALFTONE_HASH })
        .then((answer) => (answer.ok ? answer.text() : Promise.reject(answer.status)))
        .then((code) => {
          const next = makePrinter(code);
          return prepare(next).then(() => whenStill(() => {
            printer.dispose();
            printer = next;
            draw(printer, print); // the first drawing is the slow one, so it happens now
          }));
        }),
    ]).then(async () => {
      // So is snapDOM's first picture. It starts small, piece by piece, so no single frame waits for it.
      for (const piece of snapdom ? [".logo", ".site-header", ".hero-main", ".hero-grid"] : []) {
        await calm();
        await snapdom.toCanvas(document.querySelector(piece), { dpr: 1, fast: false }).catch(() => {});
      }
    });
    return loading;
  };

  /* ---------- Playing ---------- */
  const start = { from: new Vector3(), turn: new Quaternion() };
  const spot = new Vector3();
  const forward = new Vector3();
  const FAR = 11.5; // the page lies where the rocks' shadows fall
  const MOST_PIXELS = 1e6;
  const EDGE = 4; // pixels the sheet reaches past the screen on each side, so its edge never shows

  /* Lays the picture over the page. Without a picture, the sheet takes the page's plain color. */
  const begin = (canvas, view, button) => {
    const density = canvas ? canvas.width / document.documentElement.clientWidth : 1;
    const wide = Math.round(view.width * density);
    const high = Math.round(view.height * density);
    const isBlue = [...document.querySelectorAll("main .on-brand, .site-footer")].some((section) => {
      const { top, bottom } = section.getBoundingClientRect();
      return top < innerHeight / 2 && bottom > innerHeight / 2;
    });
    if (page.width !== wide || page.height !== high) {
      page.width = wide;
      page.height = high;
      pageMap.dispose(); // a new size needs new memory
    }
    pen.fillStyle = css(isBlue ? "--brand" : "--paper");
    pen.fillRect(0, 0, wide, high);
    if (canvas) pen.drawImage(canvas, 0, 0);
    pageMap.needsUpdate = true;
    renderer.initTexture(pageMap);
    ink.paper.value.copy(asShown(css(isBlue ? "--tint" : "--brand")));
    start.paper = ink.paper.value.clone();
    start.shape = wide / high;
    if (button) ink.button.value.set(clamp(button.x / view.width, 0, 1), clamp(1 - button.y / view.height, 0, 1));
    start.from.copy(view.camera.position);
    start.turn.copy(view.camera.quaternion);
    Object.assign(flow, { spread: 0, tint: 0, merge: 0, curl: 0, lit: 0, skin: 1, blur: 1, shrink: 0, glow: 0 });
    if (blurs && look.tier.hasBlur) { // their memory is set aside now, while nothing moves
      fitLayers();
      layers.forEach((layer) => renderer.initRenderTarget(layer));
    }
    isOn = true;
    sheet.visible = true;
  };

  /* Called every frame, before the scene is drawn. */
  const planetPaper = asShown(token("light"));
  let printed = "";
  const update = (view) => {
    if (!isOn) return;
    // The picture on the sheet. It stands still once the ground has formed. The dots are large, so they
    // need fewer pixels than the page, which stays sharp until they reach it.
    const density = Math.min(renderer.getPixelRatio(), 1.5, Math.sqrt(MOST_PIXELS / (view.width * view.height)));
    const wide = Math.round(view.width * density) + EDGE * 2;
    const high = Math.round(view.height * density) + EDGE * 2;
    const beyond = [wide / (wide - EDGE * 2), high / (high - EDGE * 2)];
    if (print.width !== wide || print.height !== high) print.setSize(wide, high);
    const now = [flow.spread, flow.tint, flow.merge, wide, high].join();
    if (now !== printed) {
      printed = now;
      const shape = view.width / view.height;
      ink.ratio.value = wide / high;
      ink.fit.value.set(Math.min(1, shape / start.shape) * beyond[0], Math.min(1, start.shape / shape) * beyond[1]); // cropped after a turn, never stretched
      ink.waves.value.set(flow.spread, flow.tint, flow.merge);
      ink.paper.value.lerpVectors(start.paper, planetPaper, smoothstep(flow.tint, 0.1, 0.8));
      draw(printer, print);
    }

    // Flat, the sheet fills the view the camera had at the start. Curled, it sits around the planet.
    const { edge, above, middle, radius, turn } = view;
    const scale = FAR / view.distance;
    bend.sheet.value.set(edge.x * 2 * scale * beyond[0], (edge.y * 2 + above) * scale * beyond[1]);
    bend.globe.value = radius * (1.035 + (0.668 - 1.035) * flow.shrink); // the core is 0.66
    bend.glow.value = flow.glow;
    bend.curl.value = flow.curl;
    bend.lit.value = flow.lit;
    bend.isSharp.value = flow.spread < 1;
    bend.skinned.value = flow.skin;
    bend.shade.value = view.shade;
    if (skin) material.bumpScale = 5 * smoothstep(flow.merge, 0.3, 1);
    sheet.castShadow = flow.curl > 0.06 && flow.skin > 0.5;
    const settled = smoothstep(flow.curl, 0, 1);
    sheet.quaternion.copy(start.turn).slerp(turn, smoothstep(flow.curl, 0.45, 1));
    forward.set(0, (above / 2) * scale, -FAR).applyQuaternion(start.turn).add(start.from);
    spot.set(0, 0, bend.globe.value).applyQuaternion(sheet.quaternion).add(middle);
    sheet.position.lerpVectors(forward, spot, settled);
    softenBehind(view);
  };

  const end = () => {
    isOn = false;
    sheet.visible = false;
    sheet.castShadow = false;
    behind.visible = false;
    taken.canvas = null;
    [pageMap, print, ...layers].forEach((picture) => picture.dispose()); // they are large: give their memory back
    printed = "";
    late.forEach((use) => use());
    late = [];
  };
  /* Drawn once with the opening, seen by no one, so its material is ready long before it is needed. */
  const warmUp = (isWarming) => {
    sheet.visible = isWarming;
    sheet.castShadow = isWarming;
    behind.visible = isWarming;
    bend.lit.value = isWarming ? 0.5 : 0;
    bend.skinned.value = isWarming ? 0 : 1;
    sheet.position.z = -3;
  };
  end();

  return { flow, isCore: PLANET === "core", load, capture, begin, update, end, warmUp, setRocks };
};
