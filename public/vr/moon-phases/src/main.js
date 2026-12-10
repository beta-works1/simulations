/* ======================================================================
   MOON PHASES & ECLIPSES — VR LAB (WebXR, three.js)
   PCTB / SNC Class 8 General Science — Earth and Space

   The 3D deck comes from Blender (vr/moon-phases/blender). Earth, Moon, Sun
   and stars use NASA public-domain maps. Same science and tasks as the 2D lab
   (public/final-sims/12-moon-phases-eclipses.html), rebuilt for a headset:
     - Orbit view: walk round the Earth, grab the Moon, watch the phase.
     - Be the Earth: stand in the middle, hold the Moon at arm's length, turn.
     - Eclipses: pull the tilt lever and see when the shadows land or miss.
   Sections: SETUP → SCENE → UI → INTERACTION → GUIDE → LOOP
   ====================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CONFIG, defaultQuality, DEG } from './config.js';
import { T, setLang, getLang } from './strings.js';
import * as M from './model.js';
import { loadTextures, createSky, createEarthCamera, aimEarthCamera, LAYER_AIDS } from './sky.js';
import { CanvasPanel, drawConsole, drawTask, drawCaption, drawQuiz, newQuiz, answerQuiz, QUESTIONS } from './ui.js';
import { Input } from './interact.js';

/* ---------------------------------------------------------------- SETUP */
const params = new URLSearchParams(location.search);
let quality = params.get('q') === 'high' || params.get('q') === 'std' ? params.get('q') : defaultQuality();
if (params.get('lang') === 'ur') setLang('ur');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
document.getElementById('app').appendChild(renderer.domElement);
if (renderer.capabilities.maxTextureSize < 8192) quality = 'std';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.22;

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.02, 1200);
camera.layers.enable(LAYER_AIDS);
camera.position.set(0, 1.6, 0);
const rig = new THREE.Group();
rig.position.set(0, 0, CONFIG.STATION_R);
rig.add(camera);
scene.add(rig);

// sunlight for the deck (the Earth and Moon compute their own light)
const sunLight = new THREE.DirectionalLight(0xfff4e8, 2.6);
sunLight.position.set(-10, 1.25, 0);
scene.add(sunLight, sunLight.target);
scene.add(new THREE.HemisphereLight(0x8fa3c8, 0x0b0d12, 0.45));

let S = M.initialState();
const G = { i: 0, done: false };
let Q = newQuiz();
let quizOpen = false;

const ui = {
  overlay: document.getElementById('overlay'), bar: document.getElementById('bar'), status: document.getElementById('status'),
  vrBtn: document.getElementById('vrBtn'), deskBtn: document.getElementById('deskBtn'), qual: document.getElementById('quality'),
  langBtn: document.getElementById('langBtn'),
};

/* ---------------------------------------------------------------- SCENE */
const N = {};          // named deck nodes
let sky, earthCam, earthRT, deck;

async function load() {
  applyOverlayText();
  ui.qual.value = quality;
  const texP = loadTextures(quality, renderer, f => { ui.bar.style.width = Math.round(f * 85) + '%'; });
  const gltfP = new GLTFLoader().loadAsync('assets/deck.glb');
  const [tex, gltf] = await Promise.all([texP, gltfP]);
  ui.bar.style.width = '95%';

  deck = gltf.scene;
  scene.add(deck);
  deck.traverse(o => {
    if (o.name) N[o.name] = o;
    if (o.isMesh && o.material) {
      if (o.material.transparent) o.renderOrder = 2;
      o.material.envMapIntensity = 1;
    }
  });

  sky = createSky(scene, tex);
  earthCam = createEarthCamera();
  const rtSize = quality === 'high' ? 768 : 512;
  earthRT = new THREE.WebGLRenderTarget(rtSize, rtSize, { type: THREE.HalfFloatType, samples: 4 });

  buildMonitor();
  buildPanels();
  buildProxies();
  M.selfCheck();
  ui.bar.style.width = '100%';
  ui.status.textContent = '';
  ui.deskBtn.disabled = false;
  ui.vrBtn.disabled = !vrSupported;
  renderer.setAnimationLoop(frame);
}

