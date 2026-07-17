import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useChannelsMetadataRefresh } from '@/hooks/use-channels-metadata-refresh'

const push = vi.fn()
const refreshAllChannelsMetadata = vi.fn()
const handlers = new Map<string, (payload: unknown) => void>()

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof push }) => unknown) => selector({ push }),
}))

vi.mock('@/api/channels', () => ({
  refreshAllChannelsMetadata: () => refreshAllChannelsMetadata(),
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

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient()
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

describe('useChannelsMetadataRefresh', () => {
  beforeEach(() => {
    push.mockClear()
    refreshAllChannelsMetadata.mockReset()
    refreshAllChannelsMetadata.mockResolvedValue(undefined)
    handlers.clear()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('tracks progress events and exposes the refreshing state', () => {
    const { result } = renderHook(() => useChannelsMetadataRefresh(), { wrapper })

    emit('channels:metadata-progress', { current: 2, total: 5, name: 'Some channel' })

    expect(result.current.isRefreshing).toBe(true)
    expect(result.current.progress).toEqual({ current: 2, total: 5, name: 'Some channel' })
  })

  it('pushes a success toast on completion with updates', () => {
    const { result } = renderHook(() => useChannelsMetadataRefresh(), { wrapper })

    emit('channels:metadata-complete', { updated: 3, failed: 0 })

    expect(result.current.isRefreshing).toBe(false)
    expect(push).toHaveBeenCalledWith('configTab.refreshChannelsMetadataSuccess')
  })

  it('pushes a partial toast when some channels fail', () => {
    renderHook(() => useChannelsMetadataRefresh(), { wrapper })

    emit('channels:metadata-complete', { updated: 2, failed: 1 })

    expect(push).toHaveBeenCalledWith('configTab.refreshChannelsMetadataPartial')
  })

  it('pushes a dedicated toast when there is nothing to refresh', () => {
    renderHook(() => useChannelsMetadataRefresh(), { wrapper })

    emit('channels:metadata-complete', { updated: 0, failed: 0 })

    expect(push).toHaveBeenCalledWith('configTab.refreshChannelsMetadataEmpty')
  })

  it('resets the refreshing state when the socket disconnects', () => {
    const { result } = renderHook(() => useChannelsMetadataRefresh(), { wrapper })

    emit('channels:metadata-progress', { current: 1, total: 3 })
    expect(result.current.isRefreshing).toBe(true)

    emit('disconnect', undefined)
    expect(result.current.isRefreshing).toBe(false)
  })

  it('surfaces an error toast when the trigger request fails', async () => {
    refreshAllChannelsMetadata.mockRejectedValue(new Error('network'))
    const { result } = renderHook(() => useChannelsMetadataRefresh(), { wrapper })

    await act(async () => {
      result.current.trigger()
    })

    expect(push).toHaveBeenCalledWith('configTab.refreshChannelsMetadataError', 'error')
    expect(result.current.isRefreshing).toBe(false)
  })
})
