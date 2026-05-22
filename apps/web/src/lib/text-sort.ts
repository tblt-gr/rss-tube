export function normalizeForTextSort(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr-FR')
}

export function compareTextInsensitive(a: string, b: string): number {
  const normalizedA = normalizeForTextSort(a)
  const normalizedB = normalizeForTextSort(b)
  if (normalizedA < normalizedB) return -1
  if (normalizedA > normalizedB) return 1
  return 0
}
