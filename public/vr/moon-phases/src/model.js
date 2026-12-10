/* ======================================================================
   MODEL — the science, with no drawing in it.
   Everything the scene, the panels and the tasks show is read from here.
   ====================================================================== */
import { CONFIG, DEG } from './config.js';

const TAU = Math.PI * 2;
export function wrap(a) { a %= TAU; return a < 0 ? a + TAU : a; }
export function angDiff(a, b) { const d = Math.abs(wrap(a) - wrap(b)); return d > Math.PI ? TAU - d : d; }
export function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

export const SUN_DIR = { x: -1, y: 0, z: 0 };   // unit vector pointing TOWARDS the Sun
export const EARTH_TABLE = { x: 0, y: 1.25, z: 0 };

export function initialState() {
  return {
    mode: 'orbit',          // 'orbit' | 'earth' | 'eclipse'
    running: true,
    speed: 1,
    theta: 2.1,             // starts as a waxing gibbous, seen from the start pad
    target: null,           // where the Moon is gliding to (dial, buttons, Show me)
    held: false,            // a hand is holding the Moon
    tilt: 0,                // lever, in degrees (0 .. TILT_MAX)
    realScale: false,
    halves: true, shadows: false, sunlight: true,
    // smoothed 0..1 blends, eased in tick()
    kReal: 0, kEarth: 0, kEclipse: 0,
    eyeY: 1.6,              // head height, so "be the Earth" puts the Moon at eye level
    earthCentre: { ...EARTH_TABLE },
    studentMoved: false,    // the Moon has been moved by the student since the task started
    unlocked: Array(8).fill(false),
    earthUnlocked: Array(8).fill(false),
    progressed: 0,
    holdNew: 0, holdFull: 0,
    seen: { newMoon: false, fullMoon: false, cycle: false, solar: false, lunar: false, tiltUp: false, missNew: false, missFull: false },
  };
}

/* ---------- geometry ---------- */
export function orbitRadius(S) {
  const table = lerp(CONFIG.ORBIT_R, CONFIG.ORBIT_R_REAL, S.kReal);
  return lerp(table, CONFIG.ORBIT_R_EARTHVIEW, S.kEarth);
}
export function sunAngle(S) { return lerp(CONFIG.SUN_ANG_TEACH, CONFIG.SUN_ANG_REAL, S.kReal) * DEG; }
/* Tilt only acts in Eclipses mode, like the 2D lab. */
export function tiltRad(S) { return S.tilt * DEG * S.kEclipse; }

/* Where the Earth's centre is: on the orbit table, or (when you are the Earth) your own head. */
export function earthPos(S) {
  return {
    x: lerp(EARTH_TABLE.x, S.earthCentre.x, S.kEarth),
    y: lerp(EARTH_TABLE.y, S.earthCentre.y, S.kEarth),
    z: lerp(EARTH_TABLE.z, S.earthCentre.z, S.kEarth),
  };
}

/* Moon centre. The orbit is tipped about the Z axis (line of nodes across the
   Sun line), so the Moon is highest at new moon and lowest at full — at a big
   enough tilt both shadows miss. */
export function moonPos(S, th = S.theta) {
  const E = earthPos(S), R = orbitRadius(S), i = tiltRad(S);
  const x = -Math.cos(th) * R, z = Math.sin(th) * R;
  return { x: E.x + x * Math.cos(i), y: E.y - x * Math.sin(i), z: E.z + z };
}

export function phaseIndex(th) { return Math.round(wrap(th) / (Math.PI / 4)) % 8; }
export function nearNew(th) { return angDiff(th, 0) < CONFIG.PHASE_HALF; }
export function nearFull(th) { return angDiff(th, Math.PI) < CONFIG.PHASE_HALF; }
export function dayNow(S) { return CONFIG.SYNODIC * wrap(S.theta) / TAU; }

/* Fraction of the Moon's disc that is lit, as seen from Earth (from the real 3D angle). */
export function litFraction(S) {
  const E = earthPos(S), M = moonPos(S);
  let dx = E.x - M.x, dy = E.y - M.y, dz = E.z - M.z;
  const d = Math.hypot(dx, dy, dz) || 1;
  const c = (dx * SUN_DIR.x + dy * SUN_DIR.y + dz * SUN_DIR.z) / d;
  return (1 + c) / 2;
}

