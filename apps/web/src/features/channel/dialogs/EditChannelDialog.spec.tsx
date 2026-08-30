import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Category } from '@shared/schemas/category.schema.ts'
import type { Channel } from '@shared/schemas/channel.schema.ts'
import { EditChannelDialog } from '@/features/channel/dialogs/EditChannelDialog.tsx'

const mockMutate = vi.fn()
const mockPush = vi.fn()
let mockCategories: Category[] | undefined = []

vi.mock('@/api/channels', () => ({
  useUpdateChannel: () => ({
    mutate: mockMutate,
    isPending: false,
  }),
}))

vi.mock('@/api/categories', () => ({
  useCategories: () => ({ data: mockCategories }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

const categories: Category[] = [
  {
    id: 1,
    name: 'Tech',
    position: 0,
    muted: false,
    channelCount: 2,
    videoCount: 10,
    createdAt: '2024-01-01T00:00:00.000Z',
  },
  {
    id: 2,
    name: 'Gaming',
    position: 1,
    muted: false,
    channelCount: 1,
    videoCount: 5,
    createdAt: '2024-01-01T00:00:00.000Z',
  },
]

const channel: Channel = {
  id: 7,
  name: 'My Channel',
  avatarUrl: null,
  bannerUrl: null,
  categoryIds: [],
  muted: false,
  filterShorts: false,
  filterLive: false,
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
  youtubeChannelId: 'UC123',
}

const channelWithCategory: Channel = {
  ...channel,
  categoryIds: [1],
}

describe('EditChannelDialog', () => {
  beforeEach(() => {
    mockMutate.mockReset()
    mockPush.mockReset()
    mockCategories = []
  })

  it('shows no category checkboxes when no categories exist', () => {
    mockCategories = []
    render(<EditChannelDialog channel={channel} onClose={vi.fn()} />)

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('shows category checkboxes when categories exist', () => {
    mockCategories = categories
    render(<EditChannelDialog channel={channel} onClose={vi.fn()} />)

    expect(screen.getByRole('checkbox', { name: 'Tech' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Gaming' })).not.toBeChecked()
  })

  it('pre-checks the current categories when the channel has some', () => {
    mockCategories = categories
    render(<EditChannelDialog channel={channelWithCategory} onClose={vi.fn()} />)

    expect(screen.getByRole('checkbox', { name: 'Tech' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Gaming' })).not.toBeChecked()
  })

  it('submits with empty categoryIds when no category is selected', async () => {
    mockCategories = categories
    const user = userEvent.setup()
    render(<EditChannelDialog channel={channel} onClose={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'editChannelDialog.saveButton' }))

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7, categoryIds: [] }),
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('submits the edited banner URL', async () => {
    const user = userEvent.setup()
    render(<EditChannelDialog channel={channel} onClose={vi.fn()} />)

    await user.type(
      screen.getByRole('textbox', { name: 'editChannelDialog.bannerLabel' }),
      'https://example.com/banner.jpg',
    )
    await user.click(screen.getByRole('button', { name: 'editChannelDialog.saveButton' }))

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({ bannerUrl: 'https://example.com/banner.jpg' }),
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('submits null when the banner URL is empty', async () => {
    const user = userEvent.setup()
    const channelWithBanner = {
      ...channel,
      bannerUrl: 'https://example.com/current-banner.jpg',
    }
    render(<EditChannelDialog channel={channelWithBanner} onClose={vi.fn()} />)

    await user.clear(screen.getByRole('textbox', { name: 'editChannelDialog.bannerLabel' }))
    await user.click(screen.getByRole('button', { name: 'editChannelDialog.saveButton' }))

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({ bannerUrl: null }),
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('submits with the selected categoryIds', async () => {
    mockCategories = categories
    const user = userEvent.setup()
    render(<EditChannelDialog channel={channel} onClose={vi.fn()} />)

    await user.click(screen.getByRole('checkbox', { name: 'Gaming' }))
    await user.click(screen.getByRole('button', { name: 'editChannelDialog.saveButton' }))

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7, categoryIds: [2] }),
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('submits with empty categoryIds after unchecking all categories', async () => {
    mockCategories = categories
    const user = userEvent.setup()
    render(<EditChannelDialog channel={channelWithCategory} onClose={vi.fn()} />)

    await user.click(screen.getByRole('checkbox', { name: 'Tech' }))
    await user.click(screen.getByRole('button', { name: 'editChannelDialog.saveButton' }))

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7, categoryIds: [] }),
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })
})
