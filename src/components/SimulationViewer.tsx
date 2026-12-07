import type { Simulation } from '../data/simulations'
import { SceneryEmbedViewer } from './SceneryEmbedViewer'
import './SimulationViewer.css'

export function SimulationViewer({ sim }: { sim: Simulation }) {
  return (
    <div className="simulation-viewer-stage simulation-viewer-live simulation-viewer-scenery">
      <SceneryEmbedViewer src={sim.sceneryHtml!} title={sim.title} />
    </div>
  )
}
