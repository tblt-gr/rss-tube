import { render } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { usePageTitle } from './use-page-title'
import { useChannelByYoutubeId } from '@/api/channels'
import { usePlaylist } from '@/api/playlists'

vi.mock('@/api/channels', () => ({
  useChannelByYoutubeId: vi.fn(),
}))

vi.mock('@/api/playlists', () => ({
  usePlaylist: vi.fn(),
}))

const mockUseChannelByYoutubeId = vi.mocked(useChannelByYoutubeId)
const mockUsePlaylist = vi.mocked(usePlaylist)

function PageTitleProbe() {
  usePageTitle()
  return null
}

function renderRoute(initialEntry: string) {
  return render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="*" element={<PageTitleProbe />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('usePageTitle', () => {
  beforeEach(() => {
    document.title = 'RSS Tube'
    mockUseChannelByYoutubeId.mockReturnValue({ data: undefined } as unknown as ReturnType<
      typeof useChannelByYoutubeId
    >)
    mockUsePlaylist.mockReturnValue({ data: undefined } as unknown as ReturnType<
      typeof usePlaylist
    >)
  })

  it('sets the title for static pages', () => {
    renderRoute('/subscriptions')
    expect(document.title).toBe('pageTitle.feed - RssTube')
  })

  it('uses the channel name for channel pages', () => {
    mockUseChannelByYoutubeId.mockReturnValue({
      data: { name: 'Kurzgesagt' },
    } as unknown as ReturnType<typeof useChannelByYoutubeId>)

    renderRoute('/channel/UCsXVk37bltHxD1rDPwtNM8Q')

    expect(document.title).toBe('Kurzgesagt - RssTube')
  })

  it('uses the playlist display name for playlist pages', () => {
    mockUsePlaylist.mockReturnValue({
      data: { name: 'My Playlist', type: 'DEFAULT' },
    } as unknown as ReturnType<typeof usePlaylist>)

    renderRoute('/playlists/my-playlist')

    expect(document.title).toBe('My Playlist - RssTube')
  })
})
