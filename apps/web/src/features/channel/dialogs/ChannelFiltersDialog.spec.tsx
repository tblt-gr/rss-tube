import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Channel } from '@shared/schemas/channel.schema.ts'
import type { ChannelFilter } from '@shared/schemas/channel-filter.schema.ts'
import { ChannelFiltersDialog } from '@/features/channel/dialogs/ChannelFiltersDialog.tsx'

const deleteChannelFilterMock = vi.fn()
const updateChannelFilterMock = vi.fn()
const pushMock = vi.fn()
let isUpdatePending = false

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
    isEnabled: true,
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
  useCreateChannelFilter: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateChannelFilter: () => ({
    mutate: updateChannelFilterMock,
    isPending: isUpdatePending,
  }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: () => pushMock,
}))

describe('ChannelFiltersDialog', () => {
  beforeEach(() => {
    deleteChannelFilterMock.mockReset()
    updateChannelFilterMock.mockReset()
    pushMock.mockReset()
    isUpdatePending = false
    filters[0].isEnabled = true
  })

  const openMenu = async () => {
    const user = userEvent.setup()
    render(<ChannelFiltersDialog channel={channel} onClose={vi.fn()} />)
    await user.click(
      within(screen.getByRole('listitem')).getByRole('button', { name: 'common.moreOptions' }),
    )
    return user
  }

  describe.each([
    {
      isEnabled: true,
      action: 'channelFiltersDialog.disableFilter',
      toast: 'toast.filterDisabled',
    },
    {
      isEnabled: false,
      action: 'channelFiltersDialog.enableFilter',
      toast: 'toast.filterEnabled',
    },
  ])('when the filter enabled state is $isEnabled', ({ isEnabled, action, toast }) => {
    beforeEach(() => {
      filters[0].isEnabled = isEnabled
    })

    it('offers edit, the toggle, then delete', async () => {
      await openMenu()

      expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
        'channelFiltersDialog.editFilter',
        action,
        'channelFiltersDialog.deleteFilter',
      ])
    })

    it('patches only the enabled state, closes the menu and confirms', async () => {
      const user = await openMenu()

      await user.click(screen.getByRole('menuitem', { name: action }))

      expect(updateChannelFilterMock).toHaveBeenCalledWith(
        { filterId: 7, dto: { isEnabled: !isEnabled } },
        expect.anything(),
      )
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
      updateChannelFilterMock.mock.calls[0][1].onSuccess()
      expect(pushMock).toHaveBeenCalledWith(toast)
    })

    it('reports a failed toggle', async () => {
      const user = await openMenu()

      await user.click(screen.getByRole('menuitem', { name: action }))
      updateChannelFilterMock.mock.calls[0][1].onError()

      expect(pushMock).toHaveBeenCalledWith('common.error', 'error')
    })
  })

  it('shows the disabled status only for a disabled filter', () => {
    const { rerender } = render(<ChannelFiltersDialog channel={channel} onClose={vi.fn()} />)
    expect(screen.queryByText('channelFiltersDialog.disabledStatus')).not.toBeInTheDocument()

    filters[0].isEnabled = false
    rerender(<ChannelFiltersDialog channel={channel} onClose={vi.fn()} />)

    expect(screen.getByText('channelFiltersDialog.disabledStatus')).toBeInTheDocument()
  })

  it('disables the toggle while an update is pending', async () => {
    isUpdatePending = true
    await openMenu()

    expect(
      screen.getByRole('menuitem', { name: 'channelFiltersDialog.disableFilter' }),
    ).toBeDisabled()
  })

  it('does not re-enable a disabled filter when saving its edits', async () => {
    filters[0].isEnabled = false
    const user = await openMenu()

    await user.click(screen.getByRole('menuitem', { name: 'channelFiltersDialog.editFilter' }))
    await user.click(screen.getByRole('button', { name: 'channelFiltersDialog.saveFilter' }))

    expect(updateChannelFilterMock).toHaveBeenCalledWith(
      { filterId: 7, dto: { field: 'TITLE', mode: 'BLACKLIST', expressions: ['ads'] } },
      expect.anything(),
    )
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