/* How much of the Sun's disc (angular radius a) a ball of radius r at C hides, seen from P.
   Exact two-circle overlap on the sky; 0 = none, 1 = Sun fully covered. */
export function sunHidden(P, C, r, a) {
  const dx = C.x - P.x, dy = C.y - P.y, dz = C.z - P.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist <= r) return 1;
  const along = (dx * SUN_DIR.x + dy * SUN_DIR.y + dz * SUN_DIR.z) / dist;
  if (along <= 0) return 0;
  const b = Math.acos(clamp(along, -1, 1));    // angle between ball and Sun centre
  const p = Math.asin(clamp(r / dist, 0, 1));  // ball's angular radius
  if (b >= a + p) return 0;
  if (b <= Math.abs(a - p)) return p >= a ? 1 : (p * p) / (a * a);
  const a2 = a * a, p2 = p * p, b2 = b * b;
  const k1 = Math.acos(clamp((b2 + a2 - p2) / (2 * b * a), -1, 1));
  const k2 = Math.acos(clamp((b2 + p2 - a2) / (2 * b * p), -1, 1));
  const k3 = 0.5 * Math.sqrt(Math.max(0, (-b + a + p) * (b + a - p) * (b - a + p) * (b + a + p)));
  return clamp((a2 * k1 + p2 * k2 - k3) / (Math.PI * a2), 0, 1);
}

/* Eclipse now? Lunar: seen from the Moon, Earth hides the Sun.
   Solar: seen from the point on Earth nearest the Moon's shadow line, the Moon hides the Sun. */
export function eclipseAt(S, th = S.theta) {
  if (S.mode !== 'eclipse' && S.kEclipse < 0.5) return { kind: 'none', solar: 0, lunar: 0 };
  const E = earthPos(S), M = moonPos(S, th), a = sunAngle(S);
  const lunar = sunHidden(M, E, CONFIG.EARTH_R, a);
  let solar = 0;
  if (M.x < E.x) {
    const dy = M.y - E.y, dz = M.z - E.z, d = Math.hypot(dy, dz), R = CONFIG.EARTH_R;
    const P = d < R
      ? { x: E.x - Math.sqrt(R * R - d * d), y: M.y, z: M.z }
      : { x: E.x, y: E.y + dy / d * R, z: E.z + dz / d * R };
    solar = sunHidden(P, M, CONFIG.MOON_R, a);
  }
  const f = CONFIG.ECLIPSE_FRAC;
  const kind = solar > f ? 'solar' : lunar > f ? 'lunar' : 'none';
  return { kind, solar, lunar };
}

/* ---------- motion ---------- */
/* Move the Moon in small sub-steps so no phase or eclipse is skipped. */
export function advanceTheta(S, dth, byStudent) {
  if (dth === 0) return;
  const start = S.theta;
  const steps = Math.max(1, Math.ceil(Math.abs(dth) / 0.05));
  for (let k = 1; k <= steps; k++) {
    const t = wrap(start + dth * k / steps);
    const i = phaseIndex(t);
    if (angDiff(t, i * Math.PI / 4) < 0.12) {
      if (dth > 0) S.unlocked[i] = true;
      if (byStudent && S.mode === 'earth' && S.held) S.earthUnlocked[i] = true;
    }
    markPass(S, t);
  }
  S.theta = wrap(start + dth);
  if (byStudent) S.studentMoved = true;
  if (dth > 0) S.progressed += dth;
  if (S.earthUnlocked.every(Boolean)) S.seen.cycle = true;
}

export function markPass(S, t) {
  if (S.mode !== 'eclipse') return;
  const e = eclipseAt(S, t).kind;
  if (S.tilt < 1) {
    if (e === 'solar') S.seen.solar = true;
    if (e === 'lunar') S.seen.lunar = true;
  }
  if (S.tilt >= CONFIG.TILT_REAL) {
    S.seen.tiltUp = true;
    if (angDiff(t, 0) < 0.05 && e === 'none') S.seen.missNew = true;
    if (angDiff(t, Math.PI) < 0.05 && e === 'none') S.seen.missFull = true;
  }
}

