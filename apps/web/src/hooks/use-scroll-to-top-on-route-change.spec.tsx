import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useScrollToTopOnRouteChange } from '@/hooks/use-scroll-to-top-on-route-change'

function ScrollProbe() {
  useScrollToTopOnRouteChange()
  const navigate = useNavigate()

  return (
    <button type="button" onClick={() => navigate('/channel/test')}>
      Navigate
    </button>
  )
}

describe('useScrollToTopOnRouteChange', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    window.scrollTo = vi.fn()
  })

  it('resets the window scroll when the route changes', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter initialEntries={['/subscriptions']}>
        <Routes>
          <Route path="/subscriptions" element={<ScrollProbe />} />
          <Route path="/channel/:id" element={<ScrollProbe />} />
        </Routes>
      </MemoryRouter>,
    )

    vi.mocked(window.scrollTo).mockClear()

    await user.click(document.querySelector('button') as HTMLButtonElement)

    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'auto' })
  })
})
