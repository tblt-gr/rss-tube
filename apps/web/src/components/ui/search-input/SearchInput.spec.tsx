import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SearchInput } from '@/components/ui/search-input/SearchInput'

const defaultProps = {
  value: '',
  onChange: vi.fn(),
  placeholder: 'Search here',
  ariaLabel: 'Search items',
}

describe('SearchInput', () => {
  it('renders the input with provided placeholder', () => {
    render(<SearchInput {...defaultProps} />)
    expect(screen.getByPlaceholderText('Search here')).toBeInTheDocument()
  })

  it('exposes the provided aria-label', () => {
    render(<SearchInput {...defaultProps} />)
    expect(screen.getByRole('searchbox', { name: 'Search items' })).toBeInTheDocument()
  })

  it('reflects the provided value', () => {
    render(<SearchInput {...defaultProps} value="hello" />)
    expect(screen.getByRole('searchbox')).toHaveValue('hello')
  })

  it('calls onChange when input value changes', () => {
    const onChange = vi.fn()

    render(<SearchInput {...defaultProps} onChange={onChange} />)

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'world' } })

    expect(onChange).toHaveBeenCalledWith('world')
  })

  it('merges custom className', () => {
    render(<SearchInput {...defaultProps} className="custom" />)
    expect(screen.getByRole('searchbox')).toHaveClass('custom')
  })
})
