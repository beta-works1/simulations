import { PageMeta } from '../components/PageMeta'
import { VrLabsSection } from '../components/VrLabsSection'

export function VrLabsPage() {
  return (
    <div className="simulations-page page-content">
      <PageMeta title="VR Labs" description="WebXR science labs for Meta Quest, PC VR and desktop." path="/vr-labs" />
      <VrLabsSection />
    </div>
  )
}