/* The "Seen from Earth" screen shows a live camera on Earth's surface. */
let screenPlane, captionPanel;
function buildMonitor() {
  const screen = N.Screen;
  screen.material = new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.3 });
  screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.405, 0.405), new THREE.MeshBasicMaterial({ map: earthRT.texture }));
  screenPlane.position.set(0, 0, 0.0225);   // just in front of the glass (Screen mesh spans z 0.017–0.021)
  screen.add(screenPlane);
  captionPanel = new CanvasPanel('caption', 0.46, 0.11, 640, 152);
  captionPanel.mesh.position.set(0, 0.30, 0.02);   // above the frame, clear of the hover glow below
  N.Monitor.add(captionPanel.mesh);
}

/* ---------------------------------------------------------------- UI */
let consolePanel, taskPanel, quizPanel;
function buildPanels() {
  consolePanel = new CanvasPanel('console', 0.40, 0.30, 1024, 768);
  consolePanel.mesh.rotation.x = -Math.PI / 2;   // lie on the desk, text running up the slope
  consolePanel.mesh.position.y = 0.004;
  N.Panel_Anchor.add(consolePanel.mesh);

  taskPanel = new CanvasPanel('task', 0.78, 0.20, 1248, 320);
  scene.add(taskPanel.mesh);
  quizPanel = new CanvasPanel('quiz', 1.0, 0.78, 1200, 936);
  quizPanel.mesh.visible = false;
  scene.add(quizPanel.mesh);
  for (const hp of [taskPanel, quizPanel]) { hp.mesh.material.depthTest = false; hp.mesh.renderOrder = 40; }   // HUD cards never hide behind props
}

function info() {
  const i = M.phaseIndex(S.theta), e = M.eclipseAt(S);
  const spd = S.speed === CONFIG.SLOW ? 'slow' : S.speed === CONFIG.FAST ? 'fast' : 'normal';
  return {
    phaseName: T('ph' + i), day: M.dayNow(S).toFixed(1), lit: Math.round(M.litFraction(S) * 100) + '%',
    eclKind: e.kind, eclText: e.kind === 'solar' ? T('eclSolar') : e.kind === 'lunar' ? T('eclLunar')
      : (M.angDiff(S.theta, 0) < 0.12 || M.angDiff(S.theta, Math.PI) < 0.12) ? T('eclMiss') : T('eclNone'),
    tilt: S.tilt.toFixed(1) + '°', speedId: spd, narr: narration(e.kind),
  };
}

function narration(ecl) {
  if (S.realScale && S.kReal > 0.5) return T('nReal');
  if (S.mode === 'eclipse') {
    if (ecl === 'solar') return T('nSolar');
    if (ecl === 'lunar') return T('nLunar');
    if (M.angDiff(S.theta, 0) < 0.12 || M.angDiff(S.theta, Math.PI) < 0.12) return T('nMiss');
    if (S.tilt > 1) return T('nTilt');
  }
  if (S.mode === 'earth') return T('nEarth');
  const i = M.phaseIndex(S.theta);
  return i === 0 ? T('nNew') : i === 2 ? T('nFirst') : i === 4 ? T('nFull') : i === 6 ? T('nLast') : (i === 3 || i === 5) ? T('nGibbous') : T('nCrescent');
}

let uiKey = '';
function redrawPanels(force) {
  const inf = info();
  const key = JSON.stringify([inf, S.mode, S.running, S.halves, S.shadows, S.sunlight, S.realScale, getLang(), consolePanel.hover]);
  if (force || key !== uiKey || consolePanel.dirty) { uiKey = key; drawConsole(consolePanel, S, inf); drawCaption(captionPanel, inf); }
  if (force || taskPanel.dirty) drawTask(taskPanel, G, TASKS.length);
  if (quizOpen && (force || quizPanel.dirty)) drawQuiz(quizPanel, Q);
}

