/* ==========================================================================
   CONFIG — teachers may edit these numbers
   Units are metres. three.js is Y-up. Sunlight travels along +X (the Sun is
   far away on the -X side). The deck was modelled in Blender to match.
   theta = 0 at new moon (Moon between Sun and Earth, on the -X side). Seen
   from above the north pole the Moon goes counter-clockwise; full moon is pi.
   ========================================================================== */
export const CONFIG = {
  ORBIT_S: 24,            // seconds for one orbit at normal speed
  SYNODIC: 29.5,          // days from new moon to new moon
  EARTH_R: 0.25,          // Earth radius (teaching scale)
  MOON_R: 0.068,          // Moon radius = 0.273 x Earth, the true ratio
  ORBIT_R: 1.10,          // Moon orbit radius in the orbit-table view (not to scale)
  ORBIT_R_REAL: 15.07,    // 60.3 Earth radii: the true distance at this Earth size
  ORBIT_R_EARTHVIEW: 0.72,// arm's length: when you are the Earth, the Moon is in your hand
  SUN_ANG_TEACH: 4.3,     // degrees, Sun's apparent radius, set so the Moon's shadow just reaches Earth
  SUN_ANG_REAL: 0.267,    // degrees, the real value (same size in the sky as the Moon)
  SUN_DIST: 60,           // how far away the glowing Sun is drawn
  TILT_MAX: 25,           // degrees at the top of the lever (teaching exaggeration)
  TILT_REAL: 5.14,        // the real tilt of the Moon's orbit
  TILT_MISS: 22,          // degrees: at teaching scale the shadows clear Earth from here up
  EARTH_AXIS: 23.44,      // Earth's axial tilt in degrees (for realism; phases do not depend on it)
  PHASE_HALF: Math.PI / 8,// +-22.5 deg counts as that named phase
  ECLIPSE_FRAC: 0.55,     // how much of the Sun must be hidden to call it an eclipse
  HOLD: 0.6,              // seconds the Moon must rest at new/full to complete tasks 1-2
  SLOW: 0.35, FAST: 2.5,  // speed factors
  EARTH_SPIN_S: 90,       // one Earth spin, in seconds (decorative, not to time scale)
  DECK_FLOOR_R: 3.0,      // you can teleport anywhere on the floor inside this radius
  STATION_R: 2.35,        // where the teleport pads sit
};

/* Texture sets: "std" for Quest-class headsets, "high" for PC VR / desktop.
   High falls back to std for maps that only exist once. */
export const TEXTURES = {
  std: {
    earthDay: 'std/earth_day.jpg', earthAux: 'std/earth_aux.jpg', earthClouds: 'std/earth_clouds.jpg',
    earthNormal: 'std/earth_normal.jpg', moonColor: 'std/moon_color.jpg', moonNormal: 'std/moon_normal.jpg',
    stars: 'std/stars.jpg',
  },
  high: {
    earthDay: 'high/earth_day.jpg', earthAux: 'high/earth_aux.jpg', earthClouds: 'high/earth_clouds.jpg',
    earthNormal: 'std/earth_normal.jpg', moonColor: 'high/moon_color.jpg', moonNormal: 'std/moon_normal.jpg',
    stars: 'high/stars.jpg',
  },
};

/* Standalone headsets get the lighter set unless the student picks otherwise. */
export function defaultQuality() {
  const ua = navigator.userAgent || '';
  if (/OculusBrowser|Quest|Pico|Android/i.test(ua)) return 'std';
  return 'high';
}

export const DEG = Math.PI / 180;
