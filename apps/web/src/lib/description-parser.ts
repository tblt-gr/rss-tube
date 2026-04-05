export type DescriptionToken = {
  type: 'text' | 'url' | 'hashtag' | 'timecode'
  content: string
  href?: string
  seconds?: number
}

const TOKEN_REGEX =
  /(https?:\/\/[^\s]+|#[a-zA-Z\u00C0-\u017E\u00E0\u00E2\u00E7\u00E9\u00E8\u00EA\u00EB\u00EE\u00EF\u00F4\u00FB\u00F9\u00FC\u00FF\u00F1\u00E6\u0153._-]+|(?:[0-5]?\d:)?[0-5]?\d:[0-5]\d)/g

function parseTimecode(match: string): number {
  const parts = match.split(':').map(Number)
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2]
  }
  return parts[0] * 60 + parts[1]
}

export function parseTokens(text: string): DescriptionToken[] {
  const tokens: DescriptionToken[] = []
  let lastIndex = 0
  let m: RegExpExecArray | null

  TOKEN_REGEX.lastIndex = 0
  while ((m = TOKEN_REGEX.exec(text)) !== null) {
    const before = text.slice(lastIndex, m.index)
    if (before) {
      tokens.push({ type: 'text', content: before })
    }

    const raw = m[0]
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      const match = raw.replace(/[.,!?)\]]+$/, '')
      tokens.push({ type: 'url', content: match, href: match })
    } else if (raw.startsWith('#')) {
      tokens.push({
        type: 'hashtag',
        content: raw,
        href: `https://www.youtube.com/hashtag/${raw.slice(1)}`,
      })
    } else {
      tokens.push({ type: 'timecode', content: raw, seconds: parseTimecode(raw) })
    }

    lastIndex = m.index + raw.length
  }

  const remaining = text.slice(lastIndex)
  if (remaining) {
    tokens.push({ type: 'text', content: remaining })
  }

  return tokens
}

const CHAPTER_REGEX = /((?:[0-5]?\d:)?[0-5]?\d:[0-5]\d)\s+([^\n]+)/g

export function extractChapters(text: string): Array<{ seconds: number; label: string }> {
  const chapters: Array<{ seconds: number; label: string }> = []
  CHAPTER_REGEX.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = CHAPTER_REGEX.exec(text)) !== null) {
    chapters.push({ seconds: parseTimecode(m[1]), label: m[2].trim() })
  }
  return chapters
}

export function formatSeconds(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  if (h > 0) return `${h}:${mm}:${ss}`
  return `${m}:${ss}`
}
