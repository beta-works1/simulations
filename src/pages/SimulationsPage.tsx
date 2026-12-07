import { PageMeta } from '../components/PageMeta'
import { SimulationGrid } from '../components/SimulationGrid'
import { simulations } from '../data/simulations'
import './SimulationsPage.css'

export function SimulationsPage() {
  return (
    <div className="simulations-page page-content">
      <PageMeta
        title="Final PCTB Labs"
        description="Twelve Class 8 science experiment simulations."
        path="/simulations"
      />
      <header className="simulations-header">
        <h1>Final PCTB Labs</h1>
        <p>Twelve Class 8 science experiment simulations — open any card to run it in the browser.</p>
      </header>
      <SimulationGrid items={simulations} />
    </div>
  )
}
