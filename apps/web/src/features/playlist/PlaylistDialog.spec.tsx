import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { PlaylistDialog } from './PlaylistDialog'

const mockCreate = vi.fn()
const mockUpdate = vi.fn()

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

describe('PlaylistDialog', () => {
  it('renders create mode by default', () => {
    render(<PlaylistDialog onClose={vi.fn()} />)
    expect(screen.getByText('Créer une playlist')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /créer/i })).toBeInTheDocument()
  })

  it('renders rename mode when playlist is provided', () => {
    render(<PlaylistDialog onClose={vi.fn()} playlist={{ id: 1, name: 'Old Name' }} />)
    expect(screen.getByText('Renommer la playlist')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Old Name')).toBeInTheDocument()
  })

  it('calls create mutation on submit in create mode', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<PlaylistDialog onClose={onClose} />)

    const input = screen.getByPlaceholderText('Nom de la playlist')
    await user.type(input, 'My Playlist')
    await user.click(screen.getByRole('button', { name: /créer/i }))

    expect(mockCreate).toHaveBeenCalledWith(
      { name: 'My Playlist' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('calls update mutation on submit in rename mode', async () => {
    const user = userEvent.setup()
    render(
      <PlaylistDialog onClose={vi.fn()} playlist={{ id: 5, name: 'Old' }} />,
    )

    const input = screen.getByDisplayValue('Old')
    await user.clear(input)
    await user.type(input, 'New Name')
    await user.click(screen.getByRole('button', { name: /renommer/i }))

    expect(mockUpdate).toHaveBeenCalledWith(
      { id: 5, name: 'New Name' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('closes on cancel click', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<PlaylistDialog onClose={onClose} />)

    await user.click(screen.getByText('Annuler'))
    expect(onClose).toHaveBeenCalled()
  })

  it('disables submit when input is empty', () => {
    render(<PlaylistDialog onClose={vi.fn()} />)
    expect(screen.getByRole('button', { name: /créer/i })).toBeDisabled()
  })
})
