/* ======================================================================
   SKY — Earth, Moon, Sun, stars and the teaching aids, drawn from the model.
   Lighting is computed, not baked: the same sunlight that makes the phases
   also makes the eclipse shadows (each body hides part of the Sun's disc).
   ====================================================================== */
import * as THREE from 'three';
import { CONFIG, TEXTURES } from './config.js';
import { earthPos, moonPos, orbitRadius, sunAngle, tiltRad, SUN_DIR, eclipseAt } from './model.js';
import { T } from './strings.js';

export const LAYER_AIDS = 5;   // teaching aids: shown in the headset, hidden from the "Seen from Earth" camera
export const LAYER_SKY = 6;    // what the "Seen from Earth" camera may see

/* ---------- textures ---------- */
export async function loadTextures(quality, renderer, onProgress) {
  const set = TEXTURES[quality] || TEXTURES.std;
  const loader = new THREE.TextureLoader();
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const srgb = new Set(['earthDay', 'moonColor', 'stars']);
  const keys = Object.keys(set);
  let done = 0;
  const out = {};
  await Promise.all(keys.map(k => new Promise((res, rej) => {
    loader.load('assets/' + set[k], t => {
      t.colorSpace = srgb.has(k) ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = Math.min(8, aniso);
      t.wrapS = THREE.RepeatWrapping;
      out[k] = t;
      onProgress && onProgress(++done / keys.length);
      res();
    }, undefined, rej);
  })));
  return out;
}

/* ---------- shared GLSL ---------- */
const SUN_HIDDEN = /* glsl */`
  uniform vec3 uSunDir;
  uniform float uSunAng;
  /* How much of the Sun's disc a ball (centre C, radius r) hides, seen from P. */
  float sunHidden(vec3 P, vec3 C, float r) {
    vec3 d = C - P; float dist = length(d);
    if (dist <= r) return 1.0;
    float along = dot(d, uSunDir) / dist;
    if (along <= 0.0) return 0.0;
    float b = acos(clamp(along, -1.0, 1.0));
    float p = asin(clamp(r / dist, 0.0, 1.0));
    float a = uSunAng;
    float t = clamp((a + p - b) / (2.0 * min(a, p)), 0.0, 1.0);
    t = t * t * (3.0 - 2.0 * t);
    return t * min(1.0, (p * p) / (a * a));
  }
`;

