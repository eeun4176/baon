import { describe, expect, it } from 'vitest'
import { capsuleStyle } from './capsule.ts'

describe('capsuleStyle', () => {
  it('uses the category color for spending capsules', () => {
    expect(capsuleStyle('food')['--wash']).toBe('rgba(255, 132, 56, 0.30)')
  })

  it('uses the source color for money-in capsules', () => {
    expect(capsuleStyle(undefined, 'scholarship')['--wash']).toBe('rgba(139, 92, 246, 0.30)')
  })

  it('falls back to Other for unknown categories', () => {
    expect(capsuleStyle('custom-category')['--wash']).toBe('rgba(123, 132, 148, 0.30)')
  })
})
