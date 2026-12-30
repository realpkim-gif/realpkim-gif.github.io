/* One look for every 3D scene: the lights, the air, the materials and the quality steps.
   js/ball.js moves the scene and js/warp.js turns the page into the planet. Both take their
   look from here, and neither sets a light or a material color of its own.

   Everything is worked out inside the materials, with no full-screen passes after them: the canvas is
   see-through over real page text, and those passes would cost the most and break that.

   js/ball.js loads this file as a plain script, so the site also works opened from disk. */
window.ballLook = (THREE, { renderer, scene, place, token, hdri, skin, broken }) => {
  const { Color, Vector3 } = THREE;
  const brand = new Color(getComputedStyle(document.documentElement).getPropertyValue("--brand").trim());
  const white = new Color("#ffffff");
  const value = (start) => ({ value: start });

  /* ---------- Quality, from best to lightest ----------
     Light, occlusion and distance stay in every step: they cost least and matter most. */
  const MOST_PIXELS = 2.8e6; // a very large screen gets no more than this, or its graphics card falls behind
  const best = Math.min(window.devicePixelRatio, 1.75, Math.max(1, Math.sqrt(MOST_PIXELS / (window.innerWidth * window.innerHeight))));
  const TIERS = [
    { name: "high", sharpness: best, shadow: 1024, radius: 3.5, detail: 1, hasBlur: true },
    { name: "medium", sharpness: Math.max(0.75, best * 0.72), shadow: 1024, radius: 3.5, detail: 1, hasBlur: false },
    { name: "low", sharpness: Math.max(0.75, best * 0.5), shadow: 512, radius: 7, detail: 0, hasBlur: false },
  ];

  /* ---------- Shadows: sharp where things touch, softer the farther they fall ----------
     The idea of percentage-closer soft shadows (NVIDIA, "Soft Shadow Mapping", GDC 2008) on top of
     three.js's own blurred shadow map: a few samples find how far away the caster is, and that sets how wide
     the shadow is sampled. The samples are averaged before the light is worked out, so the edge is one smooth
     fade: no noise, no grain, no steps.
     A radius above 5.5 marks the lightest quality step, which keeps three.js's plain soft shadow.
     This kind of shadow map also holds the wall. What lies behind the wall must not go dark, so it is
     treated as if it stood on it: wallDepth says how far away the wall is, from the light, at any spot. */
  {
    const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
    const from = chunk.indexOf("#elif defined( SHADOWMAP_TYPE_VSM )");
    const to = chunk.lastIndexOf("#else", chunk.lastIndexOf("float getShadow( sampler2D shadowMap,")); // where the plain kind starts
    const TAPS = 8;
    const disk = Array.from({ length: TAPS }, (_, i) => {
      const angle = i * 2.399963;
      const radius = Math.sqrt((i + 0.5) / TAPS);
      return `vec2(${(Math.cos(angle) * radius).toFixed(4)}, ${(Math.sin(angle) * radius).toFixed(4)})`;
    });
    if (from > 0 && to > from) THREE.ShaderChunk.shadowmap_pars_fragment = `${chunk.slice(0, from)}#elif defined( SHADOWMAP_TYPE_VSM )
      uniform vec3 wallDepth;
      const vec2 AROUND[5] = vec2[5](vec2(0.0), vec2(0.9, 0.35), vec2(-0.35, 0.9), vec2(-0.9, -0.35), vec2(0.35, -0.9));
      const vec2 DISK[${TAPS}] = vec2[${TAPS}](${disk.join(", ")});
      // How far in front of this point the casters are, and that distance squared
      vec2 seenAt(sampler2D shadowMap, vec2 spot, float depth) {
        vec2 seen = textureLod(shadowMap, spot, 0.0).rg;
        float before = depth - seen.x;
        return vec2(before, before * before + seen.y * seen.y);
      }
      float litBy(vec2 seen) {
        if (seen.x <= 0.0) return 1.0;
        float variance = max(seen.y - seen.x * seen.x, 0.0000001);
        return clamp((variance / (variance + seen.x * seen.x) - 0.3) / 0.65, 0.0, 1.0);
      }
      float getShadow(sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord) {
        vec3 at = shadowCoord.xyz / shadowCoord.w;
        at.z += shadowBias;
        if (wallDepth.x != 0.0) at.z = min(at.z, dot(wallDepth, vec3(1.0, at.xy)) - 0.002);
        if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0 || at.z > 1.0) return 1.0;
        if (shadowRadius > 5.5) return mix(1.0, litBy(seenAt(shadowMap, at.xy, at.z)), shadowIntensity);
        vec2 texel = 1.0 / shadowMapSize;
        float found = 0.0, depth = 0.0;
        for (int i = 0; i < 5; i++) {
          float mean = textureLod(shadowMap, at.xy + AROUND[i] * texel * 14.0, 0.0).r;
          float covers = smoothstep(0.0, 0.012, at.z - mean);
          found += covers;
          depth += mean * covers;
        }
        if (found < 0.002) return 1.0;
        float wide = clamp((at.z - depth / found) * 210.0, 0.5, 14.0);
        vec2 seen = vec2(0.0);
        for (int i = 0; i < ${TAPS}; i++) seen += seenAt(shadowMap, at.xy + DISK[i] * texel * wide, at.z);
        return mix(1.0, litBy(seen / ${TAPS}.0), shadowIntensity);
      }
    ${chunk.slice(to)}`;
  }

  /* ---------- Lights ---------- */
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps the site's colors, where filmic curves wash them out
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  /* Fill: the studio HDRI, with the page's blue wall and floor standing in it, so the blue lands
     softly on the undersides and the rocks belong to the page. Baked once. */
  if (hdri) {
    hdri.mapping = THREE.EquirectangularReflectionMapping;
    const studio = new THREE.Scene();
    studio.background = hdri;
    const blue = new THREE.MeshBasicMaterial({ color: brand.clone().lerp(white, 0.62).multiplyScalar(0.75), side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), blue);
    back.position.z = -8;
    const floor = back.clone();
    floor.position.set(0, -8, 0);
    floor.rotation.x = Math.PI / 2;
    studio.add(back, floor);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(studio, 0.03).texture;
    scene.environmentIntensity = 0.55;
    pmrem.dispose();
    back.geometry.dispose();
    blue.dispose();
    hdri.dispose();
  } else {
    scene.add(new THREE.HemisphereLight("#ffffff", brand.clone().lerp(white, 0.4), 1.5));
  }

  /* Key: from the upper left, low enough to graze the ground and show its relief. Casts the shadow. */
  const key = new THREE.DirectionalLight("#fff6ea", 3.35);
  key.position.set(-4.3, 4.5, 4.7);
  key.castShadow = true;
  key.shadow.blurSamples = 10;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  /* Rim: a cool light from behind on the other side, so dark edges stand out from the page. */
  const rim = new THREE.DirectionalLight(brand.clone().lerp(white, 0.45), 1.5);
  rim.position.set(4.2, 1.4, -4.6);
  place.add(key, key.target, rim, rim.target);

  /* Distance: far rocks fade into the page's own blue. */
  scene.fog = new THREE.Fog(brand.clone(), 8.5, 30);
  /* Thicker while the rocks swirl, so its back sinks into the distance. Over the page below, which is almost white,
     the haze is paler too. */
  const setHaze = (amount, onPage) => {
    scene.fog.near = 8.5 - 0.5 * amount;
    scene.fog.far = 30 - 5 * amount;
    scene.fog.color.copy(brand).lerp(white, 0.55 * amount * onPage);
  };

  /* ---------- Noise, baked once into a small 3D picture ----------
     Four layers of value noise that repeat every 8 units. Reading it takes one lookup, where
     working it out took 32 for every pixel. */
  const clouds = (() => {
    const SIZE = 64;
    let seed = 29;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const sum = new Float32Array(SIZE ** 3);
    [[8, 0.5], [16, 0.27], [32, 0.15], [64, 0.08]].forEach(([cells, weight]) => {
      const lattice = Float32Array.from({ length: cells ** 3 }, random);
      const axis = Array.from({ length: SIZE }, (_, i) => {
        const at = ((i + 0.5) / SIZE) * cells;
        const part = at % 1;
        return [Math.floor(at), (Math.floor(at) + 1) % cells, part * part * (3 - 2 * part)];
      });
      let index = 0;
      axis.forEach(([z0, z1, z]) => axis.forEach(([y0, y1, y]) => {
        const rows = [z0 * cells + y0, z0 * cells + y1, z1 * cells + y0, z1 * cells + y1].map((row) => row * cells);
        const shares = [(1 - z) * (1 - y), (1 - z) * y, z * (1 - y), z * y];
        axis.forEach(([x0, x1, x]) => {
          let total = 0;
          for (let i = 0; i < 4; i += 1) total += shares[i] * (lattice[rows[i] + x0] * (1 - x) + lattice[rows[i] + x1] * x);
          sum[index] += total * weight;
          index += 1;
        });
      }));
    });
    const picture = new THREE.Data3DTexture(Uint8Array.from(sum, (n) => n * 255), SIZE, SIZE, SIZE);
    picture.format = THREE.RedFormat;
    picture.minFilter = THREE.LinearFilter;
    picture.magFilter = THREE.LinearFilter;
    picture.wrapS = picture.wrapT = picture.wrapR = THREE.RepeatWrapping;
    picture.unpackAlignment = 1;
    picture.needsUpdate = true;
    return picture;
  })();

  /* ---------- Values shared by the materials ---------- */
  const shared = {
    wallDepth: value(new Vector3()),
    clouds: value(clouds),
    drift: value(0), // how far the dust has blown
    ridge: value(0), // how high the ground stands
    heat: value(0), // light inside, shining through the cracks
    closed: value(1), // 1 while the planet is whole, 0 once it is shattered
    airy: value(1), // how much dust hangs above the ground
    glowing: value(0.4), // the blue-white edge of the air
    detail: value(1), // fine grain on the broken faces
    dense: value(0), // how tightly the loose rocks crowd together
    middle: value(new Vector3()), // the middle of that crowd, as the camera sees it, and its size
    crowd: value(1),
  };
  const colors = Object.fromEntries(["shell", "light", "dark", "mantle", "inside", "scatter", "ray"]
    .map((name) => [name, value(new Color(token(name)))]));
  const defines = { BROKEN: broken.toArray().map((n) => n.toFixed(4)).join(", ") };
  const maps = skin ? { surfaceMap: value(skin[0]), heightMap: value(skin[1]) } : {};
  if (skin) {
    skin.forEach((map) => {
      map.wrapS = THREE.RepeatWrapping;
      map.anisotropy = 4;
      renderer.initTexture(map);
    });
    defines.HAS_SKIN = "";
  }

  const NOISE = `
    uniform highp sampler3D clouds;
    float cloudy(vec3 p) { return texture(clouds, p / 8.0).r; }
    /* Dust in the air: long wisps, open above the cracked side. */
    uniform float drift;
    float dustAt(vec3 at) {
      float c = cos(drift), s = sin(drift);
      vec3 p = vec3(at.x * c - at.z * s, at.y, at.x * s + at.z * c);
      float wisps = cloudy(p * vec3(2.4, 6.5, 2.4) + cloudy(p * 3.0) * 1.6);
      return smoothstep(0.5, 0.74, wisps) * smoothstep(0.35, 0.75, distance(at, vec3(BROKEN)));
    }`;

  /* The ground: real Mars terrain graded to the site's orange, with its hollows shaded. Without
     the maps, noise stands in for it. Also painted on the page as it turns into the planet (js/warp.js). */
  const LAND = `
    uniform vec3 shell, light, dark;
    #ifdef HAS_SKIN
      uniform sampler2D surfaceMap, heightMap;
      vec2 mapAt(vec3 at) { return vec2(atan(at.z, -at.x) / 6.28319 + 0.5, asin(clamp(at.y, -1.0, 1.0)) / 3.14159 + 0.5); }
      float heightAt(vec3 at, float blur) { return textureLod(heightMap, mapAt(at), blur).r; }
      float surfaceAt(vec3 at, float blur) { return dot(textureLod(surfaceMap, mapAt(at), blur).rgb, vec3(0.45, 0.4, 0.15)); }
    #else
      float heightAt(vec3 at, float blur) { return 1.0 - abs(cloudy(at * 4.0) * 2.0 - 1.0) * (1.0 - blur * 0.1); }
      float surfaceAt(vec3 at, float blur) { return cloudy(at * 2.6 + 4.0) * 0.55; }
    #endif
    vec3 landAt(vec3 at, float blur, float ground) {
      float tone = surfaceAt(at, blur);
      vec3 land = mix(dark * 0.55, dark, smoothstep(0.14, 0.34, tone));
      land = mix(land, shell, smoothstep(0.3, 0.52, tone));
      land = mix(land, light, smoothstep(0.56, 0.92, tone));
      float hollow = ground - heightAt(at, blur + 4.5); // lower than its surroundings
      return land * clamp(1.0 + hollow * 3.6, 0.35, 1.25);
    }`;

  /* ---------- The rocks ----------
     Painted per pixel from where each point sat before the planet cracked (home). Outside: the ground.
     Inside: crust, mantle and hot rock. */
  const rock = new THREE.MeshPhysicalMaterial({ roughness: 0.86, metalness: 0, specularIntensity: 0.2, defines });
  rock.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, colors, shared, maps);
    shader.vertexShader = `
      attribute vec4 home;
      attribute vec3 bend, border;
      varying vec4 vHome;
      varying vec3 vBend, vBorder;
      ${shader.vertexShader}`
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vHome = home;
        vBorder = border;
        vBend = normalMatrix * (mat3(batchingMatrix) * bend);`);
    shader.fragmentShader = `
      uniform vec3 mantle, inside, scatter, ray, middle;
      uniform float ridge, heat, closed, airy, detail, dense, crowd;
      varying vec4 vHome;
      varying vec3 vBend, vBorder;
      ${NOISE}
      ${LAND}
      const float BEVEL = 0.021;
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
        vec3 homeX = dFdx(vHome.xyz), homeY = dFdy(vHome.xyz);
        bool isLand = vHome.w > 0.5;
        float blur = max(0.0, log2(max(length(atX), length(atY)) * 163.0));

        /* Worn edges: how close this point is to a real edge of its rock. They fade out where
           they would be thinner than a pixel, so they never shimmer. */
        float gap = min(vBorder.x, min(vBorder.y, vBorder.z));
        float worn = (1.0 - smoothstep(0.0, BEVEL, gap)) * clamp(BEVEL * 0.7 / max(fwidth(gap), 0.00001), 0.0, 1.0);

        float ground = 0.0, crumb = 0.0;
        float open = 1.0; // ambient occlusion: how much of the room's light gets in
        if (isLand) {
          ground = heightAt(at, blur);
          diffuseColor.rgb = landAt(at, blur, ground);
          if (airy > 0.0) diffuseColor.rgb *= 1.0 - 0.45 * airy * dustAt(normalize(at + vec3(-0.03, 0.045, 0.0))); // shadow of the dust above
          open = mix(1.0, 0.6 + 0.4 * smoothstep(0.0, 0.03, gap), closed);
        } else {
          crumb = cloudy(vHome.xyz * 7.0);
          float deep = length(vHome.xyz);
          float layer = deep + (crumb - 0.5) * 0.05;
          vec3 stone = mix(inside, mantle, smoothstep(0.66, 0.76, layer));
          stone = mix(stone, dark, smoothstep(0.9, 0.93, layer));
          stone *= mix(vec3(0.92, 0.84, 0.72), vec3(0.98, 0.94, 0.88), smoothstep(0.3, 0.68, crumb)); // uneven, and never quite white
          diffuseColor.rgb = stone;
          open = mix(1.0, mix(0.2, 1.0, smoothstep(0.6, 1.02, deep)), closed);
        }
        diffuseColor.rgb *= 1.0 + worn * mix(0.22, -0.12, closed); // chipped edges are paler, closed cracks darker`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(isLand ? 1.0 - 0.3 * ground : 0.98 - 0.3 * crumb, 0.5, 1.0) - worn * 0.12;`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        vec3 flatFace = normal;
        normal = normalize(mix(normal, normalize(vBend), worn * 0.85));
        if (isLand) {
          normal = tilt(-vViewPosition, normal,
            (heightAt(normalize(at + atX), blur) - ground) * ridge,
            (heightAt(normalize(at + atY), blur) - ground) * ridge);
        } else if (detail > 0.0) {
          vec3 grain = vHome.xyz * 11.0;
          float here = cloudy(grain);
          normal = tilt(-vViewPosition, normal,
            (cloudy(grain + homeX * 11.0) - here) * ridge * detail * 0.11,
            (cloudy(grain + homeY * 11.0) - here) * ridge * detail * 0.11);
        }`)
      /* Rocks deep in the crowd, and faces turned toward it, get less light from the room. The
         light that does arrive has bounced off other rocks, so three.js tints it with their color. */
      .replace("#include <aomap_fragment>", `
        {
          vec3 away = (-vViewPosition - middle) / crowd;
          float far = length(away);
          float inward = 0.5 - 0.5 * dot(flatFace, away / max(far, 0.001));
          open *= 1.0 - dense * (1.0 - smoothstep(0.1, 1.05, far)) * mix(0.3, 1.0, inward);
          float facing = saturate(dot(geometryNormal, geometryViewDir));
          reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion(open, material.diffuseContribution);
          reflectedLight.indirectSpecular *= computeSpecularOcclusion(facing, open, material.roughness);
          reflectedLight.directDiffuse *= mix(0.72, 1.0, open);
        }`)
      /* Light from behind passes through thin edges: subsurface scattering, approximated as in
         Barré-Brisebois and Bouchard, "Approximating Translucency", 2011. */
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        {
          vec3 eye = normalize(vViewPosition);
          vec3 behind = normalize(vec3(0.75, -0.45, -0.7));
          float through = pow(saturate(dot(eye, -normalize(behind + normal * 0.55))), 3.0);
          float thin = pow(1.0 - saturate(dot(normal, eye)), 2.2);
          totalEmissiveRadiance += scatter * diffuseColor.rgb * (through * 0.22 + thin * 0.2);
          float deep = 1.0 - smoothstep(0.62, 1.02, length(vHome.xyz));
          totalEmissiveRadiance += ray * heat * mix(0.25 + deep * 2.2, 0.12 + thin * 0.5, step(0.5, vHome.w));
        }`);
  };

  /* Cuts one rock for that material: flat faces, its place in the whole planet (home), the direction its corners
     would face if they were worn (bend), and how far each point is from the rock's real edges (border). */
  const carve = ({ positions, indices }) => {
    const points = Array.from({ length: positions.length / 3 }, (_, i) => new Vector3().fromArray(positions, i * 3).divideScalar(32000));
    const center = new Vector3();
    points.forEach((at) => center.addScaledVector(at, 1 / points.length));

    // Points in the same place count as one, whatever face they belong to.
    const ids = new Map();
    const same = points.map((_, i) => {
      const name = `${positions[i * 3]},${positions[i * 3 + 1]},${positions[i * 3 + 2]}`;
      if (!ids.has(name)) ids.set(name, i);
      return ids.get(name);
    });
    const faces = [];
    const bends = points.map(() => new Vector3());
    const edges = new Map(); // each edge with the triangles beside it
    for (let i = 0; i < indices.length; i += 3) {
      const corners = [indices[i], indices[i + 1], indices[i + 2]];
      const [a, b, c] = corners.map((corner) => points[corner]);
      const flat = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a));
      const area = flat.length();
      flat.normalize();
      const isSurface = corners.every((corner) => points[corner].length() > 0.985);
      const face = { corners, flat, isSurface, side: null };
      faces.push(face);
      corners.forEach((corner, k) => {
        bends[same[corner]].addScaledVector(isSurface ? points[corner] : flat, area); // big faces decide where a corner points
        const [from, to] = [corner, corners[(k + 1) % 3]];
        const name = same[from] < same[to] ? same[from] * 65536 + same[to] : same[to] * 65536 + same[from];
        if (!edges.has(name)) edges.set(name, []);
        edges.get(name).push({ face, from, to });
      });
    }
    bends.forEach((bend) => bend.normalize());

    // Triangles that lie flat against each other are one side of the rock. Its border is made of the edges left over.
    const find = (face) => (face.side ? find(face.side) : face);
    const isFlat = ([one, two, more]) => two && !more && one.face.isSurface === two.face.isSurface
      && (one.face.isSurface || one.face.flat.dot(two.face.flat) > 0.92);
    const real = [];
    edges.forEach((users) => {
      if (!isFlat(users)) return real.push(...users);
      const [one, two] = users.map(({ face }) => find(face));
      if (one !== two) one.side = two;
    });
    const borders = new Map(faces.map((face) => [find(face), []]));
    real.forEach(({ face, from, to }) => {
      const start = points[from];
      const inward = new Vector3().subVectors(points[to], start).normalize();
      inward.crossVectors(face.flat, inward).normalize();
      borders.get(find(face)).push({ inward, away: inward.dot(start) });
    });

    // A side is convex, so the nearest border is always one of the few closest to the triangle.
    const arrays = { position: [], normal: [], home: [], bend: [], border: [] };
    faces.forEach((face) => {
      const corners = face.corners.map((corner) => points[corner]);
      const closest = [];
      borders.get(find(face)).forEach(({ inward, away }) => {
        const far = corners.map((at) => Math.max(0, inward.dot(at) - away));
        const rank = Math.min(...far) + (far[0] + far[1] + far[2]) * 0.1;
        const slot = closest.findIndex((other) => rank < other.rank);
        if (slot >= 0) closest.splice(slot, 0, { far, rank });
        else if (closest.length < 3) closest.push({ far, rank });
        closest.length = Math.min(closest.length, 3);
      });
      corners.forEach((at, k) => {
        arrays.position.push(at.x - center.x, at.y - center.y, at.z - center.z);
        if (face.isSurface) arrays.normal.push(at.x, at.y, at.z);
        else arrays.normal.push(face.flat.x, face.flat.y, face.flat.z);
        arrays.home.push(at.x, at.y, at.z, face.isSurface ? 1 : 0);
        const bend = bends[same[face.corners[k]]];
        arrays.bend.push(bend.x, bend.y, bend.z);
        for (let i = 0; i < 3; i += 1) arrays.border.push(closest[i] ? closest[i].far[k] : 9);
      });
    });
    const geometry = new THREE.BufferGeometry();
    Object.entries(arrays).forEach(([name, list]) => {
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, name === "home" ? 4 : 3));
    });
    return { geometry, center };
  };

  /* ---------- The air ----------
     Drifting dust just above the ground, and a soft blue-white edge: air looks brightest
     where the eye passes through the most of it, and thins out quickly above the planet. */
  const air = new THREE.Mesh(
    new THREE.SphereGeometry(1.2, 48, 32),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      defines,
      uniforms: { ...shared, light: colors.light, sky: value(brand.clone().lerp(white, 0.72)), eye: value(new Vector3()), sun: value(new Vector3()) },
      vertexShader: `
        varying vec3 vAt;
        void main() {
          vAt = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 light, sky, eye, sun;
        uniform float airy, glowing;
        varying vec3 vAt;
        ${NOISE}
        void main() {
          vec3 way = normalize(vAt - eye);
          float along = -dot(eye, way);
          vec3 closest = eye + way * along; // where this line of sight passes the planet's middle
          float near = length(closest);
          float edge = near < 1.0 ? pow(near, 11.0) : exp((1.0 - near) * 24.0) * (1.0 - smoothstep(1.12, 1.19, near));
          float day = 0.4 + 0.6 * smoothstep(-0.5, 0.9, dot(closest / near, sun));
          float whole = smoothstep(0.3, 0.8, distance(closest / near, vec3(BROKEN))); // it has escaped where the planet is broken
          float haze = edge * day * whole * glowing;
          float dust = 0.0, lit = 1.0;
          if (near < 1.03) {
            vec3 at = normalize(eye + way * (along - sqrt(1.0609 - near * near)));
            dust = dustAt(at) * (1.0 - smoothstep(0.8, 0.98, near)) * 0.78;
            lit = 0.5 + 0.6 * max(0.0, dot(at, sun));
          }
          float cover = 1.0 - (1.0 - haze) * (1.0 - dust);
          vec3 color = mix(mix(light, vec3(1.0), 0.55) * lit, sky, haze / max(cover, 0.0001));
          gl_FragColor = vec4(color, cover * airy);
          #include <colorspace_fragment>
        }`,
    })
  );

  /* ---------- The core: white-hot in the middle, orange at its edge ---------- */
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.66, 64, 48),
    new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { hot: value(new Color(token("core")).multiplyScalar(1.3)), rim: value(new Color(token("mantle"))), heat: shared.heat },
      vertexShader: `
        varying vec3 vFacing, vEye;
        void main() {
          vec4 seen = modelViewMatrix * vec4(position, 1.0);
          vFacing = normalMatrix * normal;
          vEye = -seen.xyz;
          gl_Position = projectionMatrix * seen;
        }`,
      fragmentShader: `
        uniform vec3 hot, rim;
        uniform float heat;
        varying vec3 vFacing, vEye;
        void main() {
          float face = max(0.0, dot(normalize(vFacing), normalize(vEye)));
          gl_FragColor = vec4(mix(rim, hot, max(heat, smoothstep(0.15, 0.85, face))), smoothstep(0.0, 0.4, face));
          #include <colorspace_fragment>
        }`,
    })
  );
  const glow = new THREE.PointLight(token("core"), 0, 0, 1.6);
  const cool = core.material.uniforms.hot.value.clone();
  const warm = glow.color.clone();
  const hot = new Color(token("ray"));

  /* The name and the dust rings: pictures on a matte surface that takes shadows. */
  const printed = (map, options = {}) => {
    const material = new THREE.MeshLambertMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false, ...options });
    material.onBeforeCompile = (shader) => { shader.uniforms.wallDepth = shared.wallDepth; };
    return material;
  };

  /* The page behind it all: only the shadow on it is drawn, over the page's own blue. It is drawn last and
     slipped in underneath, so nothing is spent on what the rocks hide, and its shadow never lands
     on rocks that are farther away than it. */
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({
    color: token("shadow"), opacity: 0.42, fog: false, transparent: true, premultipliedAlpha: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstAlphaFactor, blendDst: THREE.OneFactor,
  }));
  wall.renderOrder = 5;
  wall.position.z = -1.5;
  wall.receiveShadow = true;
  place.add(wall);
  const fromLight = new THREE.Matrix4(); // from what the light sees back into the scene

  /* ---------- Quality ---------- */
  let step = 0;
  const setStep = (index) => {
    step = index;
    const tier = TIERS[step];
    renderer.setPixelRatio(tier.sharpness);
    shared.detail.value = tier.detail;
    key.shadow.radius = tier.radius;
    if (key.shadow.mapSize.x !== tier.shadow) {
      key.shadow.mapSize.set(tier.shadow, tier.shadow);
      key.shadow.map?.dispose(); // three.js makes a new one at the new size
      key.shadow.map = null;
      key.shadow.mapPass?.dispose();
      key.shadow.mapPass = null;
    }
  };
  setStep(0);

  return {
    key, wall, core, glow, air, rock, carve, printed, shared, setStep, setHaze, TIERS, LAND, NOISE, defines,
    landUniforms: { ...colors, ...maps, clouds: shared.clouds, drift: shared.drift },
    get tier() { return TIERS[step]; },
    get step() { return step; },
    /* Light building up inside, from 0 to 1. */
    setHeat: (heat, power) => {
      shared.heat.value = heat;
      core.material.uniforms.hot.value.copy(cool).lerp(hot, heat);
      glow.color.copy(warm).lerp(hot, heat);
      glow.intensity = power;
    },
    /* Called every frame, once everything is in place. */
    update: (camera, ball) => {
      key.shadow.updateMatrices(key);
      const m = fromLight.copy(key.shadow.matrix).invert().elements;
      const wallZ = place.position.z + wall.position.z * place.scale.z;
      shared.wallDepth.value.set(wallZ - m[14], -m[2], -m[6]).divideScalar(m[10]);
      shared.middle.value.copy(place.position).applyMatrix4(camera.matrixWorldInverse);
      const { eye, sun } = air.material.uniforms;
      ball.worldToLocal(eye.value.copy(camera.position));
      ball.worldToLocal(sun.value.copy(key.position).multiplyScalar(place.scale.x).add(place.position)).normalize();
    },
  };
};
