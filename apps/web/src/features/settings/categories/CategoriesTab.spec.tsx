import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { CategoriesTab } from '@/features/settings/categories/CategoriesTab'
import styles from './CategoriesTab.module.css'

const mockPush = vi.fn()
const mockReorder = vi.fn()
const mockSetMute = vi.fn()

const mockCategories = [
  { id: 1, name: 'Alpha', position: 0, channelCount: 11, muted: false },
  { id: 2, name: 'Beta', position: 1, channelCount: 2, muted: false },
  { id: 3, name: 'Gamma', position: 2, channelCount: 1, muted: false },
]

const mockChannels = Array.from({ length: 12 }, (_, index) => ({
  id: index + 1,
  name: `Channel ${index + 1}`,
  avatarUrl: `https://example.com/channel-${index + 1}.jpg`,
  categoryIds: index < 11 ? [1] : [2],
  muted: false,
  filterShorts: false,
  filterLive: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  youtubeChannelId: `UC${index + 1}`,
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

vi.mock('@/api/categories', () => ({
  useCategories: () => ({ data: mockCategories, isLoading: false }),
  useReorderCategories: () => ({ mutate: mockReorder }),
  useSetCategoryMute: () => ({ mutate: mockSetMute }),
}))

vi.mock('@/api/channels', () => ({
  useChannels: () => ({ data: mockChannels }),
}))

vi.mock('./dialogs/CreateCategoryDialog', () => ({
  CreateCategoryDialog: () => null,
}))

vi.mock('./dialogs/RenameCategoryDialog', () => ({
  RenameCategoryDialog: () => null,
}))

vi.mock('./dialogs/DeleteCategoryDialog', () => ({
  DeleteCategoryDialog: () => null,
}))

vi.mock('./dialogs/ManageCategoryChannelsDialog', () => ({
  ManageCategoryChannelsDialog: () => null,
}))

function renderTab() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <CategoriesTab />
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('CategoriesTab', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockReorder.mockReset()
    mockSetMute.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shifts impacted rows while dragging toward an upper position', () => {
    renderTab()
    const rows = screen.getAllByRole('listitem')
    const handles = screen.getAllByRole('button', { name: 'categoriesTab.dragHandleAriaLabel' })

    fireEvent.dragStart(handles[2], {
      dataTransfer: { effectAllowed: '', setData: vi.fn(), setDragImage: vi.fn() },
    })
    fireEvent.dragOver(rows[0], { clientY: 0, dataTransfer: { dropEffect: '' } })

    expect(rows[0]).toHaveAttribute('data-preview-shift', 'down')
    expect(rows[1]).toHaveAttribute('data-preview-shift', 'down')
  })

  it('shows the first ten category channel avatars followed by the total channel count', () => {
    renderTab()
    const rows = screen.getAllByRole('listitem')
    const alphaRow = within(rows[0])

    for (let index = 1; index <= 10; index += 1) {
      expect(alphaRow.getByRole('img', { name: `Channel ${index}` })).toHaveAttribute(
        'src',
        `https://example.com/channel-${index}.jpg`,
      )
    }

    expect(alphaRow.queryByRole('img', { name: 'Channel 11' })).not.toBeInTheDocument()
    expect(alphaRow.getByText('+1')).toBeInTheDocument()
    expect(alphaRow.getByText('(11)')).toBeInTheDocument()
    expect(alphaRow.queryByText('categoriesTab.channelCount')).not.toBeInTheDocument()
  })

  it('uses the full row as drag preview image', () => {
    renderTab()
    const rows = screen.getAllByRole('listitem')
    const handle = screen.getAllByRole('button', { name: 'categoriesTab.dragHandleAriaLabel' })[0]
    const dataTransfer = {
      effectAllowed: '',
      setData: vi.fn(),
      setDragImage: vi.fn(),
    }

    fireEvent.dragStart(handle, { dataTransfer })

    const preview = dataTransfer.setDragImage.mock.calls[0]?.[0] as HTMLElement

    expect(preview).not.toBe(rows[0])
    expect(dataTransfer.setDragImage).toHaveBeenCalledWith(preview, 0, 0)
  })

  it('keeps category channel avatars constrained in the detached drag preview', () => {
    renderTab()
    const handle = screen.getAllByRole('button', { name: 'categoriesTab.dragHandleAriaLabel' })[0]
    const dataTransfer = {
      effectAllowed: '',
      setData: vi.fn(),
      setDragImage: vi.fn(),
    }

    fireEvent.dragStart(handle, { dataTransfer })

    const preview = dataTransfer.setDragImage.mock.calls[0]?.[0] as HTMLElement

    expect(preview.classList.contains(styles.dragPreview)).toBe(true)
  })

  it('delays category reorder briefly to show keyboard preview', () => {
    vi.useFakeTimers()
    renderTab()

    const handles = screen.getAllByRole('button', { name: 'categoriesTab.dragHandleAriaLabel' })
    fireEvent.keyDown(handles[0], { key: 'ArrowDown' })

    const rows = screen.getAllByRole('listitem')
    expect(rows[1]).toHaveAttribute('data-preview-shift', 'up')
    expect(mockReorder).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(140)
    })

    expect(mockReorder).toHaveBeenCalledWith({ orderedIds: [2, 1, 3] }, expect.any(Object))
  })

  it('moves category actions into a row menu', () => {
    renderTab()
    const alphaRow = within(screen.getAllByRole('listitem')[0])

    expect(
      alphaRow.queryByRole('button', { name: 'categoriesTab.muteButton' }),
    ).not.toBeInTheDocument()
    expect(
      alphaRow.queryByRole('button', { name: 'categoriesTab.manageChannelsButton' }),
    ).not.toBeInTheDocument()
    expect(
      alphaRow.queryByRole('button', { name: 'categoriesTab.renameButton' }),
    ).not.toBeInTheDocument()
    expect(
      alphaRow.queryByRole('button', { name: 'categoriesTab.deleteButton' }),
    ).not.toBeInTheDocument()

    fireEvent.click(alphaRow.getByRole('button', { name: 'common.moreOptions' }))

    const menu = within(screen.getByRole('menu', { name: 'categoriesTab.actionsMenuLabel' }))

    expect(menu.getByRole('menuitem', { name: 'categoriesTab.muteButton' })).toBeInTheDocument()
    expect(
      menu.getByRole('menuitem', { name: 'categoriesTab.manageChannelsButton' }),
    ).toBeInTheDocument()
    expect(menu.getByRole('menuitem', { name: 'categoriesTab.renameButton' })).toBeInTheDocument()
    expect(menu.getByRole('menuitem', { name: 'categoriesTab.deleteButton' })).toBeInTheDocument()
  })

  it('still drops on the full target row when drag cleanup has run', () => {
    vi.useFakeTimers()
    renderTab()
    const rows = screen.getAllByRole('listitem')
    const handles = screen.getAllByRole('button', { name: 'categoriesTab.dragHandleAriaLabel' })
    const dragData = new Map<string, string>()
    const dataTransfer = {
      effectAllowed: '',
      dropEffect: '',
      setData: vi.fn((type: string, value: string) => dragData.set(type, value)),
      getData: vi.fn((type: string) => dragData.get(type) ?? ''),
      setDragImage: vi.fn(),
    }

    fireEvent.dragStart(handles[0], { dataTransfer })
    fireEvent.dragOver(rows[1], { clientY: 0, dataTransfer })
    fireEvent.dragEnd(handles[0])
    act(() => {
      vi.runOnlyPendingTimers()
    })
    fireEvent.drop(rows[1], { clientY: 0, dataTransfer })

    expect(mockReorder).toHaveBeenCalledWith({ orderedIds: [2, 1, 3] }, expect.any(Object))
  })

  it('commits the last hovered row when the drop lands back on the dragged row', () => {
    renderTab()
    const rows = screen.getAllByRole('listitem')
    const handles = screen.getAllByRole('button', { name: 'categoriesTab.dragHandleAriaLabel' })
    const dataTransfer = {
      effectAllowed: '',
      dropEffect: '',
      setData: vi.fn(),
      setDragImage: vi.fn(),
    }

    fireEvent.dragStart(handles[0], { dataTransfer })
    fireEvent.dragOver(rows[1], { clientY: 0, dataTransfer })
    fireEvent.drop(rows[0], { clientY: 0, dataTransfer })

    expect(mockReorder).toHaveBeenCalledWith({ orderedIds: [2, 1, 3] }, expect.any(Object))
  })

  it('cancels the pending reorder when dragging back over the source row before drop', () => {
    renderTab()
    const rows = screen.getAllByRole('listitem')
    const handles = screen.getAllByRole('button', { name: 'categoriesTab.dragHandleAriaLabel' })
    const dataTransfer = {
      effectAllowed: '',
      dropEffect: '',
      setData: vi.fn(),
      setDragImage: vi.fn(),
    }

    fireEvent.dragStart(handles[0], { dataTransfer })
    fireEvent.dragOver(rows[1], { clientY: 0, dataTransfer })
    fireEvent.dragOver(rows[0], { clientY: 0, dataTransfer })
    fireEvent.drop(rows[0], { clientY: 0, dataTransfer })

    expect(mockReorder).not.toHaveBeenCalled()
  })

  it('cancels the pending reorder when dragging back over the source row before dragend', () => {
    renderTab()
    const rows = screen.getAllByRole('listitem')
    const handles = screen.getAllByRole('button', { name: 'categoriesTab.dragHandleAriaLabel' })
    const dataTransfer = {
      effectAllowed: '',
      dropEffect: '',
      setData: vi.fn(),
      setDragImage: vi.fn(),
    }

    fireEvent.dragStart(handles[0], { dataTransfer })
    fireEvent.dragOver(rows[1], { clientY: 0, dataTransfer })
    fireEvent.dragOver(rows[0], { clientY: 0, dataTransfer })
    fireEvent.dragEnd(handles[0])

    expect(mockReorder).not.toHaveBeenCalled()
  })

  it('commits the last hovered row from dragend when no drop event is handled', () => {
    renderTab()
    const rows = screen.getAllByRole('listitem')
    const handles = screen.getAllByRole('button', { name: 'categoriesTab.dragHandleAriaLabel' })
    const dataTransfer = {
      effectAllowed: '',
      dropEffect: '',
      setData: vi.fn(),
      setDragImage: vi.fn(),
    }

    fireEvent.dragStart(handles[0], { dataTransfer })
    fireEvent.dragOver(rows[1], { clientY: 0, dataTransfer })
    fireEvent.dragEnd(handles[0])

    expect(mockReorder).toHaveBeenCalledWith({ orderedIds: [2, 1, 3] }, expect.any(Object))
  })
})
