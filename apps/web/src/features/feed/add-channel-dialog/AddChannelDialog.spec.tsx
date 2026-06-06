import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Category } from '@shared/schemas/category.schema'
import { AddChannelDialog } from './AddChannelDialog'

const mockMutate = vi.fn()
const mockPush = vi.fn()
let mockCategories: Category[] = []

vi.mock('@/api/channels', () => ({
  useCreateChannel: () => ({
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

vi.mock('@/lib/youtube', () => ({
  normalizeYoutubeChannelInput: (input: string) => (input ? input : null),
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

describe('AddChannelDialog', () => {
  beforeEach(() => {
    mockMutate.mockReset()
    mockPush.mockReset()
    mockCategories = []
  })

  it('hides the category select when no categories exist', () => {
    mockCategories = []
    render(<AddChannelDialog onClose={vi.fn()} />)

    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it('shows the category select when categories exist', () => {
    mockCategories = categories
    render(<AddChannelDialog onClose={vi.fn()} />)

    expect(screen.getByRole('combobox', { name: 'addChannelDialog.categoryLabel' })).toBeTruthy()
  })

  it('lists the available categories in the select', () => {
    mockCategories = categories
    render(<AddChannelDialog onClose={vi.fn()} />)

    expect(screen.getByRole('option', { name: 'addChannelDialog.noCategory' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Tech' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Gaming' })).toBeTruthy()
  })

  it('submits without categoryId when "No category" is selected', async () => {
    mockCategories = categories
    const user = userEvent.setup()
    render(<AddChannelDialog onClose={vi.fn()} />)

    await user.type(screen.getByRole('textbox'), 'https://youtube.com/@test')
    await user.click(screen.getByRole('button', { name: 'common.add' }))

    expect(mockMutate).toHaveBeenCalledWith(
      { input: 'https://youtube.com/@test' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('submits with categoryId when a category is selected', async () => {
    mockCategories = categories
    const user = userEvent.setup()
    render(<AddChannelDialog onClose={vi.fn()} />)

    await user.type(screen.getByRole('textbox'), 'https://youtube.com/@test')
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'addChannelDialog.categoryLabel' }),
      '1',
    )
    await user.click(screen.getByRole('button', { name: 'common.add' }))

    expect(mockMutate).toHaveBeenCalledWith(
      { input: 'https://youtube.com/@test', categoryId: 1 },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })
})
