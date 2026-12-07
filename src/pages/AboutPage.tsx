import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { PageMeta } from '../components/PageMeta'
import './AboutPage.css'

const ease = [0.22, 1, 0.36, 1] as const

export function AboutPage() {
  const reduce = useReducedMotion()

  return (
    <div className="about-page page-content">
      <PageMeta
        title="About SimLab"
        description="Learn about SimLab interactive science experiment simulations for Class 8."
        path="/about"
      />

      <motion.header
        className="about-header"
        initial={reduce ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease }}
      >
        <p className="about-kicker">About</p>
        <h1>About SimLab</h1>
        <p>
          SimLab is a free platform with twelve interactive Class 8 PCTB science labs.
        </p>
        <p>Powered by Beta Works.</p>
      </motion.header>

      <motion.section
        className="about-section"
        initial={reduce ? false : { opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.55, ease }}
      >
        <h2>How it works</h2>
        <ol className="workflow-steps">
          <li>
            <strong>Open Final Labs</strong> — all twelve are on one page.
          </li>
          <li>
            <strong>Open a lab</strong> — run the experiment and change one thing at a time.
          </li>
        </ol>
      </motion.section>

      <motion.section
        className="about-section"
        initial={reduce ? false : { opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.55, delay: 0.08, ease }}
      >
        <h2>Start here</h2>
        <div className="about-actions">
          <Link to="/simulations" className="btn btn-primary">
            Open Final Labs
          </Link>
          <Link to="/" className="btn btn-secondary">
            Back to Home
          </Link>
        </div>
      </motion.section>
    </div>
  )
}
