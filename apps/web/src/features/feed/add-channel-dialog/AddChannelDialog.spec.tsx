import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Category } from '@shared/schemas/category.schema'
import { AddChannelDialog } from './AddChannelDialog'

const mockMutate = vi.fn()
const mockPush = vi.fn()
let mockCategories: Category[] = []
let mockIsLoading = false

vi.mock('@/api/channels', () => ({
  useCreateChannel: () => ({
    mutate: mockMutate,
    isPending: false,
  }),
}))

vi.mock('@/api/categories', () => ({
  useCategories: () => ({ data: mockCategories, isLoading: mockIsLoading }),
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
    mockIsLoading = false
  })

  it('shows a disabled select when no categories exist', () => {
    mockCategories = []
    render(<AddChannelDialog onClose={vi.fn()} />)

    const select = screen.getByRole('combobox', { name: 'addChannelDialog.categoryLabel' })
    expect(select).toBeDisabled()
  })

  it('shows a disabled select while categories are loading', () => {
    mockIsLoading = true
    render(<AddChannelDialog onClose={vi.fn()} />)

    const select = screen.getByRole('combobox', { name: 'addChannelDialog.categoryLabel' })
    expect(select).toBeDisabled()
  })

  it('shows an enabled select when categories exist', () => {
    mockCategories = categories
    render(<AddChannelDialog onClose={vi.fn()} />)

    expect(screen.getByRole('combobox', { name: 'addChannelDialog.categoryLabel' })).toBeInTheDocument()
  })

  it('lists the available categories in the select', () => {
    mockCategories = categories
    render(<AddChannelDialog onClose={vi.fn()} />)

    expect(screen.getByRole('option', { name: 'addChannelDialog.noCategory' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Tech' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Gaming' })).toBeInTheDocument()
  })

  it('submits with empty categoryIds when "No category" is selected', async () => {
    mockCategories = categories
    const user = userEvent.setup()
    render(<AddChannelDialog onClose={vi.fn()} />)

    await user.type(screen.getByRole('textbox'), 'https://youtube.com/@test')
    await user.click(screen.getByRole('button', { name: 'common.add' }))

    expect(mockMutate).toHaveBeenCalledWith(
      { input: 'https://youtube.com/@test', categoryIds: [] },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('submits with categoryIds when a category is selected', async () => {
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
      { input: 'https://youtube.com/@test', categoryIds: [1] },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })
})
