export function buildPrefixTsQuery(q: string): string {
  const words = q
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9À-ɏ_-]/g, '').trim())
    .filter((w) => w.length > 0)
  return words.map((w, i) => (i === words.length - 1 ? `${w}:*` : w)).join(' & ')
}