function onButton(id) {
  sound(660, 0.04);
  if (id.startsWith('mode:')) setMode(id.slice(5), true);
  else if (id === 'play') { S.running = !S.running; if (S.running) S.target = null; }
  else if (id.startsWith('spd:')) { const v = id.slice(4); S.speed = v === 'slow' ? CONFIG.SLOW : v === 'fast' ? CONFIG.FAST : 1; }
  else if (id.startsWith('tog:')) { const k = id.slice(4); S[k] = !S[k]; }
  else if (id === 'reset') resetLab();
  else if (id === 'quiz') openQuiz();
  else if (id === 'lang') { setLang(getLang() === 'en' ? 'ur' : 'en'); sky.relabel(); applyOverlayText(); }
  else if (id === 'guide') guideButton();
  else if (id === 'quiz:close') closeQuiz();
  else if (id === 'quiz:again') { Q = newQuiz(); }
  else if (id === 'quiz:next') { Q.i++; }
  else if (id.startsWith('quiz:opt')) { answerQuiz(Q, Number(id.slice(8))); sound(Q.picked[Q.i] === QUESTIONS[Q.i].ans ? 880 : 220, 0.12); }
  consolePanel.dirty = taskPanel.dirty = quizPanel.dirty = true;
  redrawPanels(true);
}

function openQuiz() {
  quizOpen = true; quizPanel.mesh.visible = true; quizPanel.dirty = true;
  placeInFront(quizPanel.mesh, 1.25, -0.05);
}
function closeQuiz() { quizOpen = false; quizPanel.mesh.visible = false; }

function headPose() {
  const p = new THREE.Vector3(), q = new THREE.Quaternion();
  camera.getWorldPosition(p); camera.getWorldQuaternion(q);
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q); f.y = 0;
  if (f.lengthSq() < 1e-6) f.set(0, 0, -1);
  f.normalize();
  return { p, q, f };
}
function placeInFront(mesh, dist, dy) {
  const h = headPose();
  mesh.position.copy(h.p).addScaledVector(h.f, dist); mesh.position.y = h.p.y + dy;
  mesh.lookAt(h.p.x, mesh.position.y, h.p.z);
}

/* The task card lazily follows your gaze, a little below eye level. */
function followTask(dt) {
  const h = headPose();
  const want = h.p.clone().addScaledVector(h.f, 1.15); want.y = h.p.y - 0.42;
  const cur = taskPanel.mesh.position;
  const toCard = cur.clone().sub(h.p); toCard.y = 0; toCard.normalize();
  const off = Math.acos(THREE.MathUtils.clamp(toCard.dot(h.f), -1, 1));
  if (!taskPanel.mesh.userData.placed || off > 0.6 || cur.distanceTo(want) > 1.2) taskPanel.mesh.userData.moving = true;
  if (taskPanel.mesh.userData.moving) {
    cur.lerp(want, 1 - Math.exp(-dt * (taskPanel.mesh.userData.placed ? 4 : 60)));
    if (cur.distanceTo(want) < 0.02) taskPanel.mesh.userData.moving = false;
    taskPanel.mesh.userData.placed = true;
  }
  taskPanel.mesh.lookAt(h.p.x, cur.y + 0.15, h.p.z);
  taskPanel.mesh.visible = !quizOpen;
}

/* ---------------------------------------------------------------- MODES */
function setMode(m, fromPanel) {
  if (m === S.mode) return;
  const was = S.mode;
  S.mode = m;
  if (m === 'earth') {
    const h = headPose();
    S.earthCentre = { x: 0, y: S.eyeY, z: 0 };
    if (fromPanel) input.teleportTo(new THREE.Vector3(0, 0, 0));
    S.held = false;
  } else if (was === 'earth' && fromPanel) {
    input.teleportTo(new THREE.Vector3(0, 0, CONFIG.STATION_R));
  }
  consolePanel.dirty = true;
}

/* The console glides to wherever you stand: on the ring, or in the middle. */
const consoleGoal = { pos: new THREE.Vector3(0, 0, CONFIG.STATION_R), yaw: 0 };
function updateConsoleGoal() {
  const h = headPose();
  if (S.mode === 'earth') {
    consoleGoal.pos.set(h.p.x, 0, h.p.z);
    consoleGoal.yaw = Math.atan2(-h.f.x, -h.f.z);
  } else {
    const a = Math.atan2(h.p.x, h.p.z);
    consoleGoal.pos.set(Math.sin(a) * CONFIG.STATION_R, 0, Math.cos(a) * CONFIG.STATION_R);
    consoleGoal.yaw = a;
  }
}
function moveConsole(dt) {
  const r = N.Console_Rig; if (!r) return;
  const k = 1 - Math.exp(-dt * 3);
  r.position.lerp(consoleGoal.pos, k);
  let d = consoleGoal.yaw - r.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
  r.rotation.y += d * k;
  N.Monitor.visible = S.kEarth < 0.5;
  r.position.y = 0.02 * Math.sin(clock.elapsedTime * 1.3);   // gentle hover
}

