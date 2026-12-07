import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'
import { simulations } from './simulations'

test('catalog is the 13 Final PCTB labs and every file exists', () => {
  expect(simulations).toHaveLength(13)
  for (const sim of simulations) {
    expect(sim.chapter).toBe('Final PCTB Labs')
    expect(existsSync(`public${sim.sceneryHtml}`), sim.sceneryHtml).toBe(true)
    expect(existsSync(`public${sim.image}`), sim.image).toBe(true)
  }
})
