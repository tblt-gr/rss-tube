export const METADATA_SEPARATOR = '•'

export function joinMetadata(parts: Array<string | null | undefined>): string {
  return parts.filter((part): part is string => Boolean(part)).join(` ${METADATA_SEPARATOR} `)
}