function resetLab() {
  const keep = { mode: S.mode, seen: S.seen, earthCentre: S.earthCentre, eyeY: S.eyeY, kEarth: S.kEarth, kEclipse: S.kEclipse };
  S = M.initialState();
  Object.assign(S, keep);
  S.unlocked = Array(8).fill(false); S.earthUnlocked = Array(8).fill(false);
}

/* ---------------------------------------------------------------- INTERACTION */
const proxies = [];
function buildProxies() {
  const inv = new THREE.MeshBasicMaterial({ visible: false });
  // dial and lever: bigger invisible handles that are easy to hit
  const dialHit = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 24), inv);
  dialHit.position.y = 0.03; N.Dial_Knob.add(dialHit);
  const leverHit = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), inv);
  leverHit.position.y = 0.12; N.Lever_Pivot.add(leverHit);
  proxies.push({ object: dialHit, type: 'dial' }, { object: leverHit, type: 'lever' });
  // teleport pads (and the middle of the glass floor: "be the Earth")
  for (const name of ['Station_Start', 'Station_East', 'Station_North', 'Station_West', 'Station_Earth']) {
    const st = N[name]; if (!st) continue;
    const r = name === 'Station_Earth' ? 0.55 : 0.34;
    const pad = new THREE.Mesh(new THREE.CircleGeometry(r, 32), inv);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(st.position.x, 0.02, st.position.z);
    scene.add(pad);
    proxies.push({ object: pad, type: 'pad', id: name });
  }
}

function targets() {
  const t = [
    { object: consolePanel.mesh, type: 'panel' },
    { object: sky.moon, type: 'moon' },
    ...proxies,
  ];
  if (taskPanel.mesh.visible) t.unshift({ object: taskPanel.mesh, type: 'panel' });
  if (quizOpen) t.unshift({ object: quizPanel.mesh, type: 'panel' });
  if (N.Monitor.visible) t.push({ object: captionPanel.mesh, type: 'deco' });
  return t;
}

function grabbables() {
  const g = [];
  const mp = sky.moon.getWorldPosition(new THREE.Vector3());
  g.push({ type: 'moon', pos: mp, radius: CONFIG.MOON_R });
  g.push({ type: 'dial', pos: N.Dial_Knob.getWorldPosition(new THREE.Vector3()), radius: 0.065 });
  g.push({ type: 'lever', pos: N.Lever_Pivot.localToWorld(new THREE.Vector3(0, 0.12, 0)), radius: 0.025 });
  return g;
}

const drag = { dialAngle: null, dialTotal: 0, day: 0, leverPhi: -35 * DEG };

function press(p, hit) {
  ensureAudio();
  if (hit.type === 'panel') {
    const panel = hit.object.userData.panel;
    const b = hit.uv && panel.hit(hit.uv);
    if (b) onButton(b.id);
    return 'done';
  }
  if (hit.type === 'pad') { input.teleportTo(N[hit.id].position.clone().setY(0)); sound(520, 0.05); return 'done'; }
  if (hit.type === 'moon') { S.held = true; S.running = false; S.target = null; S.heldTheta = S.theta; return 'grab'; }
  if (hit.type === 'dial') { drag.dialAngle = null; drag.day = Math.floor(M.dayNow(S)); S.running = false; return 'grab'; }
  if (hit.type === 'lever') { return 'grab'; }
  return 'done';
}

/* where a pointer is, as a point: the hand for direct grabs, else the ray meeting a plane */
function pointerOnPlane(p, planePoint, planeNormal) {
  if (p.grab && p.grab.direct) return p.grabPoint.clone();
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(planeNormal, planePoint);
  const ray = new THREE.Ray(p.origin, p.dir);
  const out = new THREE.Vector3();
  return ray.intersectPlane(plane, out) ? out : null;
}

