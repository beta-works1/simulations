import { vrLabs } from '../data/vrLabs'
import './VrLabsSection.css'

export function VrLabsSection() {
  if (vrLabs.length === 0) return null
  return (
    <section className="vr-section" aria-labelledby="vr-section-title">
      <div className="vr-section-head">
        <p className="vr-kicker">New · WebXR</p>
        <h2 id="vr-section-title">VR Labs</h2>
        <p>
          Step inside the experiment. Open on a Meta Quest or PC VR headset browser and press
          “Enter VR”, or explore on this screen with mouse and keyboard.
        </p>
      </div>
      <ul className="vr-grid">
        {vrLabs.map((lab) => (
          <li key={lab.id} className="vr-card">
            <a
              className="vr-card-link"
              href={lab.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${lab.title} in a new tab`}
            >
              <img className="vr-cover" src={lab.image} alt="" width={640} height={360} loading="lazy" decoding="async" />
              <span className="vr-badge" aria-hidden="true">VR</span>
              <span className="vr-card-body">
                <span className="vr-card-title">{lab.title}</span>
                <span className="vr-card-desc">{lab.description}</span>
                <span className="vr-tags">
                  {lab.headsets.map((h) => (
                    <span key={h} className="vr-tag">{h}</span>
                  ))}
                </span>
                <span className="vr-open">Launch VR lab <span aria-hidden="true">↗</span></span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
