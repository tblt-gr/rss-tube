import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SearchBar } from './SearchBar'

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
})