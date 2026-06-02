import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ConfigTab } from './ConfigTab'

const mockMutate = vi.fn()
const mockPush = vi.fn()

vi.mock('@/api/settings', () => {
  const settingsData = {
    refreshIntervalMinutes: 15,
    feedPeriodDays: 7,
    feedColumns: 4,
    defaultPlaybackSpeed: 1.0,
    hideNoDescriptionGlobal: false,
    autoDeleteEnabled: false,
    hideWatchedGlobal: false,
    skipShortsOnImport: false,
  }
  return {
    useSettings: () => ({ data: settingsData }),
    useUpdateSettings: () => ({ mutate: mockMutate, isPending: false }),
  }
})

vi.mock('@/api/data', () => ({
  exportSettings: vi.fn(),
  exportAll: vi.fn(),
  useImportSettings: () => ({ mutate: vi.fn(), isPending: false }),
  useImportAll: () => ({ mutate: vi.fn(), isPending: false }),
  useResetAll: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

function renderConfigTab() {
  const queryClient = new QueryClient()
  return render(
    <QueryClientProvider client={queryClient}>
      <ConfigTab />
    </QueryClientProvider>,
  )
}

describe('ConfigTab', () => {
  beforeEach(() => {
    mockMutate.mockClear()
  })

  it('renders all form fields', () => {
    renderConfigTab()

    expect(screen.getByLabelText(/configTab.refreshIntervalLabel/)).toBeInTheDocument()
    expect(screen.getByLabelText(/configTab.feedPeriodLabel/)).toBeInTheDocument()
    expect(screen.getByLabelText(/configTab.feedColumnsLabel/)).toBeInTheDocument()
    expect(screen.getByLabelText(/configTab.playbackSpeedLabel/)).toBeInTheDocument()
  })

  it('explains that hiding watched videos is a reversible display filter', () => {
    renderConfigTab()

    expect(screen.getByText('configTab.hideWatchedHint')).toBeInTheDocument()
  })

  it('shows validation error when refresh interval is below 5', async () => {
    const user = userEvent.setup()
    renderConfigTab()

    const input = screen.getByLabelText(/configTab.refreshIntervalLabel/)
    fireEvent.change(input, { target: { value: '3' } })

    const [feedSaveButton] = screen.getAllByRole('button', { name: /configTab.saveButton/ })
    await user.click(feedSaveButton)

    expect(screen.getByText('configTab.validationMinRefresh')).toBeInTheDocument()
    expect(mockMutate).not.toHaveBeenCalled()
  })

  it('shows validation error when refresh interval exceeds 1440', async () => {
    const user = userEvent.setup()
    renderConfigTab()

    const input = screen.getByLabelText(/configTab.refreshIntervalLabel/)
    fireEvent.change(input, { target: { value: '9999' } })

    const [feedSaveButton] = screen.getAllByRole('button', { name: /configTab.saveButton/ })
    await user.click(feedSaveButton)

    expect(screen.getByText('configTab.validationMaxRefresh')).toBeInTheDocument()
    expect(mockMutate).not.toHaveBeenCalled()
  })

  it('shows validation error when feed period exceeds 365', async () => {
    const user = userEvent.setup()
    renderConfigTab()

    const input = screen.getByLabelText(/configTab.feedPeriodLabel/)
    fireEvent.change(input, { target: { value: '400' } })

    const [feedSaveButton] = screen.getAllByRole('button', { name: /configTab.saveButton/ })
    await user.click(feedSaveButton)

    expect(screen.getByText('configTab.validationMaxPeriod')).toBeInTheDocument()
    expect(mockMutate).not.toHaveBeenCalled()
  })

  it('calls feed mutation on valid feed submit', async () => {
    const user = userEvent.setup()
    renderConfigTab()

    const [feedSaveButton] = screen.getAllByRole('button', { name: /configTab.saveButton/ })
    await user.click(feedSaveButton)

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        refreshIntervalMinutes: 15,
        feedPeriodDays: 7,
      }),
      expect.any(Object),
    )
  })

  it('submits the skip shorts import setting', async () => {
    const user = userEvent.setup()
    renderConfigTab()

    await user.click(screen.getByLabelText(/configTab.skipShortsOnImportLabel/))
    const [feedSaveButton] = screen.getAllByRole('button', { name: /configTab.saveButton/ })
    await user.click(feedSaveButton)

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        skipShortsOnImport: true,
      }),
      expect.any(Object),
    )
  })

  it('calls interface mutation on valid interface submit', async () => {
    const user = userEvent.setup()
    renderConfigTab()

    const saveButtons = screen.getAllByRole('button', { name: /configTab.saveButton/ })
    await user.click(saveButtons[1])

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        feedColumns: 4,
        defaultPlaybackSpeed: 1.0,
      }),
      expect.any(Object),
    )
  })
})
