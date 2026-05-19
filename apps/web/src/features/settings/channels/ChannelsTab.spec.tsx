import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import type { Channel } from '@shared/schemas/channel.schema'
import type { ChannelFilter } from '@shared/schemas/channel-filter.schema'
import { ChannelsTab } from './ChannelsTab'

const updateChannelMock = vi.fn()

const channels: Channel[] = [
  {
    id: 1,
    youtubeChannelId: 'alpha-id',
    name: 'Alpha Channel',
    avatarUrl: null,
    categoryId: null,
    muted: false,
    filterShorts: false,
    filterLive: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
]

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

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, string>) => {
      if (params?.field && params?.expression) {
        return `${key}:${params.field}:${params.expression}`
      }
      if (params?.name) return `${key}:${params.name}`
      return key
    },
  }),
}))

vi.mock('@/api/channels', () => ({
  useChannels: () => ({ data: channels, isLoading: false }),
  useDeleteChannel: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateChannel: () => ({ mutate: updateChannelMock }),
}))

vi.mock('@/api/channel-filters', () => ({
  useChannelFilters: () => ({ data: channelFilters, isLoading: false }),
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
  })

  it('shows the first two channel filters with field and mode details in the row', () => {
    renderWithClient(<ChannelsTab />)

    const row = screen.getByRole('listitem')

    expect(
      within(row).getByText(
        'channelsTab.filterPreviewBlacklist:channelFiltersDialog.fieldTitle:ads',
      ),
    ).toBeInTheDocument()
    expect(
      within(row).getByText(
        'channelsTab.filterPreviewWhitelist:channelFiltersDialog.fieldDescription:tutorial',
      ),
    ).toBeInTheDocument()
    const firstFilter = within(row).getByText(
      'channelsTab.filterPreviewBlacklist:channelFiltersDialog.fieldTitle:ads',
    )
    const overflowMarker = within(row).getByText('...')

    expect(overflowMarker).toBeInTheDocument()
    expect(overflowMarker.className).not.toBe(firstFilter.className)
    expect(within(row).queryByText('sponsor')).not.toBeInTheDocument()
  })

  it('opens channel actions from a three-dot menu in the requested order', async () => {
    const user = userEvent.setup()
    renderWithClient(<ChannelsTab />)

    await user.click(screen.getByRole('button', { name: 'common.moreOptions' }))

    const menu = screen.getByRole('menu', { name: 'channelsTab.actionsMenuLabel:Alpha Channel' })
    const items = within(menu).getAllByRole('menuitem')

    expect(items.map((item) => item.textContent)).toEqual([
      'channelsTab.filtersButton',
      'channelsTab.editButton',
      'channelsTab.muteButton',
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
})
