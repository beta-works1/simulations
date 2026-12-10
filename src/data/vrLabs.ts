/**
 * VR labs: WebXR versions of the Final PCTB labs, served as standalone pages
 * under /vr/ (not through the /run iframe shell: headsets need the full page).
 */
export interface VrLab {
  id: string
  title: string
  description: string
  /** Standalone page under /public */
  href: string
  /** Cover image path (served from /public) */
  image: string
  /** id of the matching 2D lab in simulations.ts */
  twoD: string
  headsets: string[]
}

export const vrLabs: VrLab[] = [
  {
    id: 'vr-moon-phases-eclipses',
    title: 'Moon Phases & Eclipses VR',
    description:
      'Stand on a deck in space beside the Earth. Grab the Moon, be the Earth, and tilt the orbit to see why eclipses are rare.',
    href: '/vr/moon-phases/',
    image: '/covers/vr-moon-phases.jpg',
    twoD: 'final-moon-phases-eclipses',
    headsets: ['Meta Quest', 'PC VR', 'Desktop'],
  },
]
