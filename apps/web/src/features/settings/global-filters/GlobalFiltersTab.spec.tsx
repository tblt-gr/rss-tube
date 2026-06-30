import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GlobalFilter } from '@shared/schemas/global-filter.schema'
import { GlobalFiltersTab } from '@/features/settings/global-filters/GlobalFiltersTab'

const deleteGlobalFilterMock = vi.fn()

const filters: GlobalFilter[] = [
  {
    id: 7,
    field: 'TITLE',
    expressions: ['ads'],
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
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: () => vi.fn(),
}))

describe('GlobalFiltersTab', () => {
  beforeEach(() => {
    deleteGlobalFilterMock.mockReset()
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
