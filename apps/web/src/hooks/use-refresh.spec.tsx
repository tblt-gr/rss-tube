import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useRefresh, useRefreshEvents } from '@/hooks/use-refresh'
import { useRefreshStore } from '@/stores/refresh-store'

const push = vi.fn()
const post = vi.fn()
const handlers = new Map<string, (payload: unknown) => void>()

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts?.name ? `${key}|${String(opts.name)}` : key,
  }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof push }) => unknown) => selector({ push }),
}))

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))

vi.mock('@/api/categories', () => ({
  useCategories: () => ({ data: [{ id: 7, name: 'Tech' }] }),
}))

vi.mock('@/api/channels', () => ({
  useChannelByYoutubeId: (youtubeId: string | null) => ({
    data: youtubeId === 'UC_test' ? { name: 'Some channel' } : undefined,
  }),
}))

vi.mock('@/lib/api', () => ({
  api: { post: (url: string, body: unknown) => post(url, body) },
}))

vi.mock('@/lib/socket', () => ({
  socket: {
    on: (event: string, cb: (payload: unknown) => void) => handlers.set(event, cb),
    off: (event: string) => handlers.delete(event),
  },
}))

function emit(event: string, payload: unknown) {
  act(() => handlers.get(event)?.(payload))
}

describe('useRefresh', () => {
  beforeEach(() => {
    push.mockClear()
    post.mockReset()
    post.mockResolvedValue(undefined)
    handlers.clear()
    useRefreshStore.setState({
      isRefreshing: false,
      progress: { current: 0, total: 0 },
      error: null,
      target: {},
    })
  })

  it('posts the category id when refreshing a category', () => {
    const { result } = renderHook(() => useRefresh())

    act(() => result.current.trigger({ categoryId: 7 }))

    expect(post).toHaveBeenCalledWith('/feed/refresh', { force: true, categoryId: 7 })
    expect(result.current.isRefreshing).toBe(true)
  })

  it('shares the refreshing state across consumers', () => {
    const { result } = renderHook(() => ({ a: useRefresh(), b: useRefresh() }))

    act(() => result.current.a.trigger())

    expect(result.current.b.isRefreshing).toBe(true)
  })

  it('pushes a single toast even with several consumers mounted', () => {
    renderHook(() => {
      useRefreshEvents()
      useRefresh()
      useRefresh()
    })

    emit('refresh:complete', { newVideos: 0 })

    expect(push).toHaveBeenCalledOnce()
    expect(push).toHaveBeenCalledWith('toast.feedUpToDate')
  })

  it('names the category in the completion toast', () => {
    const { result } = renderHook(() => {
      useRefreshEvents()
      return useRefresh()
    })

    act(() => result.current.trigger({ categoryId: 7 }))
    emit('refresh:complete', { newVideos: 0 })

    expect(push).toHaveBeenCalledWith('toast.categoryUpToDateNamed|Tech')
  })

  it('names the channel in the completion toast', () => {
    const { result } = renderHook(() => {
      useRefreshEvents()
      return useRefresh()
    })

    act(() => result.current.trigger({ channelId: 'UC_test' }))
    emit('refresh:complete', { newVideos: 0 })

    expect(push).toHaveBeenCalledWith('toast.channelUpToDateNamed|Some channel')
  })

  it('names the target when new videos are found', () => {
    const { result } = renderHook(() => {
      useRefreshEvents()
      return useRefresh()
    })

    act(() => result.current.trigger({ categoryId: 7 }))
    emit('refresh:complete', { newVideos: 3 })

    expect(push).toHaveBeenCalledWith('toast.newVideosInTarget|Tech')
  })

  it('falls back to the generic toast for a full feed refresh', () => {
    const { result } = renderHook(() => {
      useRefreshEvents()
      return useRefresh()
    })

    act(() => result.current.trigger())
    emit('refresh:complete', { newVideos: 2 })

    expect(push).toHaveBeenCalledWith('toast.newVideosAvailable')
  })

  it('resets the refreshing state when the socket disconnects', () => {
    const { result } = renderHook(() => {
      useRefreshEvents()
      return useRefresh()
    })

    act(() => result.current.trigger())
    expect(result.current.isRefreshing).toBe(true)

    emit('disconnect', undefined)

    expect(result.current.isRefreshing).toBe(false)
  })
})
