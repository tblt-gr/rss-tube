import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import type { Channel } from '@shared/schemas/channel.schema'
import type { ChannelFilter } from '@shared/schemas/channel-filter.schema'
import { useSearchStore } from '@/stores/search-store'
import { ChannelsTab } from '@/features/settings/channels/ChannelsTab'

const updateChannelMock = vi.fn()
const useChannelsPaginatedMock = vi.fn()
const metadataTriggerMock = vi.fn()
let metadataRefreshState = {
  trigger: metadataTriggerMock,
  isRefreshing: false,
  progress: { current: 0, total: 0 },
}

const channelFilters: ChannelFilter[] = [
  {
    id: 1,
    channelId: 1,
    field: 'TITLE',
    mode: 'BLACKLIST',
    expressions: ['ads'],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 2,
    channelId: 1,
    field: 'DESCRIPTION',
    mode: 'WHITELIST',
    expressions: ['tutorial'],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 3,
    channelId: 1,
    field: 'TITLE',
    mode: 'BLACKLIST',
    expressions: ['sponsor'],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
]

const useChannelFiltersMock = vi.fn(() => ({ data: channelFilters, isLoading: false }))

const channels: Channel[] = [
  {
    id: 1,
    youtubeChannelId: 'alpha-id',
    name: 'Alpha Channel',
    avatarUrl: null,
    bannerUrl: null,
    categoryIds: [],
    muted: false,
    filterShorts: false,
    filterLive: false,
    filterPreviews: channelFilters,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
]

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, string>) => {
      if (params?.field && params?.expression) {
        return `${key}:${params.field}:${params.expression}`
      }
      if (params?.field) return `${key}:${params.field}`
      if (params?.name) return `${key}:${params.name}`
      return key
    },
  }),
}))

