import { describe, expect, it } from 'vitest'
import { darkenDominantColor } from './use-dominant-color'

describe('darkenDominantColor', () => {
  it('keeps the dominant color hue while making it less bright', () => {
    expect(darkenDominantColor(200, 150, 100)).toBe('140, 105, 70')
  })
})
