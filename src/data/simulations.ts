export type Grade = 8

export interface Simulation {
  id: string
  title: string
  grade: Grade
  chapter?: string
  description: string
  learningGoals: string[]
  keywords: string[]
  color: string
  accent: string
  /** Cover image path (served from /public) */
  image: string
  /** Optional PhET-style single-file HTML for offline download */
  offlineHtml?: string
  /** When set, the play page embeds this SceneryStack HTML instead of the React canvas sim */
  sceneryHtml?: string
}

export function gradeLabel(grade: Grade): string {
  return `Grade ${grade}`
}

export const simulations: Simulation[] = [
  // ── Final PCTB Class 8 suite (standalone HTML labs from simulations.zip) ──
  {
    id: 'final-circuit-construction-kit',
    title: 'Circuit Construction Kit',
    grade: 8,
    chapter: 'Final PCTB Labs',
    description:
      'Build series and parallel circuits. Watch current flow around a closed loop — it is not used up.',
    learningGoals: [
      'Build series and parallel circuits',
      'Explain that current is not used up in a loop',
      'Predict when a bulb will light',
    ],
    keywords: ['electricity', 'circuits', 'current', 'series', 'parallel', 'final'],
    color: '#922b21',
    accent: '#f1c40f',
    image: '/covers/circuit-construction.svg',
    sceneryHtml: '/final-sims/01-circuit-construction-kit.html',
    offlineHtml: '/final-sims/01-circuit-construction-kit.html',
  },
  {
    id: 'final-ray-optics-bench',
    title: 'Ray Optics Bench',
    grade: 8,
    chapter: 'Final PCTB Labs',
    description:
      'Bounce rays off mirrors and through lenses. Measure angle of incidence and reflection from the normal.',
    learningGoals: [
      'Measure angle of incidence and reflection',
      'Trace rays through mirrors and lenses',
      'Relate ray diagrams to image formation',
    ],
    keywords: ['light', 'mirrors', 'lenses', 'reflection', 'optics', 'final'],
    color: '#1a5276',
    accent: '#f4d03f',
    image: '/covers/laws-of-reflection.svg',
    sceneryHtml: '/final-sims/02-ray-optics-bench.html',
    offlineHtml: '/final-sims/02-ray-optics-bench.html',
  },
  {
    id: 'final-force-pressure-fluids',
    title: 'Force, Pressure & Fluids',
    grade: 8,
    chapter: 'Final PCTB Labs',
    description: 'Push, press, and sink. Feel P = F/A, and how liquid pressure grows with depth.',
    learningGoals: [
      'Relate pressure to force and area',
      'Explain how liquid pressure grows with depth',
      'Connect floating and sinking to density',
    ],
    keywords: ['force', 'pressure', 'fluids', 'depth', 'final'],
    color: '#1e8449',
    accent: '#3498db',
    image: '/covers/pressure-force-area.svg',
    sceneryHtml: '/final-sims/03-force-pressure-fluids.html',
    offlineHtml: '/final-sims/03-force-pressure-fluids.html',
  },
  {
    id: 'final-ph-neutralisation-lab',
    title: 'pH & Neutralisation Lab',
    grade: 8,
    chapter: 'Final PCTB Labs',
    description:
      'Test household acids and bases, then watch neutralisation overshoot past pH 7.',
    learningGoals: [
      'Classify acids and bases by pH',
      'Observe neutralisation in real time',
      'Explain why overshooting can pass pH 7',
    ],
    keywords: ['pH', 'acids', 'bases', 'neutralisation', 'final'],
    color: '#6c3483',
    accent: '#58d68d',
    image: '/covers/acid-base-neutralization.svg',
    sceneryHtml: '/final-sims/04-ph-neutralisation-lab.html',
    offlineHtml: '/final-sims/04-ph-neutralisation-lab.html',
  },
  {
    id: 'final-reflex-arc-nerve-signal',
    title: 'Reflex Arc & Nerve Signal',
    grade: 8,
    chapter: 'Final PCTB Labs',
    description:
      'Watch a reflex beat the brain: the arm pulls back before “Ouch!” arrives.',
    learningGoals: [
      'Trace the path of a reflex arc',
      'Explain why reflexes are faster than conscious thought',
      'Describe how a nerve signal travels',
    ],
    keywords: ['reflex', 'neuron', 'nervous system', 'signal', 'final'],
    color: '#922b21',
    accent: '#ec7063',
    image: '/covers/reflex-arc.svg',
    sceneryHtml: '/final-sims/05-reflex-arc-nerve-signal.html',
    offlineHtml: '/final-sims/05-reflex-arc-nerve-signal.html',
  },
  {
    id: 'final-heat-transfer-equilibrium',
    title: 'Heat Transfer & Equilibrium',
    grade: 8,
    chapter: 'Final PCTB Labs',
    description:
      'Heat always flows hot → cold. Race copper against wood, then watch convection and radiation.',
    learningGoals: [
      'Compare conduction in different materials',
      'Observe convection loops',
      'Explain radiation across empty space',
    ],
    keywords: ['heat', 'conduction', 'convection', 'radiation', 'equilibrium', 'final'],
    color: '#a04000',
    accent: '#e67e22',
    image: '/covers/exo-endo-thermic.svg',
    sceneryHtml: '/final-sims/06-heat-transfer-equilibrium.html',
    offlineHtml: '/final-sims/06-heat-transfer-equilibrium.html',
  },
  {
    id: 'final-states-of-matter',
    title: 'States of Matter',
    grade: 8,
    chapter: 'Final PCTB Labs',
    description:
      'Same particles, three states. Watch the heating graph go flat while ice melts and water boils.',
    learningGoals: [
      'Relate particle arrangement to solid, liquid, gas',
      'Explain flat sections on a heating curve',
      'Connect melting and boiling to energy input',
    ],
    keywords: ['states of matter', 'melting', 'boiling', 'particles', 'final'],
    color: '#1a5276',
    accent: '#5dade2',
    image: '/covers/conservation-of-mass.svg',
    sceneryHtml: '/final-sims/07-states-of-matter.html',
    offlineHtml: '/final-sims/07-states-of-matter.html',
  },
  {
    id: 'final-sound-vibration-pitch',
    title: 'Sound: Vibration, Pitch & Loudness',
    grade: 8,
    chapter: 'Final PCTB Labs',
    description:
      'Sound is a vibration passed particle to particle. No medium, no sound — and pitch is not loudness.',
    learningGoals: [
      'Explain sound as vibration in a medium',
      'Distinguish pitch from loudness',
      'Predict what happens with no medium',
    ],
    keywords: ['sound', 'vibration', 'pitch', 'loudness', 'final'],
    color: '#6c3483',
    accent: '#af7ac5',
    image: '/covers/speaker-mechanism.svg',
    sceneryHtml: '/final-sims/08-sound-vibration-pitch.html',
    offlineHtml: '/final-sims/08-sound-vibration-pitch.html',
  },
  {
    id: 'final-photosynthesis-gas-exchange',
    title: 'Photosynthesis & Gas Exchange',
    grade: 8,
    chapter: 'Final PCTB Labs',
    description:
      'Two processes in one leaf. Slide the light and find where photosynthesis and respiration cancel.',
    learningGoals: [
      'Compare photosynthesis and gas exchange',
      'Relate light level to net gas exchange',
      'Explain compensation point ideas qualitatively',
    ],
    keywords: ['photosynthesis', 'plants', 'oxygen', 'carbon dioxide', 'final'],
    color: '#1e8449',
    accent: '#82e0aa',
    image: '/covers/carbon-oxygen-cycle.svg',
    sceneryHtml: '/final-sims/09-photosynthesis-gas-exchange.html',
    offlineHtml: '/final-sims/09-photosynthesis-gas-exchange.html',
  },
  {
    id: 'final-simple-machines',
    title: 'Simple Machines',
    grade: 8,
    chapter: 'Final PCTB Labs',
    description:
      'Less force always costs more distance. Slide the fulcrum and watch both numbers move.',
    learningGoals: [
      'Relate force and distance for levers and pulleys',
      'Explain mechanical advantage qualitatively',
      'Predict trade-offs when changing fulcrum position',
    ],
    keywords: ['levers', 'pulleys', 'machines', 'mechanical advantage', 'final'],
    color: '#1e8449',
    accent: '#3498db',
    image: '/covers/balancing-act.svg',
    sceneryHtml: '/final-sims/10-simple-machines.html',
    offlineHtml: '/final-sims/10-simple-machines.html',
  },
  {
    id: 'final-circulatory-system',
    title: 'Heart, Blood Flow & Double Circulation',
    grade: 8,
    chapter: 'Final PCTB Labs',
    description:
      'Two loops, one heart. Watch a drop go to the lungs and back, then to the body.',
    learningGoals: [
      'Trace pulmonary and systemic loops',
      'Explain why the heart has two sides',
      'Describe double circulation in humans',
    ],
    keywords: ['heart', 'circulation', 'blood', 'lungs', 'final'],
    color: '#922b21',
    accent: '#e74c3c',
    image: '/covers/brain-mapping.svg',
    sceneryHtml: '/final-sims/11-circulatory-system.html',
    offlineHtml: '/final-sims/11-circulatory-system.html',
  },
  {
    id: 'final-moon-phases-eclipses',
    title: 'Moon Phases & Eclipses',
    grade: 8,
    chapter: 'Final PCTB Labs',
    description:
      'Half the Moon is always lit. A phase is which slice Earth can see — eclipses are rarer shadows.',
    learningGoals: [
      'Explain moon phases from geometry of sunlight',
      'Distinguish phases from eclipses',
      'Predict why eclipses are rare',
    ],
    keywords: ['moon', 'phases', 'eclipse', 'astronomy', 'final'],
    color: '#1a252f',
    accent: '#f7dc6f',
    image: '/covers/solar-system-timeline.svg',
    sceneryHtml: '/final-sims/12-moon-phases-eclipses.html',
    offlineHtml: '/final-sims/12-moon-phases-eclipses.html',
  },
  {
    id: 'final-pendulum-lab',
    title: 'Pendulum Lab',
    grade: 8,
    chapter: 'Final PCTB Labs',
    description:
      'Pull the bob and let go. Change length, mass and gravity to find what really sets the time of a swing.',
    learningGoals: [
      'Measure the period of a pendulum',
      'Show that period depends on length and gravity, not mass',
      'Describe how energy swaps between stored and motion energy',
    ],
    keywords: ['pendulum', 'period', 'oscillation', 'gravity', 'energy', 'final'],
    color: '#1a5276',
    accent: '#f4d03f',
    image: '/covers/pendulum-lab.svg',
    sceneryHtml: '/final-sims/13-pendulum-lab.html',
    offlineHtml: '/final-sims/13-pendulum-lab.html',
  },
]

export function getSimulationById(id: string): Simulation | undefined {
  return simulations.find((s) => s.id === id)
}

export function chapterShortLabel(chapter: string): string {
  return chapter === 'Final PCTB Labs' ? 'Final' : chapter
}

export function getRelatedSimulations(sim: Simulation, limit = 4): Simulation[] {
  return simulations.filter((s) => s.id !== sim.id).slice(0, limit)
}