vi.mock('@/api/channels', () => ({
  useChannelsPaginated: (...args: unknown[]) => useChannelsPaginatedMock(...args),
  useDeleteChannel: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateChannel: () => ({ mutate: updateChannelMock }),
  useRefreshChannelMetadata: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock('@/hooks/use-channels-metadata-refresh', () => ({
  useChannelsMetadataRefresh: () => metadataRefreshState,
}))

vi.mock('@/hooks/use-infinite-scroll', () => ({
  useInfiniteScroll: () => ({ current: null }),
}))

vi.mock('@/api/channel-filters', () => ({
  useChannelFilters: () => useChannelFiltersMock(),
  useDeleteChannelFilter: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: () => vi.fn(),
}))

vi.mock('@/hooks/use-channel-navigate', () => ({
  useChannelNavigate: () => vi.fn(),
}))

function renderWithClient(node: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(<QueryClientProvider client={queryClient}>{node}</QueryClientProvider>)
}

describe('ChannelsTab', () => {
  beforeEach(() => {
    updateChannelMock.mockReset()
    metadataTriggerMock.mockReset()
    metadataRefreshState = {
      trigger: metadataTriggerMock,
      isRefreshing: false,
      progress: { current: 0, total: 0 },
    }
    useChannelFiltersMock.mockClear()
    useChannelsPaginatedMock.mockReturnValue({ channels, isLoading: false })
    useSearchStore.setState({ searchQuery: '' })
  })

  afterEach(() => {
    useSearchStore.setState({ searchQuery: '' })
  })

  it('shows the first two channel filters with field and mode details in the row', () => {
    renderWithClient(<ChannelsTab />)

    const row = screen.getByRole('listitem')

    expect(within(row).getByText('channelFiltersDialog.fieldTitle')).toBeInTheDocument()
    expect(within(row).getByText('channelsTab.filterPreviewBlacklistAction')).toBeInTheDocument()
    expect(within(row).getByText('ads')).toBeInTheDocument()
    expect(within(row).getByText('channelFiltersDialog.fieldDescription')).toBeInTheDocument()
    expect(within(row).getByText('channelsTab.filterPreviewWhitelistAction')).toBeInTheDocument()
    expect(within(row).getByText('tutorial')).toBeInTheDocument()
    const firstFilter = within(row).getByText('ads').closest('span')
    const overflowMarker = within(row).getByText('...')
    const blacklistAction = within(row).getByText('channelsTab.filterPreviewBlacklistAction')
    const blacklistExpression = within(row).getByText('ads')

    expect(blacklistAction.tagName).not.toBe('STRONG')
    expect(blacklistExpression.tagName).toBe('STRONG')
    expect(overflowMarker).toBeInTheDocument()
    expect(overflowMarker.className).not.toBe(firstFilter?.className)
    expect(within(row).queryByText('sponsor')).not.toBeInTheDocument()
    expect(useChannelFiltersMock).not.toHaveBeenCalled()
  })

  it('opens channel actions from a three-dot menu in the requested order', async () => {
    const user = userEvent.setup()
    renderWithClient(<ChannelsTab />)

    await user.click(screen.getByRole('button', { name: 'common.moreOptions' }))

    const menu = screen.getByRole('menu', { name: 'channelsTab.actionsMenuLabel:Alpha Channel' })
    const items = within(menu).getAllByRole('menuitem')

    expect(items.map((item) => item.textContent)).toEqual([
      'channelsTab.filtersButton',
      'channelsTab.muteButton',
      'channelsTab.refreshMetadataButton',
      'channelsTab.editButton',
      'channelsTab.deleteButton',
    ])
  })

  it('keeps the filters action available from the menu', async () => {
    const user = userEvent.setup()
    renderWithClient(<ChannelsTab />)

    await user.click(screen.getByRole('button', { name: 'common.moreOptions' }))
    await user.click(screen.getByRole('menuitem', { name: 'channelsTab.filtersButton' }))

    expect(
      screen.getByRole('dialog', { name: 'channelFiltersDialog.title:Alpha Channel' }),
    ).toBeInTheDocument()
  })

  it('keeps the edit action available from the menu', async () => {
    const user = userEvent.setup()
    renderWithClient(<ChannelsTab />)

    await user.click(screen.getByRole('button', { name: 'common.moreOptions' }))
    await user.click(screen.getByRole('menuitem', { name: 'channelsTab.editButton' }))

    expect(screen.getByRole('dialog', { name: 'editChannelDialog.title' })).toBeInTheDocument()
  })

  it('keeps the mute action available from the menu', async () => {
    const user = userEvent.setup()
    renderWithClient(<ChannelsTab />)

    await user.click(screen.getByRole('button', { name: 'common.moreOptions' }))
    await user.click(screen.getByRole('menuitem', { name: 'channelsTab.muteButton' }))

    expect(updateChannelMock).toHaveBeenCalledWith(
      { id: 1, muted: true },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('keeps the delete action available from the menu', async () => {
    const user = userEvent.setup()
    renderWithClient(<ChannelsTab />)

    await user.click(screen.getByRole('button', { name: 'common.moreOptions' }))
    await user.click(screen.getByRole('menuitem', { name: 'channelsTab.deleteButton' }))

    expect(screen.getByRole('dialog', { name: 'deleteChannelDialog.title' })).toBeInTheDocument()
  })

  it('triggers a bulk metadata refresh when the header button is clicked', async () => {
    const user = userEvent.setup()
    renderWithClient(<ChannelsTab />)

    await user.click(screen.getByRole('button', { name: 'channelsTab.refreshAllMetadataButton' }))

    expect(metadataTriggerMock).toHaveBeenCalledTimes(1)
  })

  it('disables the refresh button and shows progress while refreshing', () => {
    metadataRefreshState = {
      trigger: metadataTriggerMock,
      isRefreshing: true,
      progress: { current: 2, total: 5 },
    }
    renderWithClient(<ChannelsTab />)

    const button = screen.getByRole('button', { name: 'channelsTab.refreshAllMetadataLoading' })
    expect(button).toBeDisabled()
  })

  it('passes search query from store to useChannelsPaginated', () => {
    useSearchStore.setState({ searchQuery: 'alpha' })
    renderWithClient(<ChannelsTab />)
    expect(useChannelsPaginatedMock).toHaveBeenCalledWith(undefined, 'alpha')
  })

  it('resets search query on unmount', () => {
    useSearchStore.setState({ searchQuery: 'alpha' })
    const { unmount } = renderWithClient(<ChannelsTab />)
    unmount()
    expect(useSearchStore.getState().searchQuery).toBe('')
  })
})
