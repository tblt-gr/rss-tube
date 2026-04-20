interface FilterableEntry {
  title: string
  description?: string | null
}

interface ApplicableFilter {
  field: 'TITLE' | 'DESCRIPTION'
  mode: 'WHITELIST' | 'BLACKLIST'
  expressions: string[]
}

interface GlobalFilterEntry {
  field: 'TITLE' | 'DESCRIPTION'
  expressions: string[]
}

export function applyChannelFilters<T extends FilterableEntry>(
  entries: T[],
  filters: ApplicableFilter[],
): T[] {
  if (filters.length === 0) return entries
  return entries.filter((entry) => {
    for (const filter of filters) {
      const text = (filter.field === 'TITLE' ? entry.title : entry.description ?? '').toLowerCase()
      const matches = filter.expressions.some((expr) => text.includes(expr.toLowerCase()))
      if (filter.mode === 'WHITELIST' && !matches) return false
      if (filter.mode === 'BLACKLIST' && matches) return false
    }
    return true
  })
}

export function applyGlobalFilters<T extends FilterableEntry>(
  entries: T[],
  globalFilters: GlobalFilterEntry[],
  hideNoDescription: boolean,
): T[] {
  return entries.filter((entry) => {
    if (hideNoDescription && !entry.description?.trim()) return false
    for (const filter of globalFilters) {
      if (filter.field === 'DESCRIPTION' && entry.description == null) continue
      const text = (filter.field === 'TITLE' ? entry.title : entry.description ?? '').toLowerCase()
      if (filter.expressions.some((expr) => text.includes(expr.toLowerCase()))) return false
    }
    return true
  })
}
