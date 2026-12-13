import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GlobalFilter } from '@shared/schemas/global-filter.schema'
import { GlobalFiltersTab } from '@/features/settings/global-filters/GlobalFiltersTab'

const deleteGlobalFilterMock = vi.fn()
const updateGlobalFilterMock = vi.fn()
const pushMock = vi.fn()
let isUpdatePending = false

const filters: GlobalFilter[] = [
  {
    id: 7,
    field: 'TITLE',
    expressions: ['ads'],
    isEnabled: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
]

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}))

vi.mock('@/api/global-filters', () => ({
  useGlobalFilters: () => ({ data: filters, isLoading: false }),
  useDeleteGlobalFilter: () => ({ mutate: deleteGlobalFilterMock, isPending: false }),
  useCreateGlobalFilter: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateGlobalFilter: () => ({ mutate: updateGlobalFilterMock, isPending: isUpdatePending }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: () => pushMock,
}))

describe('GlobalFiltersTab', () => {
  beforeEach(() => {
    deleteGlobalFilterMock.mockReset()
    updateGlobalFilterMock.mockReset()
    pushMock.mockReset()
    isUpdatePending = false
    filters[0].isEnabled = true
  })

  const openMenu = () => {
    render(<GlobalFiltersTab />)
    fireEvent.click(
      within(screen.getByRole('listitem')).getByRole('button', { name: 'common.moreOptions' }),
    )
  }

  describe.each([
    { isEnabled: true, action: 'globalFiltersTab.disableFilter', toast: 'toast.filterDisabled' },
    { isEnabled: false, action: 'globalFiltersTab.enableFilter', toast: 'toast.filterEnabled' },
  ])('when the filter enabled state is $isEnabled', ({ isEnabled, action, toast }) => {
    beforeEach(() => {
      filters[0].isEnabled = isEnabled
    })

    it('offers edit, the toggle, then delete', () => {
      openMenu()

      expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
        'globalFiltersTab.editFilter',
        action,
        'globalFiltersTab.deleteFilter',
      ])
    })

    it('patches only the enabled state, closes the menu and confirms', () => {
      openMenu()

      fireEvent.click(screen.getByRole('menuitem', { name: action }))

      expect(updateGlobalFilterMock).toHaveBeenCalledWith(
        { id: 7, dto: { isEnabled: !isEnabled } },
        expect.anything(),
      )
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
      updateGlobalFilterMock.mock.calls[0][1].onSuccess()
      expect(pushMock).toHaveBeenCalledWith(toast)
    })

    it('reports a failed toggle', () => {
      openMenu()

      fireEvent.click(screen.getByRole('menuitem', { name: action }))
      updateGlobalFilterMock.mock.calls[0][1].onError()

      expect(pushMock).toHaveBeenCalledWith('common.error', 'error')
    })
  })

  it('shows the disabled status only for a disabled filter', () => {
    const { rerender } = render(<GlobalFiltersTab />)
    expect(screen.queryByText('globalFiltersTab.disabledStatus')).not.toBeInTheDocument()

    filters[0].isEnabled = false
    rerender(<GlobalFiltersTab />)

    expect(screen.getByText('globalFiltersTab.disabledStatus')).toBeInTheDocument()
  })

  it('disables the toggle while an update is pending', () => {
    isUpdatePending = true
    openMenu()

    expect(screen.getByRole('menuitem', { name: 'globalFiltersTab.disableFilter' })).toBeDisabled()
  })

  it('asks for confirmation before deleting a global filter', () => {
    render(<GlobalFiltersTab />)

    const row = screen.getByRole('listitem')
    fireEvent.click(within(row).getByRole('button', { name: 'common.moreOptions' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'globalFiltersTab.deleteFilter' }))

    expect(deleteGlobalFilterMock).not.toHaveBeenCalled()
    expect(
      screen.getByRole('dialog', { name: 'deleteFilterDialog.globalTitle' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'common.delete' }))

    expect(deleteGlobalFilterMock).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        onSuccess: expect.any(Function),
        onError: expect.any(Function),
      }),
    )
  })
})
