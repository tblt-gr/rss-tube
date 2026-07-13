import { act, render } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Video } from '@shared/schemas/video.schema'
import { usePageTitle } from '@/hooks/use-page-title'
import { useCategories } from '@/api/categories'
import { useChannelByYoutubeId } from '@/api/channels'
import { usePlaylist } from '@/api/playlists'
import { useAuthStore } from '@/stores/auth-store'
import { PLAYER_STATE, usePlayerStore } from '@/stores/player-store'

vi.mock('@/api/categories', () => ({
  useCategories: vi.fn(),
}))

vi.mock('@/api/channels', () => ({
  useChannelByYoutubeId: vi.fn(),
}))

vi.mock('@/api/playlists', () => ({
  usePlaylist: vi.fn(),
}))

const mockUseCategories = vi.mocked(useCategories)
const mockUseChannelByYoutubeId = vi.mocked(useChannelByYoutubeId)
const mockUsePlaylist = vi.mocked(usePlaylist)
const fullscreenVideo = { title: 'Fullscreen Video' } as Video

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
    document.title = 'RSSTube'
    useAuthStore.setState({ authEnabled: true })
    usePlayerStore.setState({
      currentVideo: null,
      playerState: PLAYER_STATE.HIDDEN,
      queue: [],
      currentPosition: 0,
      isPlaying: false,
      isMinimizing: false,
    })
    mockUseCategories.mockReturnValue({ data: [] } as unknown as ReturnType<
      typeof useCategories
    >)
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

  it('sets the not found title for unknown routes', () => {
    renderRoute('/truc')
    expect(document.title).toBe('pageTitle.notFound - RssTube')
  })

  it.each([
    ['/login', 'pageTitle.login'],
    ['/logout', 'pageTitle.logout'],
    ['/setup', 'pageTitle.setup'],
  ])('sets the auth title for %s when auth is enabled', (path, expected) => {
    renderRoute(path)

    expect(document.title).toBe(`${expected} - RssTube`)
  })

  it.each(['/login', '/logout', '/setup'])(
    'sets the not found title for %s when auth is disabled',
    (path) => {
      useAuthStore.setState({ authEnabled: false })

      renderRoute(path)

      expect(document.title).toBe('pageTitle.notFound - RssTube')
    },
  )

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

  it('uses the category name for category feed pages', () => {
    mockUseCategories.mockReturnValue({
      data: [{ id: '1', name: 'Tech News' }],
    } as unknown as ReturnType<typeof useCategories>)

    renderRoute('/subscriptions/tech-news')

    expect(document.title).toBe('Tech News - RssTube')
  })

  it('uses the current video title while the player is fullscreen', () => {
    usePlayerStore.setState({
      currentVideo: fullscreenVideo,
      playerState: PLAYER_STATE.FULLSCREEN,
    })

    renderRoute('/subscriptions')

    expect(document.title).toBe('Fullscreen Video - RssTube')
  })

  it('returns to the route title when the player leaves fullscreen', () => {
    usePlayerStore.setState({
      currentVideo: fullscreenVideo,
      playerState: PLAYER_STATE.FULLSCREEN,
    })

    const { rerender } = renderRoute('/subscriptions')

    act(() => {
      usePlayerStore.setState({ playerState: PLAYER_STATE.MINI })
    })
    rerender(
      <MemoryRouter
        initialEntries={['/subscriptions']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Routes>
          <Route path="*" element={<PageTitleProbe />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(document.title).toBe('pageTitle.feed - RssTube')
  })
})
