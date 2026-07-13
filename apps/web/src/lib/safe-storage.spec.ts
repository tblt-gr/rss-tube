import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getStorageItem, removeStorageItem, setStorageItem } from './safe-storage'

describe('safe-storage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reads back a written value', () => {
    setStorageItem('key', 'value')
    expect(getStorageItem('key')).toBe('value')
  })

  it('returns null for a missing key', () => {
    expect(getStorageItem('missing')).toBeNull()
  })

  it('removes a key', () => {
    setStorageItem('key', 'value')
    removeStorageItem('key')
    expect(getStorageItem('key')).toBeNull()
  })

  it('swallows localStorage errors', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
      removeItem: () => {
        throw new Error('denied')
      },
    })

    expect(getStorageItem('key')).toBeNull()
    expect(() => setStorageItem('key', 'value')).not.toThrow()
    expect(() => removeStorageItem('key')).not.toThrow()
  })
})
