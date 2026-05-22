import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GlobalFilter } from '@shared/schemas/global-filter.schema'
import { GlobalFiltersTab } from './GlobalFiltersTab'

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

  it('asks for confirmation before deleting a global filter', async () => {
    const user = userEvent.setup()
    render(<GlobalFiltersTab />)

    const row = screen.getByRole('listitem')
    await user.click(within(row).getByRole('button', { name: 'globalFiltersTab.deleteFilter' }))

    expect(deleteGlobalFilterMock).not.toHaveBeenCalled()
    expect(
      screen.getByRole('dialog', { name: 'deleteFilterDialog.globalTitle' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'common.delete' }))

    expect(deleteGlobalFilterMock).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        onSuccess: expect.any(Function),
        onError: expect.any(Function),
      }),
    )
  })
})
