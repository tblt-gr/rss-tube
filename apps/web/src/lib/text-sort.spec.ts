import { describe, expect, it } from 'vitest'
import { compareTextInsensitive } from '@/lib/text-sort'

describe('compareTextInsensitive', () => {
  it('sorts text without accents or case sensitivity', () => {
    const values = ['Vidéos', 'test', 'À regarder plus tard', 'A trier', 'a trier']

    expect([...values].sort(compareTextInsensitive)).toEqual([
      'À regarder plus tard',
      'A trier',
      'a trier',
      'test',
      'Vidéos',
    ])
  })
})
