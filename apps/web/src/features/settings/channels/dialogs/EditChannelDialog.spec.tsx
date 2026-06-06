import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Category } from '@shared/schemas/category.schema'
import type { Channel } from '@shared/schemas/channel.schema'
import { EditChannelDialog } from './EditChannelDialog'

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
  categoryId: null,
  muted: false,
  filterShorts: false,
  filterLive: false,
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
  youtubeChannelId: 'UC123',
}

const channelWithCategory: Channel = {
  ...channel,
  categoryId: 1,
}

describe('EditChannelDialog', () => {
  beforeEach(() => {
    mockMutate.mockReset()
    mockPush.mockReset()
    mockCategories = []
  })

  it('shows a disabled select when no categories exist', () => {
    mockCategories = []
    render(<EditChannelDialog channel={channel} onClose={vi.fn()} />)

    const select = screen.getByRole('combobox', { name: 'editChannelDialog.categoryLabel' })
    expect(select).toBeDisabled()
  })

  it('shows an enabled select with categories when categories exist', () => {
    mockCategories = categories
    render(<EditChannelDialog channel={channel} onClose={vi.fn()} />)

    const select = screen.getByRole('combobox', { name: 'editChannelDialog.categoryLabel' })
    expect(select).not.toBeDisabled()
    expect(screen.getByRole('option', { name: 'Tech' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Gaming' })).toBeInTheDocument()
  })

  it('pre-selects the current category when the channel has one', () => {
    mockCategories = categories
    render(<EditChannelDialog channel={channelWithCategory} onClose={vi.fn()} />)

    const select = screen.getByRole('combobox', {
      name: 'editChannelDialog.categoryLabel',
    }) as HTMLSelectElement
    expect(select.value).toBe('1')
  })

  it('submits with categoryId null when "No category" is selected', async () => {
    mockCategories = categories
    const user = userEvent.setup()
    render(<EditChannelDialog channel={channel} onClose={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'editChannelDialog.saveButton' }))

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7, categoryId: null }),
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('submits with the selected categoryId', async () => {
    mockCategories = categories
    const user = userEvent.setup()
    render(<EditChannelDialog channel={channel} onClose={vi.fn()} />)

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'editChannelDialog.categoryLabel' }),
      '2',
    )
    await user.click(screen.getByRole('button', { name: 'editChannelDialog.saveButton' }))

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7, categoryId: 2 }),
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('submits with categoryId null when "No category" is chosen after having a category', async () => {
    mockCategories = categories
    const user = userEvent.setup()
    render(<EditChannelDialog channel={channelWithCategory} onClose={vi.fn()} />)

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'editChannelDialog.categoryLabel' }),
      '',
    )
    await user.click(screen.getByRole('button', { name: 'editChannelDialog.saveButton' }))

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7, categoryId: null }),
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })
})