/* Sphere vertex shader: world position, normal, and the "east" tangent of a three.js UV sphere. */
const SPHERE_VERT = /* glsl */`
  varying vec2 vUv; varying vec3 vWP; varying vec3 vWN; varying vec3 vWT;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWP = wp.xyz;
    vWN = normalize(mat3(modelMatrix) * normal);
    vec3 t = vec3(position.z, 0.0, -position.x);
    vWT = mat3(modelMatrix) * (length(t) > 1e-6 ? normalize(t) : vec3(1.0, 0.0, 0.0));
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SUN_LIGHT = 'const vec3 SUN_COL = vec3(1.0, 0.965, 0.92) * 2.8;';

function earthMaterial(tex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDay: { value: tex.earthDay }, uAux: { value: tex.earthAux }, uClouds: { value: tex.earthClouds },
      uNormal: { value: tex.earthNormal }, uSunDir: { value: new THREE.Vector3(-1, 0, 0) }, uSunAng: { value: 0.07 },
      uMoonPos: { value: new THREE.Vector3() }, uMoonR: { value: CONFIG.MOON_R }, uCloudShift: { value: 0 },
    },
    vertexShader: SPHERE_VERT,
    fragmentShader: /* glsl */`
      uniform sampler2D uDay, uAux, uClouds, uNormal;
      uniform vec3 uMoonPos; uniform float uMoonR, uCloudShift;
      varying vec2 vUv; varying vec3 vWP; varying vec3 vWN; varying vec3 vWT;
      ${SUN_HIDDEN}
      ${SUN_LIGHT}
      void main() {
        vec3 N = normalize(vWN);
        vec3 Tn = normalize(vWT - N * dot(vWT, N));
        vec3 B = cross(N, Tn);
        vec3 nm = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
        vec3 Ns = normalize(Tn * nm.x + B * nm.y + N * nm.z);
        vec3 V = normalize(cameraPosition - vWP);
        vec3 L = uSunDir;
        float vis = 1.0 - sunHidden(vWP, uMoonPos, uMoonR);       // the Moon's shadow (solar eclipse)
        vec3 day = texture2D(uDay, vUv).rgb;
        vec4 aux = texture2D(uAux, vUv);
        float ocean = aux.r, city = aux.g;
        vec2 cuv = vec2(vUv.x + uCloudShift, vUv.y);
        float cloud = smoothstep(0.05, 0.95, texture2D(uClouds, cuv).r);
        float cshadow = smoothstep(0.05, 0.95, texture2D(uClouds, cuv + vec2(0.0012, 0.0004)).r);
        float NL = dot(N, L);
        float term = smoothstep(-0.06, 0.10, NL);
        vec3 tint = mix(vec3(1.0, 0.55, 0.32), vec3(1.0), smoothstep(0.0, 0.32, NL));   // low sun is redder
        vec3 sun = SUN_COL * tint * vis;
        vec3 surf = day * max(dot(Ns, L), 0.0) * term * sun * (1.0 - 0.45 * cshadow);
        vec3 H = normalize(L + V);
        float glint = pow(max(dot(N, H), 0.0), 160.0) * 2.2 + pow(max(dot(N, H), 0.0), 18.0) * 0.06;
        surf += sun * glint * ocean * term * (1.0 - cloud);
        vec3 cloudCol = vec3(0.96) * max(NL + 0.04, 0.0) * sun;
        vec3 col = mix(surf, cloudCol, cloud * 0.9);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 2.6);
        col += vec3(0.22, 0.46, 1.0) * fres * smoothstep(-0.25, 0.45, NL) * 0.85 * vis;  // blue limb
        float night = 1.0 - smoothstep(-0.14, 0.04, NL);
        col += vec3(1.0, 0.70, 0.34) * pow(city, 1.4) * night * (1.0 - cloud * 0.85) * 1.4;
        col += day * 0.003;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function atmosphereMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uSunDir: { value: new THREE.Vector3(-1, 0, 0) } },
    vertexShader: /* glsl */`
      varying vec3 vWN; varying vec3 vWP;
      void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSunDir; varying vec3 vWN; varying vec3 vWP;
      void main() {
        vec3 N = normalize(vWN), V = normalize(cameraPosition - vWP);
        float rim = pow(clamp(0.72 + dot(N, V), 0.0, 1.0), 5.0);
        float lit = smoothstep(-0.35, 0.4, dot(-N, uSunDir) * -1.0);
        gl_FragColor = vec4(vec3(0.3, 0.55, 1.0) * rim * lit * 1.6, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
}

function moonMaterial(tex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: tex.moonColor }, uNormal: { value: tex.moonNormal },
      uSunDir: { value: new THREE.Vector3(-1, 0, 0) }, uSunAng: { value: 0.07 },
      uEarthPos: { value: new THREE.Vector3() }, uEarthR: { value: CONFIG.EARTH_R }, uEarthshine: { value: 1 },
    },
    vertexShader: SPHERE_VERT,
    fragmentShader: /* glsl */`
      uniform sampler2D uColor, uNormal;
      uniform vec3 uEarthPos; uniform float uEarthR, uEarthshine;
      varying vec2 vUv; varying vec3 vWP; varying vec3 vWN; varying vec3 vWT;
      ${SUN_HIDDEN}
      ${SUN_LIGHT}
      void main() {
        vec3 N = normalize(vWN);
        vec3 Tn = normalize(vWT - N * dot(vWT, N));
        vec3 B = cross(N, Tn);
        vec3 nm = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
        vec3 Ns = normalize(Tn * nm.x + B * nm.y + N * nm.z);
        vec3 V = normalize(cameraPosition - vWP);
        vec3 L = uSunDir;
        vec3 alb = texture2D(uColor, vUv).rgb * 1.15;
        /* Lunar soil is not a matte ball: a Lommel-Seeliger + Lambert blend keeps the full moon
           evenly bright to its edge, and the opposition surge brightens it near full. */
        float mu0 = max(dot(Ns, L), 0.0), mu = max(dot(Ns, V), 0.02);
        float g = acos(clamp(dot(L, V), -1.0, 1.0));
        float brdf = mix(mu0, 2.0 * mu0 / (mu0 + mu), 0.65) * (1.0 + 0.3 * exp(-g / 0.1));
        float term = smoothstep(-0.02, 0.06, dot(N, L));
        float hidden = sunHidden(vWP, uEarthPos, uEarthR);           // Earth's shadow (lunar eclipse)
        vec3 col = alb * SUN_COL * brdf * term * (1.0 - hidden);
        /* In Earth's umbra the Moon is lit only by sunlight bent through Earth's air: deep copper red. */
        col += alb * vec3(0.62, 0.15, 0.05) * 0.16 * smoothstep(0.55, 1.0, hidden) * max(dot(N, L), 0.0);
        /* Earthshine: sunlight reflected off Earth faintly lights the Moon's night side. */
        vec3 toE = normalize(uEarthPos - vWP);
        float earthFull = 0.5 * (1.0 + dot(uSunDir, -toE));
        col += alb * vec3(0.45, 0.55, 0.75) * 0.018 * earthFull * max(dot(Ns, toE), 0.0) * uEarthshine;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function sunMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCore: { value: 0.16 } },
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uCore; varying vec2 vUv;
      void main() {
        float r = length(vUv) / uCore;              // 1.0 at the Sun's edge
        float a = atan(vUv.y, vUv.x);
        vec3 col = vec3(0.0);
        if (r < 1.0) {
          float mu = sqrt(1.0 - r * r);
          col = vec3(1.0, 0.93, 0.80) * (0.45 + 0.55 * mu) * 26.0;   // limb darkening
        }
        float glow = exp(-(r - 1.0) * 1.3) * 0.9 + exp(-(r - 1.0) * 0.25) * 0.12;
        float rays = 0.5 + 0.5 * sin(a * 12.0 + uTime * 0.2) * sin(a * 7.0 - uTime * 0.13);
        if (r >= 1.0) col = vec3(1.0, 0.78, 0.45) * glow * (0.75 + 0.5 * rays);
        float edge = smoothstep(1.0, 0.8, length(vUv));
        gl_FragColor = vec4(col * edge, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
}

function aidConeMaterial(color, strength) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uK: { value: strength } },
    vertexShader: /* glsl */`varying vec3 vWN; varying vec3 vWP;
      void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWP = wp.xyz; vWN = normalize(mat3(modelMatrix)*normal);
        gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */`uniform vec3 uColor; uniform float uK; varying vec3 vWN; varying vec3 vWP;
      void main(){ vec3 V = normalize(cameraPosition - vWP); float f = 1.0 - abs(dot(normalize(vWN), V));
        gl_FragColor = vec4(uColor * (0.15 + pow(f, 2.5)) * uK, 1.0); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}

