export type TextSegment = { text: string; highlight: boolean }

export function highlightText(text: string, query: string): TextSegment[] {
  const words = query
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0)

  if (words.length === 0) return [{ text, highlight: false }]

  const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const pattern = new RegExp(`(${escaped.join('|')})`, 'gi')
  const checkPattern = new RegExp(`^(${escaped.join('|')})$`, 'i')
  const parts = text.split(pattern)

  return parts
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      highlight: checkPattern.test(part),
    }))
}
