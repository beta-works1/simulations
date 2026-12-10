import { PageMeta } from '../components/PageMeta'
import { SimulationGrid } from '../components/SimulationGrid'
import { VrLabsSection } from '../components/VrLabsSection'
import { simulations } from '../data/simulations'
import './SimulationsPage.css'

export function SimulationsPage() {
  return (
    <div className="simulations-page page-content">
      <PageMeta
        title="Final PCTB Labs"
        description="Class 8 science experiment simulations."
        path="/simulations"
      />
      <header className="simulations-header">
        <h1>Final PCTB Labs</h1>
        <p>{simulations.length} Class 8 science experiment simulations — open any card to run it in the browser.</p>
      </header>
      <VrLabsSection />
      <SimulationGrid items={simulations} />
    </div>
  )
}
