import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/lib/api'

describe('api client', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 204,
      }),
    )
  })

  it('does not send a JSON content type for DELETE requests without a body', async () => {
    await api.delete('/playlists/wl/videos/165')

    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/playlists\/wl\/videos\/165$/),
      expect.objectContaining({
        method: 'DELETE',
        headers: expect.not.objectContaining({
          'Content-Type': 'application/json',
        }),
      }),
    )
  })

  it('resolves to undefined for an accepted response with an empty body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 202,
        text: () => Promise.resolve(''),
      }),
    )

    await expect(api.post('/channels/refresh-all-metadata', {})).resolves.toBeUndefined()
  })
})