function grabMove(p) {
  const type = p.grab.type;
  if (type === 'moon') {
    const E = M.earthPos(S), i = M.tiltRad(S);
    const n = new THREE.Vector3(Math.sin(i), Math.cos(i), 0);     // orbit plane normal (tipped about Z)
    const Ev = new THREE.Vector3(E.x, E.y, E.z), R = M.orbitRadius(S);
    // the hand itself (direct grab), or the point along the ray nearest the orbit ring
    let pt;
    if (p.grab.direct) pt = p.grabPoint.clone();
    else {
      let best = Infinity; const q = new THREE.Vector3();
      for (let t = 0.1; t < 8; t += 0.02) {
        q.copy(p.origin).addScaledVector(p.dir, t).sub(Ev);
        const h = q.dot(n), inPlane = q.clone().addScaledVector(n, -h);
        const d = Math.hypot(inPlane.length() - R, h);
        if (d < best) { best = d; pt = q.clone().add(Ev); }
      }
    }
    const rel = pt.sub(Ev);
    const xf = rel.x * Math.cos(i) - rel.y * Math.sin(i);       // undo the tilt
    const th = Math.atan2(rel.z, -xf);
    S.heldTheta = M.wrap(th);
  } else if (type === 'dial') {
    const dial = N.Dial_Knob;
    const c = dial.getWorldPosition(new THREE.Vector3());
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(dial.parent.getWorldQuaternion(new THREE.Quaternion()));
    const pt = pointerOnPlane(p, c, up); if (!pt) return;
    const local = dial.parent.worldToLocal(pt.clone()).sub(dial.position);
    const ang = Math.atan2(local.x, local.z);
    if (drag.dialAngle !== null) {
      let d = ang - drag.dialAngle; d = Math.atan2(Math.sin(d), Math.cos(d));
      drag.dialTotal += d;
      dial.rotation.y = drag.dialTotal;
      M.advanceTheta(S, -d * 0.25, true);     // one full turn of the dial = a quarter of a month
      const day = Math.floor(M.dayNow(S));
      if (day !== drag.day) { drag.day = day; input.buzz(p, 0.25, 12); sound(1200, 0.015, 0.03); }
    }
    drag.dialAngle = ang;
  } else if (type === 'lever') {
    const lever = N.Lever_Pivot, par = lever.parent;
    let local;
    if (p.grab.direct) local = par.worldToLocal(p.grabPoint.clone()).sub(lever.position);
    else {
      const nrm = new THREE.Vector3(1, 0, 0).applyQuaternion(par.getWorldQuaternion(new THREE.Quaternion()));
      const pt = pointerOnPlane(p, lever.getWorldPosition(new THREE.Vector3()), nrm); if (!pt) return;
      local = par.worldToLocal(pt).sub(lever.position);
    }
    const phi = THREE.MathUtils.clamp(Math.atan2(-local.z, local.y), -35 * DEG, 35 * DEG);
    drag.leverPhi = phi;
    const tilt = (phi + 35 * DEG) / (70 * DEG) * CONFIG.TILT_MAX;
    if (Math.round(tilt) !== Math.round(S.tilt)) input.buzz(p, 0.15, 8);
    S.tilt = tilt;
    if (S.mode !== 'eclipse') setMode('eclipse', false);
  }
}

function release(p) {
  if (p.grab && p.grab.type === 'moon') { S.held = false; if (S.heldTheta !== undefined) S.target = S.heldTheta; }   // finish the glide to where it was let go
}

function onTeleport(pt, walking) {
  const inMiddle = Math.hypot(pt.x, pt.z) < 0.75;
  if (inMiddle && S.mode !== 'earth') setMode('earth', false);
  else if (!inMiddle && S.mode === 'earth') setMode('orbit', false);
}

const input = new Input(renderer, camera, rig, scene, {
  targets, grabbables, press, grabMove, release,
  teleport: onTeleport,
  turned: () => {},
  scrub: (amt) => { S.running = false; S.target = null; M.advanceTheta(S, amt, true); },
  buttonA: () => { S.running = !S.running; if (S.running) S.target = null; consolePanel.dirty = true; },
});

