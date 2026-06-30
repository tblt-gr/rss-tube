import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AddExternalVideoDialog } from '@/features/playlists/dialogs/AddExternalVideoDialog'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) => {
      if (key === 'addExternalVideoDialog.ariaLabel') {
        return `Add video to ${String(opts?.playlistName)}`
      }
      return key
    },
  }),
}))

vi.mock('@/api/channels', () => ({
  useCreateChannel: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/api/playlists', () => ({
  useAddExternalVideoToPlaylist: () => ({
    mutate: vi.fn(),
    isPending: false,
    error: null,
  }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (state: { push: () => void }) => unknown) =>
    selector({ push: vi.fn() }),
}))

describe('AddExternalVideoDialog', () => {
  it('includes the playlist name in the dialog accessible name', () => {
    render(
      <AddExternalVideoDialog
        playlistSlug="road-trip"
        playlistName="Road Trip"
        onClose={vi.fn()}
      />,
    )

    expect(screen.getByRole('dialog', { name: 'Add video to Road Trip' })).toBeInTheDocument()
    expect(screen.getByText('addExternalVideoDialog.title')).toBeInTheDocument()
  })
})
