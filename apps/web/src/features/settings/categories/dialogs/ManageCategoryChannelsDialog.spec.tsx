import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Channel } from '@shared/schemas/channel.schema'
import type { Category } from '@shared/schemas/category.schema'
import { useChannels } from '@/api/channels'
import { useSetCategoryChannels } from '@/api/categories'
import { ManageCategoryChannelsDialog } from '@/features/settings/categories/dialogs/ManageCategoryChannelsDialog'

const mockMutate = vi.fn()
const mockPush = vi.fn()

vi.mock('@/api/channels', () => ({
  useChannels: vi.fn(),
}))

vi.mock('@/api/categories', () => ({
  useSetCategoryChannels: vi.fn(),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

const mockUseChannels = vi.mocked(useChannels)
const mockUseSetCategoryChannels = vi.mocked(useSetCategoryChannels)

const category: Category = {
  id: 10,
  name: 'Tech',
  position: 0,
  muted: false,
  channelCount: 1,
  videoCount: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
}

const channels: Channel[] = [
  {
    id: 1,
    name: 'Alpha Channel',
    avatarUrl: 'https://example.com/alpha.jpg',
    bannerUrl: null,
    categoryIds: [10],
    muted: false,
    filterShorts: false,
    filterLive: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    youtubeChannelId: 'UCalpha',
  },
  {
    id: 2,
    name: 'Beta Channel',
    avatarUrl: null,
    bannerUrl: null,
    categoryIds: [],
    muted: false,
    filterShorts: false,
    filterLive: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    youtubeChannelId: 'UCbeta',
  },
]

function renderDialog() {
  return render(<ManageCategoryChannelsDialog category={category} onClose={vi.fn()} />)
}

describe('ManageCategoryChannelsDialog', () => {
  beforeEach(() => {
    mockMutate.mockReset()
    mockPush.mockReset()
    mockUseChannels.mockReturnValue({ data: channels } as ReturnType<typeof useChannels>)
    mockUseSetCategoryChannels.mockReturnValue({
      mutate: mockMutate,
      isPending: false,
    } as unknown as ReturnType<typeof useSetCategoryChannels>)
  })

  it('shows each channel avatar next to its name', () => {
    renderDialog()

    const avatarImage = document.body.querySelector('img[src="https://example.com/alpha.jpg"]')
    expect(avatarImage).toBeInTheDocument()
    expect(screen.getByText('Beta Channel').previousElementSibling).toHaveTextContent('B')
  })

  it('keeps category assignment behavior unchanged when saving selections', async () => {
    const user = userEvent.setup()
    renderDialog()

    await user.click(screen.getByRole('checkbox', { name: 'Beta Channel' }))
    await user.click(
      screen.getByRole('button', { name: 'manageCategoryChannelsDialog.saveButton' }),
    )

    expect(mockMutate).toHaveBeenCalledWith(
      { id: 10, channelIds: [1, 2] },
      expect.objectContaining({
        onSuccess: expect.any(Function),
        onError: expect.any(Function),
      }),
    )
  })

  it('filters channels by name without changing existing selections', async () => {
    const user = userEvent.setup()
    renderDialog()

    await user.type(
      screen.getByRole('searchbox', { name: 'manageCategoryChannelsDialog.searchAriaLabel' }),
      'beta',
    )

    expect(screen.queryByText('Alpha Channel')).not.toBeInTheDocument()
    expect(screen.getByText('Beta Channel')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'manageCategoryChannelsDialog.saveButton' }),
    )

    expect(mockMutate).toHaveBeenCalledWith(
      { id: 10, channelIds: [1] },
      expect.objectContaining({
        onSuccess: expect.any(Function),
        onError: expect.any(Function),
      }),
    )
  })
})