/* ---------------------------------------------------------------- GUIDE */
const TASKS = [
  { check: () => S.seen.newMoon, start() { S.seen.newMoon = false; },
    show() { setMode('orbit', true); S.running = false; S.target = 0; S.studentMoved = true; S.seen.newMoon = true; } },
  { check: () => S.seen.fullMoon, start() { S.seen.fullMoon = false; S.studentMoved = false; },
    show() { setMode('orbit', true); S.running = false; S.target = Math.PI; S.studentMoved = true; S.seen.fullMoon = true; } },
  { check: () => S.seen.cycle, start() { S.seen.cycle = false; S.earthUnlocked = Array(8).fill(false); },
    show() { setMode('earth', true); S.earthUnlocked = Array(8).fill(true); S.seen.cycle = true; } },
  { check: () => S.seen.solar && S.seen.lunar, start() { S.seen.solar = S.seen.lunar = false; },
    show() { setMode('eclipse', true); S.tilt = 0; setLever(0); S.running = false; S.target = 0; S.seen.solar = S.seen.lunar = true; } },
  { check: () => S.seen.tiltUp && S.seen.missNew && S.seen.missFull, start() { S.seen.tiltUp = S.seen.missNew = S.seen.missFull = false; },
    show() { setMode('eclipse', true); S.tilt = CONFIG.TILT_MAX; setLever(CONFIG.TILT_MAX); S.running = false; S.target = 0;
      S.seen.tiltUp = S.seen.missNew = S.seen.missFull = true; } },
];
function setLever(tilt) { drag.leverPhi = (tilt / CONFIG.TILT_MAX) * 70 * DEG - 35 * DEG; }
function guideButton() {
  if (G.done) { G.i++; G.done = false; if (G.i < TASKS.length) TASKS[G.i].start(); }
  else if (G.i < TASKS.length) TASKS[G.i].show();
  taskPanel.dirty = true;
}
function checkGuide() {
  if (!G.done && G.i < TASKS.length && TASKS[G.i].check()) {
    G.done = true; taskPanel.dirty = true;
    sound(784, 0.08); setTimeout(() => sound(1046, 0.12), 90);
    input.pointers.forEach(p => input.buzz(p, 0.6, 60));
  }
}

/* ---------------------------------------------------------------- SOUND (made here, no files) */
let actx = null;
function ensureAudio() { if (!actx) { try { actx = new AudioContext(); } catch { actx = null; } } }
function sound(freq, dur, vol = 0.06) {
  if (!actx) return;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
  o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + dur + 0.02);
}

/* ---------------------------------------------------------------- LOOP */
const clock = new THREE.Clock();
let lastPhase = -1;
/* One tick of everything that moves. Split out so tests can drive it by hand. */
function tick(dt) {
  input.update(dt);
  // held Moon eases towards the hand
  if (S.held && S.heldTheta !== undefined) {
    const d = M.wrap(S.heldTheta - S.theta + Math.PI) - Math.PI;
    M.advanceTheta(S, d * (1 - Math.exp(-dt * 16)), true);
  }
  // head height sets the Moon's height when you are the Earth
  const h = headPose();
  if (S.mode === 'earth') { S.eyeY = THREE.MathUtils.clamp(h.p.y, 1.0, 2.0); S.earthCentre = { x: h.p.x, y: S.eyeY, z: h.p.z }; }
  M.step(S, dt);
  const ph = M.phaseIndex(S.theta);
  if (ph !== lastPhase && M.angDiff(S.theta, ph * Math.PI / 4) < 0.1) {
    if (lastPhase !== -1 && (S.held || input.pointers.some(p => p.grab))) { input.buzzAll(0.35, 18); sound(990, 0.03, 0.035); }
    lastPhase = ph;
  }
  // lever eases to its value (also after Show me / Reset)
  if (N.Lever_Pivot) N.Lever_Pivot.rotation.x += (-drag.leverPhi - N.Lever_Pivot.rotation.x) * (1 - Math.exp(-dt * 12));
  updateConsoleGoal();
  moveConsole(dt);
  sky.update(S, dt, { quaternion: h.q });
  followTask(dt);
  checkGuide();
}

function renderEarthView() {
  if (!N.Monitor.visible) return;
  aimEarthCamera(earthCam, S);
  const xrOn = renderer.xr.enabled;
  renderer.xr.enabled = false;
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(earthRT);
  renderer.render(scene, earthCam);
  renderer.setRenderTarget(prev);
  renderer.xr.enabled = xrOn;
}

