import { describe, it, expect } from 'vitest'
import { generateSlug } from './slug.js'

describe('generateSlug', () => {
  it('lowercases and replaces spaces with hyphens', () => {
    expect(generateSlug('My Playlist')).toBe('my-playlist')
  })

  it('collapses multiple spaces and special chars into single hyphen', () => {
    expect(generateSlug('My   Playlist!!!')).toBe('my-playlist')
  })

  it('strips diacritics', () => {
    expect(generateSlug('À regarder + plus tard!')).toBe('a-regarder-plus-tard')
  })

  it('handles numbers', () => {
    expect(generateSlug('Musique 2024')).toBe('musique-2024')
  })

  it('trims leading and trailing hyphens', () => {
    expect(generateSlug('---hello---')).toBe('hello')
  })

  it('handles accented characters', () => {
    expect(generateSlug('Éclat de musique')).toBe('eclat-de-musique')
  })

  it('handles mixed special chars', () => {
    expect(generateSlug('Hello & World! (test)')).toBe('hello-world-test')
  })

  it('handles already lowercase ascii', () => {
    expect(generateSlug('my-playlist')).toBe('my-playlist')
  })

  it('handles single word', () => {
    expect(generateSlug('Gaming')).toBe('gaming')
  })

  it('collapses multiple hyphens', () => {
    expect(generateSlug('a---b')).toBe('a-b')
  })
})
