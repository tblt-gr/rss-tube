import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Channel } from '@shared/schemas/channel.schema.ts'
import type { ChannelFilter } from '@shared/schemas/channel-filter.schema.ts'
import { ChannelFiltersDialog } from '@/features/channel/dialogs/ChannelFiltersDialog.tsx'

const deleteChannelFilterMock = vi.fn()

const channel: Channel = {
  id: 42,
  youtubeChannelId: 'alpha-id',
  name: 'Alpha Channel',
  avatarUrl: null,
  bannerUrl: null,
  categoryIds: [],
  muted: false,
  filterShorts: false,
  filterLive: false,
  filterPreviews: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const filters: ChannelFilter[] = [
  {
    id: 7,
    channelId: 42,
    field: 'TITLE',
    mode: 'BLACKLIST',
    expressions: ['ads'],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
]

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, string>) => {
      if (params?.name) return `${key}:${params.name}`
      return key
    },
  }),
}))

vi.mock('@/api/channel-filters', () => ({
  useChannelFilters: () => ({ data: filters, isLoading: false }),
  useDeleteChannelFilter: () => ({ mutate: deleteChannelFilterMock, isPending: false }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: () => vi.fn(),
}))

describe('ChannelFiltersDialog', () => {
  beforeEach(() => {
    deleteChannelFilterMock.mockReset()
  })

  it('asks for confirmation before deleting a channel filter', async () => {
    const user = userEvent.setup()
    render(<ChannelFiltersDialog channel={channel} onClose={vi.fn()} />)

    const row = screen.getByRole('listitem')
    await user.click(within(row).getByRole('button', { name: 'common.moreOptions' }))
    await user.click(screen.getByRole('menuitem', { name: 'channelFiltersDialog.deleteFilter' }))

    expect(deleteChannelFilterMock).not.toHaveBeenCalled()
    expect(
      screen.getByRole('dialog', { name: 'deleteFilterDialog.channelTitle' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'common.delete' }))

    expect(deleteChannelFilterMock).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        onSuccess: expect.any(Function),
        onError: expect.any(Function),
      }),
    )
  })
})
