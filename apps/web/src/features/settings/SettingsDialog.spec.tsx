import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SettingsDialog } from './SettingsDialog'

vi.mock('@/api/settings', () => ({
  useSettings: () => ({ data: undefined }),
  useUpdateSettings: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock('@/api/channels', () => ({
  useChannels: () => ({ data: [], isLoading: false }),
  useUpdateChannel: () => ({ mutate: vi.fn() }),
}))

function renderDialog(onClose = vi.fn()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return {
    onClose,
    ...render(
      <QueryClientProvider client={queryClient}>
        <SettingsDialog onClose={onClose} />
      </QueryClientProvider>,
    ),
  }
}

describe('SettingsDialog', () => {
  it('renders with role="dialog" and correct title', () => {
    renderDialog()

    const dialog = screen.getByRole('dialog')
    expect(dialog).toBeInTheDocument()
    expect(screen.getByText('settingsDialog.title')).toBeInTheDocument()
  })

  it('renders all three tabs', () => {
    renderDialog()

    expect(screen.getByRole('tab', { name: 'settingsDialog.tabChannels' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'settingsDialog.tabCategories' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'settingsDialog.tabConfig' })).toBeInTheDocument()
  })

  it('closes when Escape key is pressed', async () => {
    const user = userEvent.setup()
    const { onClose } = renderDialog()

    await user.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('close button calls onClose', async () => {
    const user = userEvent.setup()
    const { onClose } = renderDialog()

    const closeButton = screen.getByRole('button', { name: 'common.close' })
    await user.click(closeButton)

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('switches tab when a tab button is clicked', async () => {
    const user = userEvent.setup()
    renderDialog()

    const channelsTab = screen.getByRole('tab', { name: 'settingsDialog.tabChannels' })
    await user.click(channelsTab)

    expect(channelsTab).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('channelsTab.emptyState')).toBeInTheDocument()
  })
})
