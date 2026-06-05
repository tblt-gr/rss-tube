export const QUERY_STALE_TIMES = {
  feed: 30 * 1000,
  videoMetadata: 5 * 60 * 1000,
  stableResource: 15 * 60 * 1000,
  settings: 15 * 60 * 1000,
  filters: 15 * 60 * 1000,
  markers: 10 * 60 * 1000,
  history: 5 * 60 * 1000,
} as const