/* One step of time. dt in seconds. */
export function step(S, dt) {
  if (S.running && !S.held && S.target === null) {
    advanceTheta(S, dt * S.speed * (Math.PI * 2 / CONFIG.ORBIT_S), false);
  }
  // glide towards a target (dial, phase buttons, Show me)
  if (S.target !== null) {
    const d = wrap(S.target - S.theta + Math.PI) - Math.PI, ad = Math.abs(d);
    if (ad < 0.002) { advanceTheta(S, d, true); S.target = null; }
    else advanceTheta(S, Math.sign(d) * Math.min(ad, clamp(ad * 6, 0.6, 8) * dt), true);
  }
  // resting at new / full moon (tasks 1-2) — only counts after the student moved it
  const still = !S.running && S.target === null;
  if (S.mode === 'orbit' && still && S.studentMoved) {
    S.holdNew = nearNew(S.theta) ? S.holdNew + dt : 0;
    S.holdFull = nearFull(S.theta) ? S.holdFull + dt : 0;
    if (S.holdNew > CONFIG.HOLD) S.seen.newMoon = true;
    if (S.holdFull > CONFIG.HOLD) S.seen.fullMoon = true;
  } else { S.holdNew = 0; S.holdFull = 0; }
  if (S.mode === 'eclipse') markPass(S, S.theta);
  // ease the view blends
  const ease = (k, goal) => k + (goal - k) * (1 - Math.exp(-dt * 2.6));
  S.kReal = ease(S.kReal, S.realScale ? 1 : 0);
  S.kEarth = ease(S.kEarth, S.mode === 'earth' ? 1 : 0);
  S.kEclipse = ease(S.kEclipse, S.mode === 'eclipse' ? 1 : 0);
  for (const k of ['kReal', 'kEarth', 'kEclipse']) {
    const goal = k === 'kReal' ? (S.realScale ? 1 : 0) : k === 'kEarth' ? (S.mode === 'earth' ? 1 : 0) : (S.mode === 'eclipse' ? 1 : 0);
    if (Math.abs(S[k] - goal) < 0.002) S[k] = goal;
  }
}

/* Self-checks of the geometry the lesson rests on. */
export function selfCheck() {
  const S = initialState();
  console.assert(phaseIndex(0) === 0 && phaseIndex(Math.PI) === 4, 'phase maths');
  S.theta = Math.PI; console.assert(Math.abs(litFraction(S) - 1) < 1e-6, 'full moon is fully lit');
  S.theta = 0; console.assert(litFraction(S) < 1e-6, 'new moon shows no lit face');
  S.mode = 'eclipse'; S.kEclipse = 1;
  S.theta = 0; console.assert(eclipseAt(S).kind === 'solar', 'flat orbit: solar eclipse at new moon');
  S.theta = Math.PI; console.assert(eclipseAt(S).kind === 'lunar', 'flat orbit: lunar eclipse at full moon');
  S.tilt = CONFIG.TILT_MISS;
  S.theta = 0; console.assert(eclipseAt(S).kind === 'none', 'tilted orbit: no solar eclipse');
  S.theta = Math.PI; console.assert(eclipseAt(S).kind === 'none', 'tilted orbit: no lunar eclipse');
  S.realScale = true; S.kReal = 1; S.tilt = CONFIG.TILT_REAL;
  S.theta = 0; console.assert(eclipseAt(S).kind === 'none', 'real scale: real 5 deg tilt already misses');
  S.tilt = 0; S.theta = Math.PI; console.assert(eclipseAt(S).kind === 'lunar', 'real scale, flat: lunar eclipse');
  S.realScale = false; S.kReal = 0; S.mode = 'orbit'; S.kEclipse = 0; S.tilt = 0;
  S.theta = Math.PI / 2; const m = moonPos(S);
  console.assert(m.z > 0, 'waxing Moon swings towards the start pad (counter-clockwise from the north)');
}
