import { Hero } from '../components/Hero'
import { PageMeta } from '../components/PageMeta'
import { SimulationGrid } from '../components/SimulationGrid'
import { VrLabsSection } from '../components/VrLabsSection'
import { simulations } from '../data/simulations'
import './HomePage.css'

export function HomePage() {
  return (
    <div className="home-page">
      <PageMeta
        title="SimLab: Class 8 PCTB science labs"
        description="Free interactive Class 8 science labs for students and teachers."
        path="/"
      />

      <Hero />

      <div id="main-content" className="home-body">
        <div className="home-vr">
          <VrLabsSection />
        </div>
        <section className="featured" aria-labelledby="labs-heading">
          <header className="section-head">
            <p className="section-kicker">Final PCTB Labs</p>
            <h2 id="labs-heading">Pick a lab and start experimenting.</h2>
          </header>
          <SimulationGrid items={simulations} animated featured />
        </section>
      </div>
    </div>
  )
}
