export const queryKeys = {
  auth: {
    all: ['auth'] as const,
    me: () => ['auth', 'me'] as const,
    status: () => ['auth', 'status'] as const,
  },
  videos: {
    all: ['videos'] as const,
    list: (params: Record<string, unknown>) => ['videos', 'list', params] as const,
    infiniteList: (params: Record<string, unknown>) => ['videos', 'infinite-list', params] as const,
    suggestions: (videoId: number, params?: Record<string, unknown>) =>
      params === undefined
        ? (['videos', videoId, 'suggestions'] as const)
        : (['videos', videoId, 'suggestions', params] as const),
    external: (youtubeId: string) => ['videos', 'external', youtubeId] as const,
  },
  channels: {
    all: ['channels'] as const,
    list: () => ['channels', 'list'] as const,
    paginated: (search?: string) =>
      search
        ? (['channels', 'paginated', { search }] as const)
        : (['channels', 'paginated'] as const),
    detail: (id: number) => ['channels', id] as const,
    byYoutubeIdAll: () => ['channels', 'by-youtube-id'] as const,
    byYoutubeId: (youtubeId: string) => ['channels', 'by-youtube-id', youtubeId] as const,
    filters: (channelId: number) => ['channels', channelId, 'filters'] as const,
  },
  categories: {
    all: ['categories'] as const,
    list: (params?: { q?: string; hideWatched?: boolean }) =>
      params && (params.q || params.hideWatched)
        ? (['categories', 'list', params] as const)
        : (['categories', 'list'] as const),
    videoTotal: (params: { q?: string; hideWatched?: boolean }) =>
      ['categories', 'list', 'video-total', params] as const,
  },
  playlists: {
    all: ['playlists'] as const,
    list: () => ['playlists', 'list'] as const,
    paginated: (params?: Record<string, unknown>) =>
      params === undefined
        ? (['playlists', 'paginated'] as const)
        : (['playlists', 'paginated', params] as const),
    detailPrefix: (slug: string) => ['playlists', slug] as const,
    detail: (slug: string, params?: Record<string, unknown>) =>
      params === undefined
        ? (['playlists', slug] as const)
        : (['playlists', slug, params] as const),
    infinite: (slug: string, params?: Record<string, unknown>) =>
      params === undefined
        ? (['playlists', slug, 'infinite'] as const)
        : (['playlists', slug, 'infinite', params] as const),
    videoIds: (slug: string) => ['playlists', slug, 'video-ids'] as const,
    items: (slug: string) => ['playlists', slug, 'items'] as const,
    containingVideoAll: () => ['playlists', 'containing-video'] as const,
    containingVideo: (videoId: number) => ['playlists', 'containing-video', videoId] as const,
  },
  settings: {
    all: ['settings'] as const,
  },
  globalFilters: {
    all: ['globalFilters'] as const,
  },
  markers: {
    all: ['markers'] as const,
    list: (videoId: number) => ['markers', videoId] as const,
    paginated: (params?: Record<string, unknown>) =>
      params === undefined
        ? (['markers', 'paginated'] as const)
        : (['markers', 'paginated', params] as const),
  },
  history: {
    all: ['history'] as const,
    paginated: (params?: Record<string, unknown>) =>
      params === undefined
        ? (['history', 'paginated'] as const)
        : (['history', 'paginated', params] as const),
  },
  stats: {
    all: ['stats'] as const,
    detail: (period: string) => ['stats', period] as const,
  },
}
