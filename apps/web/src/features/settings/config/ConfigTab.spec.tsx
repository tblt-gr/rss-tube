import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ConfigTab } from '@/features/settings/config/ConfigTab'
import { useThemeStore } from '@/stores/theme-store'

const mockMutate = vi.fn()
const mockPush = vi.fn()
const metadataTriggerMock = vi.fn()
const metadataCancelMock = vi.fn()
let metadataRefreshState = {
  trigger: metadataTriggerMock,
  cancel: metadataCancelMock,
  isRefreshing: false,
  isCancelling: false,
  progress: { current: 0, total: 0 },
}

const settingsData = {
  refreshIntervalMinutes: 15,
  feedPeriodDays: 7,
  feedColumns: 4,
  defaultPlaybackSpeed: 1.0,
  hideNoDescriptionGlobal: false,
  autoDeleteEnabled: false,
  hideWatchedGlobal: false,
  skipShortsOnImport: true,
  themePalette: 'ember',
  accentColor: null,
}

vi.mock('@/api/settings', () => ({
  useSettings: () => ({ data: settingsData }),
  useUpdateSettings: () => ({ mutate: mockMutate }),
}))

vi.mock('@/api/data', () => ({
  exportSettings: vi.fn(),
  exportAll: vi.fn(),
  importAllStream: vi.fn(),
  refreshAppData: vi.fn(),
  useImportSettings: () => ({ mutate: vi.fn(), isPending: false }),
  useResetAll: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

vi.mock('@/hooks/use-channels-metadata-refresh', () => ({
  useChannelsMetadataRefresh: () => metadataRefreshState,
}))

vi.mock('@/hooks/use-videos-metadata-backfill', () => ({
  useVideosMetadataBackfill: () => ({
    trigger: vi.fn(),
    cancel: vi.fn(),
    isRefreshing: false,
    isCancelling: false,
    progress: { current: 0, total: 0 },
  }),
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
    mockMutate.mockReset()
    mockPush.mockClear()
    metadataTriggerMock.mockClear()
    metadataCancelMock.mockClear()
    metadataRefreshState = {
      trigger: metadataTriggerMock,
      cancel: metadataCancelMock,
      isRefreshing: false,
      isCancelling: false,
      progress: { current: 0, total: 0 },
    }
    useThemeStore.getState().setAppearance({ palette: 'ember', accentColor: null })
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders all form fields', () => {
    renderConfigTab()

    expect(screen.getByLabelText(/configTab.refreshIntervalLabel/)).toBeInTheDocument()
    expect(screen.getByLabelText(/configTab.feedPeriodLabel/)).toBeInTheDocument()
    expect(screen.getByLabelText(/configTab.feedColumnsLabel/)).toBeInTheDocument()
    expect(screen.getByLabelText(/configTab.playbackSpeedLabel/)).toBeInTheDocument()
  })

  it('does not render a save button for feed or interface sections', () => {
    renderConfigTab()

    expect(screen.queryByRole('button', { name: /configTab.saveButton/ })).not.toBeInTheDocument()
  })

  it('explains that hiding watched videos is a reversible display filter', () => {
    renderConfigTab()

    expect(screen.getByText('configTab.hideWatchedHint')).toBeInTheDocument()
  })

  it('shows validation error when refresh interval is below 5 and does not call mutate', () => {
    renderConfigTab()

    const input = screen.getByLabelText(/configTab.refreshIntervalLabel/)
    fireEvent.change(input, { target: { value: '3' } })

    expect(screen.getByText('configTab.validationMinRefresh')).toBeInTheDocument()
    act(() => vi.runAllTimers())
    expect(mockMutate).not.toHaveBeenCalled()
  })

  it('shows validation error when refresh interval exceeds 1440 and does not call mutate', () => {
    renderConfigTab()

    const input = screen.getByLabelText(/configTab.refreshIntervalLabel/)
    fireEvent.change(input, { target: { value: '9999' } })

    expect(screen.getByText('configTab.validationMaxRefresh')).toBeInTheDocument()
    act(() => vi.runAllTimers())
    expect(mockMutate).not.toHaveBeenCalled()
  })

  it('shows validation error when feed period exceeds 365 and does not call mutate', () => {
    renderConfigTab()

    const input = screen.getByLabelText(/configTab.feedPeriodLabel/)
    fireEvent.change(input, { target: { value: '400' } })

    expect(screen.getByText('configTab.validationMaxPeriod')).toBeInTheDocument()
    act(() => vi.runAllTimers())
    expect(mockMutate).not.toHaveBeenCalled()
  })

  it('debounces refresh interval changes and calls mutate with only that field', () => {
    renderConfigTab()

    const input = screen.getByLabelText(/configTab.refreshIntervalLabel/)
    fireEvent.change(input, { target: { value: '30' } })

    expect(mockMutate).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(500))

    expect(mockMutate).toHaveBeenCalledTimes(1)
    expect(mockMutate).toHaveBeenCalledWith({ refreshIntervalMinutes: 30 }, expect.any(Object))
  })

  it('debounces feed period changes and calls mutate with only that field', () => {
    renderConfigTab()

    const input = screen.getByLabelText(/configTab.feedPeriodLabel/)
    fireEvent.change(input, { target: { value: '14' } })

    act(() => vi.advanceTimersByTime(500))

    expect(mockMutate).toHaveBeenCalledWith({ feedPeriodDays: 14 }, expect.any(Object))
  })

  it('debounces feed columns changes and calls mutate with only that field', () => {
    renderConfigTab()

    const input = screen.getByLabelText(/configTab.feedColumnsLabel/)
    fireEvent.change(input, { target: { value: '6' } })

    act(() => vi.advanceTimersByTime(500))

    expect(mockMutate).toHaveBeenCalledWith({ feedColumns: 6 }, expect.any(Object))
  })

  it('debounces playback speed changes and calls mutate with only that field', () => {
    renderConfigTab()

    const slider = screen.getByLabelText(/configTab.playbackSpeedLabel/)
    fireEvent.change(slider, { target: { value: '1.5' } })

    act(() => vi.advanceTimersByTime(500))

    expect(mockMutate).toHaveBeenCalledWith({ defaultPlaybackSpeed: 1.5 }, expect.any(Object))
  })

  it('saves skip shorts import immediately on checkbox change', () => {
    renderConfigTab()

    const checkbox = screen.getByLabelText(/configTab.skipShortsOnImportLabel/)
    fireEvent.click(checkbox)

    expect(mockMutate).toHaveBeenCalledWith({ skipShortsOnImport: false }, expect.any(Object))
  })

  it('saves hide no description immediately on checkbox change', () => {
    renderConfigTab()

    const checkbox = screen.getByLabelText(/configTab.hideNoDescriptionLabel/)
    fireEvent.click(checkbox)

    expect(mockMutate).toHaveBeenCalledWith({ hideNoDescriptionGlobal: true }, expect.any(Object))
  })

  it('saves hide watched videos immediately on checkbox change', () => {
    renderConfigTab()

    fireEvent.click(screen.getByLabelText(/configTab.hideWatchedLabel/))

    expect(mockMutate).toHaveBeenCalledWith({ hideWatchedGlobal: true }, expect.any(Object))
  })

  it('saves auto delete immediately on checkbox change', () => {
    renderConfigTab()

    fireEvent.click(screen.getByLabelText(/configTab.autoDeleteLabel/))

    expect(mockMutate).toHaveBeenCalledWith({ autoDeleteEnabled: true }, expect.any(Object))
  })

  it('shows saving indicator while mutate is in flight and hides it on success', () => {
    let capturedCallbacks: { onSuccess: (s: typeof settingsData) => void } | null = null
    mockMutate.mockImplementation(
      (_dto: unknown, cbs: { onSuccess: (s: typeof settingsData) => void }) => {
        capturedCallbacks = cbs
      },
    )

    renderConfigTab()

    const input = screen.getByLabelText(/configTab.refreshIntervalLabel/)
    fireEvent.change(input, { target: { value: '30' } })
    act(() => vi.advanceTimersByTime(500))

    expect(screen.getByText('configTab.saving')).toBeInTheDocument()

    act(() => capturedCallbacks!.onSuccess({ ...settingsData, refreshIntervalMinutes: 30 }))

    expect(screen.queryByText('configTab.saving')).not.toBeInTheDocument()
  })

  it('resets debounce timer when same field changes rapidly', () => {
    renderConfigTab()

    const input = screen.getByLabelText(/configTab.refreshIntervalLabel/)
    fireEvent.change(input, { target: { value: '20' } })
    act(() => vi.advanceTimersByTime(300))
    fireEvent.change(input, { target: { value: '25' } })
    act(() => vi.advanceTimersByTime(500))

    expect(mockMutate).toHaveBeenCalledTimes(1)
    expect(mockMutate).toHaveBeenCalledWith({ refreshIntervalMinutes: 25 }, expect.any(Object))
  })

  it('triggers a bulk channel metadata refresh from the feed card button', () => {
    renderConfigTab()

    fireEvent.click(screen.getByRole('button', { name: 'configTab.refreshChannelsMetadataButton' }))

    expect(metadataTriggerMock).toHaveBeenCalledTimes(1)
  })

  it('shows a cancel button and triggers cancellation while running', () => {
    metadataRefreshState = {
      trigger: metadataTriggerMock,
      cancel: metadataCancelMock,
      isRefreshing: true,
      isCancelling: false,
      progress: { current: 1, total: 4 },
    }

    renderConfigTab()

    const cancelButton = screen.getByRole('button', {
      name: 'configTab.refreshChannelsMetadataCancelButton',
    })
    expect(cancelButton).toBeEnabled()
    fireEvent.click(cancelButton)
    expect(metadataCancelMock).toHaveBeenCalledTimes(1)
  })

  it('disables the cancel button until the backend confirms the job is running', () => {
    metadataRefreshState = {
      trigger: metadataTriggerMock,
      cancel: metadataCancelMock,
      isRefreshing: true,
      isCancelling: false,
      progress: { current: 0, total: 0 },
    }

    renderConfigTab()

    expect(
      screen.getByRole('button', { name: 'configTab.refreshChannelsMetadataCancelButton' }),
    ).toBeDisabled()
  })

  it('shows error toast and reverts form on save failure', () => {
    mockMutate.mockImplementation((_dto: unknown, callbacks: { onError: () => void }) => {
      callbacks.onError()
    })

    renderConfigTab()

    const input = screen.getByLabelText(/configTab.refreshIntervalLabel/)
    fireEvent.change(input, { target: { value: '60' } })
    act(() => vi.advanceTimersByTime(500))

    expect(mockPush).toHaveBeenCalledWith('configTab.saveError', 'error')
    expect((input as HTMLInputElement).value).toBe('15')
  })

  it('applies a palette immediately and saves it', () => {
    renderConfigTab()

    fireEvent.click(screen.getByRole('radio', { name: /themePicker.palette_tide/ }))

    expect(document.documentElement.getAttribute('data-palette')).toBe('tide')
    expect(mockMutate).toHaveBeenCalledWith({ themePalette: 'tide' }, expect.any(Object))
  })

  it('debounces the custom accent colour and saves only that field', () => {
    renderConfigTab()

    fireEvent.change(screen.getByLabelText('themePicker.accentLabel'), {
      target: { value: '#1a237e' },
    })
    expect(mockMutate).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(500))

    expect(useThemeStore.getState().accentColor).toBe('#1a237e')
    expect(mockMutate).toHaveBeenCalledWith({ accentColor: '#1a237e' }, expect.any(Object))
  })

  it('restores the saved palette when saving it fails', () => {
    mockMutate.mockImplementation((_dto: unknown, callbacks: { onError: () => void }) => {
      callbacks.onError()
    })
    renderConfigTab()

    fireEvent.click(screen.getByRole('radio', { name: /themePicker.palette_ink/ }))

    expect(mockPush).toHaveBeenCalledWith('configTab.saveError', 'error')
    expect(document.documentElement.getAttribute('data-palette')).toBe('ember')
  })

  it('sends the pending debounced changes when the page unmounts', () => {
    const { unmount } = renderConfigTab()

    fireEvent.change(screen.getByLabelText(/configTab.feedColumnsLabel/), {
      target: { value: '6' },
    })
    fireEvent.change(screen.getByLabelText('themePicker.accentLabel'), {
      target: { value: '#1a237e' },
    })
    unmount()

    expect(mockMutate).toHaveBeenCalledTimes(1)
    expect(mockMutate).toHaveBeenCalledWith({ feedColumns: 6, accentColor: '#1a237e' })
  })

  it('drops a pending change that became invalid before the page unmounts', () => {
    const { unmount } = renderConfigTab()
    const input = screen.getByLabelText(/configTab.feedColumnsLabel/)

    fireEvent.change(input, { target: { value: '6' } })
    fireEvent.change(input, { target: { value: '0' } })
    unmount()

    expect(mockMutate).not.toHaveBeenCalled()
  })
})
