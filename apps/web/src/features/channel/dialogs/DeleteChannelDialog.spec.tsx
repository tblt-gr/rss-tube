import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Channel } from '@shared/schemas/channel.schema.ts'
import { DeleteChannelDialog } from '@/features/channel/dialogs/DeleteChannelDialog.tsx'

const mockMutate = vi.fn()
const mockPush = vi.fn()

vi.mock('@/api/channels', () => ({
  useDeleteChannel: () => ({
    mutate: mockMutate,
    isPending: false,
  }),
}))

vi.mock('@/stores/toast-store', () => ({
  useToastStore: (selector: (s: { push: typeof mockPush }) => unknown) =>
    selector({ push: mockPush }),
}))

const channel: Channel = {
  id: 12,
  name: 'Test Channel',
  avatarUrl: null,
  bannerUrl: null,
  categoryIds: [],
  muted: false,
  filterShorts: false,
  filterLive: false,
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
  youtubeChannelId: 'UC123',
}

describe('DeleteChannelDialog', () => {
  beforeEach(() => {
    mockMutate.mockReset()
    mockPush.mockReset()
  })

  it('sends the keepVideosInFeed option when confirmed', async () => {
    const user = userEvent.setup()
    render(<DeleteChannelDialog channel={channel} onClose={vi.fn()} />)

    await user.click(screen.getByRole('checkbox', { name: 'deleteChannelDialog.keepVideosInFeed' }))
    await user.click(screen.getByRole('button', { name: 'common.delete' }))

    expect(mockMutate).toHaveBeenCalledWith(
      { id: 12, keepVideosInFeed: true },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('defaults to removing feed videos when the checkbox is unchecked', async () => {
    const user = userEvent.setup()
    render(<DeleteChannelDialog channel={channel} onClose={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'common.delete' }))

    expect(mockMutate).toHaveBeenCalledWith(
      { id: 12, keepVideosInFeed: false },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })
})
