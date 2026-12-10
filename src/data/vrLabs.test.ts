import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'
import { simulations } from './simulations'
import { vrLabs } from './vrLabs'

test('every VR lab has its page, cover and matching 2D lab', () => {
  for (const lab of vrLabs) {
    expect(existsSync(`public${lab.href}index.html`), lab.href).toBe(true)
    expect(existsSync(`public${lab.image}`), lab.image).toBe(true)
    expect(simulations.some((s) => s.id === lab.twoD), lab.twoD).toBe(true)
  }
})
