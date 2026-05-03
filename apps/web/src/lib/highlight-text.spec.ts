import { describe, it, expect } from 'vitest'
import { highlightText } from './highlight-text'

describe('highlightText', () => {
  it('returns single non-highlight segment when query is empty', () => {
    expect(highlightText('Hello world', '')).toEqual([{ text: 'Hello world', highlight: false }])
  })

  it('returns single non-highlight segment when query is only whitespace', () => {
    expect(highlightText('Hello world', '   ')).toEqual([{ text: 'Hello world', highlight: false }])
  })

  it('returns correct segments with highlights for single word', () => {
    expect(highlightText('Hello world', 'world')).toEqual([
      { text: 'Hello ', highlight: false },
      { text: 'world', highlight: true },
      { text: '', highlight: false },
    ])
  })

  it('returns correct segments with highlights for multiple words', () => {
    const result = highlightText('Hello beautiful world', 'hello world')
    expect(result).toContainEqual({ text: 'Hello', highlight: true })
    expect(result).toContainEqual({ text: 'world', highlight: true })
    expect(result).toContainEqual({ text: ' beautiful ', highlight: false })
  })

  it('is case-insensitive', () => {
    expect(highlightText('Hello World', 'hello')).toContainEqual({ text: 'Hello', highlight: true })
    expect(highlightText('hello world', 'WORLD')).toContainEqual({ text: 'world', highlight: true })
  })

  it('preserves original casing in highlighted segments', () => {
    const result = highlightText('Hello World', 'hello world')
    expect(result).toContainEqual({ text: 'Hello', highlight: true })
    expect(result).toContainEqual({ text: 'World', highlight: true })
  })

  it('escapes regex special characters in query', () => {
    const result = highlightText('price is $5.00 today', '$5.00')
    expect(result).toContainEqual({ text: '$5.00', highlight: true })
  })
})
