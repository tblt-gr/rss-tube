import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SearchBar } from '@/components/ui/search-bar/SearchBar'

const defaultProps = {
  value: '',
  onChange: vi.fn(),
  placeholder: 'Search here',
  ariaLabel: 'Search videos',
  clearAriaLabel: 'Clear search',
  submitAriaLabel: 'Submit search',
}

describe('SearchBar', () => {
  it('renders the input with provided placeholder', () => {
    render(<SearchBar {...defaultProps} />)
    expect(screen.getByPlaceholderText('Search here')).toBeInTheDocument()
  })

  it('calls onChange when input value changes', () => {
    const onChange = vi.fn()

    render(<SearchBar {...defaultProps} onChange={onChange} />)

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'hello' },
    })

    expect(onChange).toHaveBeenCalledWith('hello')
  })

  it('does not render clear button when value is empty', () => {
    render(<SearchBar {...defaultProps} />)

    expect(
      screen.queryByRole('button', { name: defaultProps.clearAriaLabel }),
    ).not.toBeInTheDocument()
  })

  it('renders clear button when value is non-empty', () => {
    render(<SearchBar {...defaultProps} value="hello" />)

    expect(
      screen.getByRole('button', { name: defaultProps.clearAriaLabel }),
    ).toBeInTheDocument()
  })

  it('calls onChange with empty string when clear button is clicked', () => {
    const onChange = vi.fn()

    render(<SearchBar {...defaultProps} value="hello" onChange={onChange} />)

    fireEvent.click(
      screen.getByRole('button', { name: defaultProps.clearAriaLabel }),
    )

    expect(onChange).toHaveBeenCalledWith('')
  })

  it('renders a search landmark element', () => {
    render(<SearchBar {...defaultProps} />)

    expect(screen.getByRole('search')).toBeInTheDocument()
  })

  it('submits search on Enter and opens YouTube', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    render(<SearchBar {...defaultProps} value="react hooks" />)

    fireEvent.submit(screen.getByRole('search'))

    expect(openSpy).toHaveBeenCalledWith(
      'https://www.youtube.com/results?search_query=react%20hooks',
      '_blank',
      'noopener,noreferrer',
    )

    openSpy.mockRestore()
  })

  it('submits search on button click and opens YouTube', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    render(<SearchBar {...defaultProps} value="test query" />)

    fireEvent.click(
      screen.getByRole('button', { name: defaultProps.submitAriaLabel }),
    )

    expect(openSpy).toHaveBeenCalledWith(
      'https://www.youtube.com/results?search_query=test%20query',
      '_blank',
      'noopener,noreferrer',
    )

    openSpy.mockRestore()
  })

  it('clears input after successful search', () => {
    const onChange = vi.fn()
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    render(
      <SearchBar {...defaultProps} value="test" onChange={onChange} />,
    )

    fireEvent.submit(screen.getByRole('search'))

    expect(openSpy).toHaveBeenCalledOnce()
    expect(onChange).toHaveBeenCalledWith('')

    openSpy.mockRestore()
  })

  it('does not open YouTube for empty or whitespace query', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    render(<SearchBar {...defaultProps} value="   " />)

    fireEvent.submit(screen.getByRole('search'))

    expect(openSpy).not.toHaveBeenCalled()

    openSpy.mockRestore()
  })

  it('calls onSearch with trimmed query when provided', () => {
    const onSearch = vi.fn()

    render(<SearchBar {...defaultProps} value="  react hooks  " onSearch={onSearch} />)

    fireEvent.submit(screen.getByRole('search'))

    expect(onSearch).toHaveBeenCalledWith('react hooks')
  })

  it('does not open YouTube when onSearch is provided', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    const onSearch = vi.fn()

    render(<SearchBar {...defaultProps} value="react hooks" onSearch={onSearch} />)

    fireEvent.submit(screen.getByRole('search'))

    expect(openSpy).not.toHaveBeenCalled()

    openSpy.mockRestore()
  })

  it('does not clear input when onSearch is provided', () => {
    const onChange = vi.fn()
    const onSearch = vi.fn()

    render(<SearchBar {...defaultProps} value="react hooks" onChange={onChange} onSearch={onSearch} />)

    fireEvent.submit(screen.getByRole('search'))

    expect(onChange).not.toHaveBeenCalledWith('')
  })
})
