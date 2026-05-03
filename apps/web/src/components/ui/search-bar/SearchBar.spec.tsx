import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SearchBar } from './SearchBar'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}))

describe('SearchBar', () => {
  it('renders the input with provided placeholder', () => {
    render(
      <SearchBar
        value=""
        onChange={vi.fn()}
        placeholder="Search here"
        ariaLabel="Search videos"
      />,
    )
    expect(screen.getByPlaceholderText('Search here')).toBeInTheDocument()
  })

  it('calls onChange when input value changes', () => {
    const onChange = vi.fn()
    render(
      <SearchBar value="" onChange={onChange} placeholder="Search" ariaLabel="Search videos" />,
    )
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'hello' } })
    expect(onChange).toHaveBeenCalledWith('hello')
  })

  it('does not render clear button when value is empty', () => {
    render(
      <SearchBar value="" onChange={vi.fn()} placeholder="Search" ariaLabel="Search videos" />,
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('renders clear button when value is non-empty', () => {
    render(
      <SearchBar
        value="hello"
        onChange={vi.fn()}
        placeholder="Search"
        ariaLabel="Search videos"
      />,
    )
    expect(screen.getByRole('button')).toBeInTheDocument()
  })

  it('calls onChange with empty string when clear button is clicked', () => {
    const onChange = vi.fn()
    render(
      <SearchBar
        value="hello"
        onChange={onChange}
        placeholder="Search"
        ariaLabel="Search videos"
      />,
    )
    fireEvent.click(screen.getByRole('button'))
    expect(onChange).toHaveBeenCalledWith('')
  })

  it('renders a search landmark element', () => {
    const { container } = render(
      <SearchBar value="" onChange={vi.fn()} placeholder="Search" ariaLabel="Search videos" />,
    )
    expect(container.querySelector('search')).toBeInTheDocument()
  })
})