let hoverKey = '';
function updateHover() {
  let consoleHover = null, taskHover = null, quizHover = null;
  for (const p of input.pointers) {
    if (!p.hit || p.hit.type !== 'panel') continue;
    const panel = p.hit.object.userData.panel, b = p.hit.uv && panel.hit(p.hit.uv);
    if (!b) continue;
    if (panel === consolePanel) consoleHover = b.id; else if (panel === taskPanel) taskHover = b.id; else quizHover = b.id;
  }
  consolePanel.setHover(consoleHover); taskPanel.setHover(taskHover); quizPanel.setHover(quizHover);
  const grabHover = input.pointers.some(p => p.hit && ['moon', 'dial', 'lever', 'pad'].includes(p.hit.type)) || input.pointers.some(p => p.near);
  renderer.domElement.style.cursor = (consoleHover || taskHover || quizHover || grabHover) ? 'pointer' : (input.mouse.look ? 'grabbing' : 'grab');
}

function frame() {
  const dt = Math.min(1 / 30, clock.getDelta());
  tick(dt);
  updateHover();
  redrawPanels(false);
  renderEarthView();
  renderer.render(scene, camera);
}

/* ---------------------------------------------------------------- START */
let vrSupported = false;
function applyOverlayText() {
  const ur = getLang() === 'ur';
  document.documentElement.lang = getLang();
  document.documentElement.dir = ur ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach(n => { n.textContent = T(n.dataset.t); });
  ui.langBtn.textContent = T('lang');
  document.title = T('title');
  if (!vrSupported && ui.status.dataset.ready) ui.status.textContent = T('noVR');
}

function startDesktop() {
  ui.overlay.hidden = true;
  ensureAudio();
  rig.position.set(0, 0, CONFIG.STATION_R); rig.rotation.set(0, 0, 0);
  camera.position.set(0, 1.6, 0);
  taskPanel.mesh.userData.placed = false;
}

async function startVR() {
  ensureAudio();
  const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
  renderer.xr.setFoveation(quality === 'std' ? 1 : 0.5);
  renderer.xr.setFramebufferScaleFactor(quality === 'high' ? 1.2 : 1.0);
  await renderer.xr.setSession(session);
  ui.overlay.hidden = true;
  rig.position.set(0, 0, CONFIG.STATION_R); rig.rotation.set(0, 0, 0);
  camera.position.set(0, 0, 0);
  taskPanel.mesh.userData.placed = false;
  session.addEventListener('end', () => { ui.overlay.hidden = false; camera.position.set(0, 1.6, 0); });
}

ui.vrBtn.addEventListener('click', () => startVR().catch(err => { ui.status.textContent = String(err.message || err); }));
ui.deskBtn.addEventListener('click', startDesktop);
ui.qual.addEventListener('change', () => { const u = new URL(location.href); u.searchParams.set('q', ui.qual.value); u.searchParams.set('lang', getLang()); location.href = u.toString(); });
ui.langBtn.addEventListener('click', () => { setLang(getLang() === 'en' ? 'ur' : 'en'); applyOverlayText(); if (sky) { sky.relabel(); redrawPanels(true); } });
document.getElementById('menuBtn').addEventListener('click', () => { ui.overlay.hidden = false; });

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

(async () => {
  if (navigator.xr && navigator.xr.isSessionSupported) {
    try { vrSupported = await navigator.xr.isSessionSupported('immersive-vr'); } catch { vrSupported = false; }
  }
  ui.status.dataset.ready = '1';
  ui.status.textContent = T('loading');
  try { await load(); if (!vrSupported) ui.status.textContent = T('noVR'); }
  catch (err) { console.error(err); ui.status.textContent = 'Load error: ' + (err.message || err); }
})();

// hooks for automated tests: drive the lab without a headset
window.__lab = { get S() { return S; }, renderer, scene, get earthRT() { return earthRT; }, get earthCam() { return earthCam; }, get sky() { return sky; }, G, TASKS, tick, onButton, setMode, press, grabMove, release, input, N, M, camera, rig,
  get quizOpen() { return quizOpen; }, render: () => frame() };