/* A text label drawn on a canvas, always facing the viewer. */
export function makeLabel(text, opts = {}) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
  const s = new THREE.Sprite(mat);
  const h = opts.height || 0.05;
  s.scale.set(h * 4, h, 1);
  s.userData.set = (t, color) => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    g.font = '700 64px system-ui, "Segoe UI", "Noto Naskh Arabic", Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,0.75)';
    g.strokeText(t, 256, 66);
    g.fillStyle = color || opts.color || '#e8eef8';
    g.fillText(t, 256, 66);
    tex.needsUpdate = true;
  };
  s.userData.set(text);
  s.renderOrder = 10;
  return s;
}

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,240,200,0.6)'); gr.addColorStop(1, 'rgba(255,220,150,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------- build ---------- */
export function createSky(scene, tex) {
  const both = o => { o.layers.enable(LAYER_SKY); return o; };
  const aid = o => { o.layers.set(LAYER_AIDS); return o; };
  const v3 = new THREE.Vector3();

  // stars: NASA Deep Star Maps 2020
  const stars = both(new THREE.Mesh(new THREE.SphereGeometry(450, 64, 32),
    new THREE.MeshBasicMaterial({ map: tex.stars, side: THREE.BackSide, depthWrite: false, toneMapped: false, color: 0xb8b8b8 })));
  stars.rotation.set(0.35, 1.1, 0.4);
  stars.renderOrder = -10;
  scene.add(stars);

  // Earth: tilted axis, slow decorative spin
  const earth = new THREE.Group(); scene.add(earth);
  const axis = new THREE.Group(); axis.rotation.x = CONFIG.EARTH_AXIS * Math.PI / 180; earth.add(axis);
  const earthMat = earthMaterial(tex);
  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(CONFIG.EARTH_R, 160, 80), earthMat);
  earthMesh.name = 'Earth';
  axis.add(earthMesh);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(CONFIG.EARTH_R * 1.045, 96, 48), atmosphereMaterial());
  earth.add(atmo);

  // Moon: tidally locked, near side (texture centre) faces Earth
  const moonMat = moonMaterial(tex);
  const moon = both(new THREE.Mesh(new THREE.SphereGeometry(CONFIG.MOON_R, 128, 64), moonMat));
  moon.name = 'Moon';
  scene.add(moon);

  // Sun: a glowing billboard far off on the -X side
  const sunMat = sunMaterial();
  const sun = both(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sunMat));
  sun.renderOrder = -5;
  scene.add(sun);

  // orbit ring + eight phase stops
  const ringTilt = aid(new THREE.Group()); scene.add(ringTilt);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x8fb6e6, transparent: true, opacity: 0.55, depthWrite: false });
  const ring = aid(new THREE.Mesh(new THREE.TorusGeometry(1, 0.0028, 6, 256), ringMat));
  ring.rotation.x = Math.PI / 2; ringTilt.add(ring);
  const stops = [];
  for (let i = 0; i < 8; i++) {
    const m = aid(new THREE.Mesh(new THREE.SphereGeometry(0.012, 16, 8), new THREE.MeshBasicMaterial({ color: 0x223048 })));
    scene.add(m); stops.push(m);
  }

  // "lit half" rings around the Moon: gold = day/night line, cyan = the edge of the half facing Earth
  const halfGeo = new THREE.TorusGeometry(CONFIG.MOON_R * 1.07, 0.0018, 8, 96);
  const goldRing = aid(new THREE.Mesh(halfGeo, new THREE.MeshBasicMaterial({ color: 0xffc94a, toneMapped: false })));
  const cyanRing = aid(new THREE.Mesh(halfGeo, new THREE.MeshBasicMaterial({ color: 0x45d0ff, toneMapped: false })));
  scene.add(goldRing, cyanRing);

  // shadow cones (umbra = full shadow, penumbra = part shadow), pointing away from the Sun
  const cone = (col, k) => aid(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true), aidConeMaterial(col, k)));
  const eUmbra = cone(0x4a7dff, 0.55), ePen = cone(0x2a3f80, 0.35), mUmbra = cone(0xffb347, 0.6), mPen = cone(0x7a5222, 0.35);
  scene.add(eUmbra, ePen, mUmbra, mPen);

  // sunlight: drifting motes that stop inside a shadow
  const NP = 1100;
  const pPos = new Float32Array(NP * 3), pSeed = new Float32Array(NP * 3);
  for (let i = 0; i < NP; i++) { pSeed[i * 3] = Math.random(); pSeed[i * 3 + 1] = Math.random() * 2 - 1; pSeed[i * 3 + 2] = Math.random() * 2 - 1; }
  const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const motes = aid(new THREE.Points(pGeo, new THREE.PointsMaterial({ map: dotTexture(), size: 0.022, color: 0xffd76a,
    transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
  motes.frustumCulled = false;
  scene.add(motes);

  // labels
  const labels = {
    sun: aid(makeLabel(T('sunL'), { color: '#ffd76a', height: 1.2 })),
    earth: aid(makeLabel(T('earthL'), { color: '#8fd0ff', height: 0.05 })),
    moon: aid(makeLabel(T('moonL'), { height: 0.04 })),
    scale: aid(makeLabel(T('notScale'), { color: '#9fb2cc', height: 0.032 })),
    ecl: aid(makeLabel('', { color: '#ffd76a', height: 0.07 })),
  };
  Object.values(labels).forEach(l => scene.add(l));

  let time = 0, spin = 0, cloudShift = 0;
  const q = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1);

  function relabel() {
    labels.sun.userData.set(T('sunL'), '#ffd76a');
    labels.earth.userData.set(T('earthL'), '#8fd0ff');
    labels.moon.userData.set(T('moonL'));
  }

  function placeCone(m, base, rBase, rTip, len) {
    // CylinderGeometry: radiusTop at +Y. Lay it along +X, starting at the body.
    m.geometry.dispose();
    m.geometry = new THREE.CylinderGeometry(Math.max(rTip, 0.0005), rBase, len, 64, 1, true);
    m.rotation.set(0, 0, -Math.PI / 2);
    m.position.set(base.x + len / 2, base.y, base.z);
  }
  let coneKey = '';

  function update(S, dt, viewer) {
    time += dt;
    const E = earthPos(S), M = moonPos(S), R = orbitRadius(S), a = sunAngle(S);
    const sunDir = new THREE.Vector3(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z);

    // Earth
    earth.position.set(E.x, E.y, E.z);
    spin += dt * Math.PI * 2 / CONFIG.EARTH_SPIN_S;
    earthMesh.rotation.y = spin;
    cloudShift += dt * 0.0016;
    const earthShow = 1 - S.kEarth;
    earth.visible = earthShow > 0.02;
    earth.scale.setScalar(Math.max(0.001, earthShow));
    Object.assign(earthMat.uniforms, {});
    earthMat.uniforms.uMoonPos.value.set(M.x, M.y, M.z);
    earthMat.uniforms.uSunAng.value = a;
    earthMat.uniforms.uCloudShift.value = cloudShift;

    // Moon, near side towards Earth (one spin per orbit)
    moon.position.set(M.x, M.y, M.z);
    moon.rotation.set(0, Math.atan2(-(E.z - M.z), E.x - M.x), 0);
    moonMat.uniforms.uEarthPos.value.set(E.x, E.y, E.z);
    moonMat.uniforms.uSunAng.value = a;
    moonMat.uniforms.uEarthR.value = CONFIG.EARTH_R * earthShow + 1e-4;

    // Sun: billboard, sized to the apparent radius in use
    const sunPos = v3.set(E.x - CONFIG.SUN_DIST, E.y, E.z);
    sun.position.copy(sunPos);
    const coreFrac = 0.16;
    const sunR = CONFIG.SUN_DIST * Math.tan(a);
    sun.scale.setScalar(2 * sunR / coreFrac);
    if (viewer) sun.quaternion.copy(viewer.quaternion);
    sunMat.uniforms.uTime.value = time;
    labels.sun.position.set(sunPos.x, sunPos.y - sunR - 2.2, sunPos.z);
    labels.sun.scale.set(4.8, 1.2, 1);

    // orbit ring + stops
    ringTilt.position.set(E.x, E.y, E.z);
    ringTilt.rotation.set(0, 0, -tiltRad(S));
    ring.scale.setScalar(R);
    ringMat.opacity = 0.55;
    const unlocked = S.mode === 'earth' ? S.earthUnlocked : S.unlocked;
    stops.forEach((m, i) => {
      const p = moonPos(S, i * Math.PI / 4);
      m.position.set(p.x, p.y, p.z);
      m.scale.setScalar(1 + S.kReal * 5);
      m.material.color.set(unlocked[i] ? 0xffd76a : 0x2a3a58);
    });

    // lit-half rings
    goldRing.visible = cyanRing.visible = S.halves;
    if (S.halves) {
      goldRing.position.copy(moon.position);
      goldRing.quaternion.copy(q.setFromUnitVectors(zAxis, sunDir));
      const toE = new THREE.Vector3(E.x - M.x, E.y - M.y, E.z - M.z).normalize();
      cyanRing.position.copy(moon.position);
      cyanRing.quaternion.copy(q.setFromUnitVectors(zAxis, toE));
      const k = 1 + S.kReal * 3;
      goldRing.scale.setScalar(k); cyanRing.scale.setScalar(k);
    }

    // shadow cones: umbra length = radius / tan(sun radius)
    const showCones = S.shadows;
    [eUmbra, ePen, mUmbra, mPen].forEach(c => { c.visible = showCones; });
    if (showCones) {
      const key = [E.x, E.y, E.z, M.x, M.y, M.z, a, earthShow].map(v => v.toFixed(3)).join();
      if (key !== coneKey) {
        coneKey = key;
        const ta = Math.tan(a);
        const Re = CONFIG.EARTH_R * earthShow + 1e-4, Rm = CONFIG.MOON_R;
        const reach = R * 1.35 + 0.5;
        placeCone(eUmbra, E, Re, Math.max(0, Re - reach * ta), Math.min(reach, Re / ta));
        placeCone(ePen, E, Re, Re + reach * ta, reach);
        const mReach = Math.max(0.2, R * 1.15);
        placeCone(mUmbra, M, Rm, Math.max(0, Rm - mReach * ta), Math.min(mReach, Rm / ta));
        placeCone(mPen, M, Rm, Rm + mReach * ta, mReach);
      }
    }

    // sunlight motes: flow +X, vanish inside the shadow behind Earth or Moon
    motes.visible = S.sunlight;
    if (S.sunlight) {
      const span = R * 2.6 + 1.2, half = R * 1.25 + 0.4, hy = 0.35 + R * 0.25;
      const x0 = E.x - span / 2;
      for (let i = 0; i < NP; i++) {
        const u = (pSeed[i * 3] + time * 0.09 * (0.8 + 0.4 * ((i * 7919) % 13) / 13)) % 1;
        let x = x0 + u * span, y = E.y + pSeed[i * 3 + 1] * hy, z = E.z + pSeed[i * 3 + 2] * half;
        const inShadow = (cx, cy, cz, r) => x > cx && Math.hypot(y - cy, z - cz) < r;
        if (inShadow(E.x, E.y, E.z, CONFIG.EARTH_R * earthShow) || inShadow(M.x, M.y, M.z, CONFIG.MOON_R)) y = 9999;
        pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
      }
      pGeo.attributes.position.needsUpdate = true;
      motes.material.size = 0.02 + S.kReal * 0.06;
    }

    // labels
    labels.earth.visible = earthShow > 0.5;
    labels.earth.position.set(E.x, E.y - CONFIG.EARTH_R - 0.06, E.z);
    labels.scale.visible = earthShow > 0.5;
    labels.scale.userData.set(S.kReal > 0.5 ? T('realLabel') : T('notScale'), '#9fb2cc');
    labels.scale.position.set(E.x, E.y - CONFIG.EARTH_R - 0.105, E.z);
    const lk = 1 + S.kReal * 6;
    labels.moon.position.set(M.x, M.y + CONFIG.MOON_R * lk + 0.04 * lk, M.z);
    labels.moon.scale.set(0.16 * lk, 0.04 * lk, 1);
    const ecl = eclipseAt(S);
    labels.ecl.visible = ecl.kind !== 'none';
    if (labels.ecl.visible) {
      labels.ecl.userData.set(T(ecl.kind === 'solar' ? 'eclSolar' : 'eclLunar'), ecl.kind === 'solar' ? '#ffd76a' : '#ff9278');
      labels.ecl.position.set(E.x, E.y + CONFIG.EARTH_R + 0.22, E.z);
    }
  }

  return { update, relabel, moon, earth, earthMesh, sun, stars, stops, materials: { earthMat, moonMat } };
}

/* "Seen from Earth": a camera on Earth's surface that looks at the Moon. */
export function createEarthCamera() {
  const cam = new THREE.PerspectiveCamera(10, 1, 0.005, 1000);
  cam.layers.set(LAYER_SKY);
  return cam;
}

export function aimEarthCamera(cam, S) {
  const E = earthPos(S), M = moonPos(S);
  const d = new THREE.Vector3(M.x - E.x, M.y - E.y, M.z - E.z);
  const dist = d.length();
  d.normalize();
  cam.position.set(E.x + d.x * CONFIG.EARTH_R * 1.01, E.y + d.y * CONFIG.EARTH_R * 1.01, E.z + d.z * CONFIG.EARTH_R * 1.01);
  cam.up.set(0, 1, 0);
  cam.lookAt(M.x, M.y, M.z);
  const view = dist - CONFIG.EARTH_R;
  cam.fov = 2 * Math.atan((CONFIG.MOON_R * 1.55) / view) * 180 / Math.PI;
  cam.updateProjectionMatrix();
}
