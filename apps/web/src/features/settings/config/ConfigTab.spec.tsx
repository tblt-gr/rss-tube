import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ConfigTab } from './ConfigTab'

const mockMutate = vi.fn()
const mockPush = vi.fn()

vi.mock('@/api/settings', () => {
  const settingsData = {
    refreshIntervalMinutes: 15,
    feedPeriodDays: 7,
    videosPerPage: 30,
    defaultPlaybackSpeed: 1.0,
    hideNoDescriptionGlobal: false,
    autoDeleteEnabled: false,
    hideWatchedGlobal: false,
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

async function expandSections(user: ReturnType<typeof userEvent.setup>) {
  const sectionButtons = screen.getAllByRole('button', { name: /configTab\.section/ })
  for (const btn of sectionButtons) {
    await user.click(btn)
  }
}

describe('ConfigTab', () => {
  beforeEach(() => {
    mockMutate.mockClear()
  })

  it('renders all form fields', async () => {
    const user = userEvent.setup()
    renderConfigTab()
    await expandSections(user)

    expect(screen.getByLabelText(/configTab.refreshIntervalLabel/)).toBeInTheDocument()
    expect(screen.getByLabelText(/configTab.feedPeriodLabel/)).toBeInTheDocument()
    expect(screen.getByLabelText(/configTab.videosPerPageLabel/)).toBeInTheDocument()
    expect(screen.getByLabelText(/configTab.playbackSpeedLabel/)).toBeInTheDocument()
  })

  it('shows validation error when refresh interval is below 5', async () => {
    const user = userEvent.setup()
    renderConfigTab()
    await expandSections(user)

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
    await expandSections(user)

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
    await expandSections(user)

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
    await expandSections(user)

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

  it('calls interface mutation on valid interface submit', async () => {
    const user = userEvent.setup()
    renderConfigTab()
    await expandSections(user)

    const saveButtons = screen.getAllByRole('button', { name: /configTab.saveButton/ })
    await user.click(saveButtons[1])

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        videosPerPage: 30,
        defaultPlaybackSpeed: 1.0,
      }),
      expect.any(Object),
    )
  })
})
