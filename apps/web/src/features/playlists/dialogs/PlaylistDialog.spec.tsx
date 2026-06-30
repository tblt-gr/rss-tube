import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PlaylistDialog } from '@/features/playlists/dialogs/PlaylistDialog'

const mockCreate = vi.fn()
const mockUpdate = vi.fn()
const mockPush = vi.fn()

vi.mock('@/api/playlists', () => ({
  useCreatePlaylist: () => ({
    mutate: mockCreate,
    isPending: false,
    error: null,
  }),
  useUpdatePlaylist: () => ({
    mutate: mockUpdate,
    isPending: false,
    error: null,
  }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

describe('PlaylistDialog', () => {
  beforeEach(() => {
    mockCreate.mockReset()
    mockUpdate.mockReset()
    mockPush.mockReset()
  })

  it('renders create mode by default', () => {
    render(<PlaylistDialog onClose={vi.fn()} />)
    expect(screen.getByText('playlistDialog.createTitle')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /common.create/i })).toBeInTheDocument()
  })

  it('renders rename mode when playlist is provided', () => {
    render(<PlaylistDialog onClose={vi.fn()} playlist={{ slug: 'old-name', name: 'Old Name' }} />)
    expect(screen.getByText('playlistDialog.renameTitle')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Old Name')).toBeInTheDocument()
  })

  it('calls create mutation on submit in create mode', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<PlaylistDialog onClose={onClose} />)

    const input = screen.getByLabelText('playlistDialog.namePlaceholder')
    await user.type(input, 'My Playlist')
    await user.click(screen.getByRole('button', { name: /common.create/i }))

    expect(mockCreate).toHaveBeenCalledWith(
      { name: 'My Playlist' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('calls update mutation with slug on submit in rename mode', async () => {
    const user = userEvent.setup()
    render(<PlaylistDialog onClose={vi.fn()} playlist={{ slug: 'old', name: 'Old' }} />)

    const input = screen.getByDisplayValue('Old')
    await user.clear(input)
    await user.type(input, 'New Name')
    await user.click(screen.getByRole('button', { name: /common.rename/i }))

    expect(mockUpdate).toHaveBeenCalledWith(
      { slug: 'old', name: 'New Name' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('closes on cancel click', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<PlaylistDialog onClose={onClose} />)

    await user.click(screen.getByText('common.cancel'))
    expect(onClose).toHaveBeenCalled()
  })

  it('disables submit when input is empty', () => {
    render(<PlaylistDialog onClose={vi.fn()} />)
    expect(screen.getByRole('button', { name: /common.create/i })).toBeDisabled()
  })

  it('pushes playlistCreated toast on successful create', async () => {
    const user = userEvent.setup()
    render(<PlaylistDialog onClose={vi.fn()} />)

    const input = screen.getByLabelText('playlistDialog.namePlaceholder')
    await user.type(input, 'My Playlist')
    await user.click(screen.getByRole('button', { name: /common.create/i }))

    const [, options] = mockCreate.mock.calls[0]
    act(() => options.onSuccess())

    expect(mockPush).toHaveBeenCalledWith('toast.playlistCreated')
  })

  it('pushes playlistRenamed toast on successful rename and calls onRenameSuccess', async () => {
    const user = userEvent.setup()
    const onRenameSuccess = vi.fn()
    render(
      <PlaylistDialog
        onClose={vi.fn()}
        onRenameSuccess={onRenameSuccess}
        playlist={{ slug: 'old', name: 'Old' }}
      />,
    )

    const input = screen.getByDisplayValue('Old')
    await user.clear(input)
    await user.type(input, 'New Name')
    await user.click(screen.getByRole('button', { name: /common.rename/i }))

    const [, options] = mockUpdate.mock.calls[0]
    act(() => options.onSuccess({ slug: 'new-name', name: 'New Name' }))

    expect(mockPush).toHaveBeenCalledWith('toast.playlistRenamed')
    expect(onRenameSuccess).toHaveBeenCalledWith('new-name')
  })
})
