import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { queryKeys } from '@/lib/query-keys'
import { useDeleteChannel } from './channels'

const mocks = vi.hoisted(() => ({
  delete: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: {
    delete: mocks.delete,
  },
}))

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

describe('channel query invalidation', () => {
  beforeEach(() => {
    mocks.delete.mockReset()
  })

  it('removes alternate youtube id lookup caches after deleting a channel', async () => {
    mocks.delete.mockResolvedValue(undefined)
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const removeQueries = vi.spyOn(queryClient, 'removeQueries')

    const { result } = renderHook(() => useDeleteChannel(), {
      wrapper: createWrapper(queryClient),
    })

    result.current.mutate(42)

    await waitFor(() => expect(mocks.delete).toHaveBeenCalledWith('/channels/42'))

    expect(removeQueries).toHaveBeenCalledWith({ queryKey: queryKeys.channels.byYoutubeIdAll() })
  })
})
