import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vitest'
import { Header } from './header'

vi.mock('@/hooks/use-refresh', () => ({
  useRefresh: () => ({
    trigger: vi.fn(),
    isRefreshing: false,
    progress: { current: 0, total: 0 },
    error: null,
    clearError: vi.fn(),
  }),
}))

describe('Header YouTube search', () => {
  let windowOpenSpy: MockInstance

  beforeEach(() => {
    windowOpenSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
  })

  afterEach(() => {
    windowOpenSpy.mockRestore()
  })

  it('opens YouTube search in new tab on form submit via Enter', async () => {
    const user = userEvent.setup()
    render(<Header onMenuToggle={vi.fn()} onSettingsOpen={vi.fn()} />)

    const input = screen.getByRole('textbox', { name: /header.searchAriaLabel/i })
    await user.type(input, 'test query{Enter}')

    expect(windowOpenSpy).toHaveBeenCalledWith(
      'https://www.youtube.com/results?search_query=test%20query',
      '_blank',
      'noopener,noreferrer',
    )
  })

  it('opens YouTube search in new tab on button click', async () => {
    const user = userEvent.setup()
    render(<Header onMenuToggle={vi.fn()} onSettingsOpen={vi.fn()} />)

    const input = screen.getByRole('textbox', { name: /header.searchAriaLabel/i })
    const button = screen.getByRole('button', { name: /header.searchSubmitAriaLabel/i })

    await user.type(input, 'react hooks')
    await user.click(button)

    expect(windowOpenSpy).toHaveBeenCalledWith(
      'https://www.youtube.com/results?search_query=react%20hooks',
      '_blank',
      'noopener,noreferrer',
    )
  })

  it('clears the input after a successful search', async () => {
    const user = userEvent.setup()
    render(<Header onMenuToggle={vi.fn()} onSettingsOpen={vi.fn()} />)

    const input = screen.getByRole('textbox', { name: /header.searchAriaLabel/i })
    await user.type(input, 'test{Enter}')

    expect(windowOpenSpy).toHaveBeenCalledOnce()
    expect(input).toHaveValue('')
  })

  it('does not open YouTube for empty or whitespace-only query', async () => {
    const user = userEvent.setup()
    render(<Header onMenuToggle={vi.fn()} onSettingsOpen={vi.fn()} />)

    const input = screen.getByRole('textbox', { name: /header.searchAriaLabel/i })
    await user.type(input, '   {Enter}')

    expect(windowOpenSpy).not.toHaveBeenCalled()
  })
})
