import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemePicker } from '@/features/settings/config/theme-picker/ThemePicker'
import { useThemeStore } from '@/stores/theme-store'
import type { CustomAccent } from '@/lib/accent-color'

const customAccent: CustomAccent = {
  source: '#1a237e',
  dark: { accent: '#8c97e6', onAccent: '#000000' },
  light: { accent: '#1a237e', onAccent: '#ffffff' },
  logoTile: '#1a237e',
}

function renderPicker() {
  const onPaletteChange = vi.fn()
  const onAccentColorChange = vi.fn()
  render(
    <ThemePicker onPaletteChange={onPaletteChange} onAccentColorChange={onAccentColorChange} />,
  )
  return { onPaletteChange, onAccentColorChange }
}

describe('ThemePicker', () => {
  beforeEach(() => {
    useThemeStore.setState({
      theme: 'dark',
      palette: 'ember',
      accentColor: null,
      customAccent: null,
    })
  })

  it('offers every predefined palette with a preview in the current mode', () => {
    const { container } = render(
      <ThemePicker onPaletteChange={vi.fn()} onAccentColorChange={vi.fn()} />,
    )

    const radios = screen.getAllByRole('radio')
    expect(radios.map((radio) => (radio as HTMLInputElement).value)).toEqual([
      'ember',
      'tide',
      'ink',
      'classic',
    ])
    expect(screen.getByRole('radio', { name: /themePicker.palette_ember/ })).toBeChecked()
    const previews = container.querySelectorAll('[data-palette]')
    expect([...previews].map((preview) => preview.getAttribute('data-palette'))).toEqual([
      'ember',
      'tide',
      'ink',
      'classic',
    ])
    previews.forEach((preview) => expect(preview).toHaveAttribute('data-theme', 'dark'))
  })

  it('reports the palette the user selects', () => {
    const { onPaletteChange } = renderPicker()

    fireEvent.click(screen.getByRole('radio', { name: /themePicker.palette_classic/ }))

    expect(onPaletteChange).toHaveBeenCalledWith('classic')
  })

  it('reports a custom accent colour', () => {
    const { onAccentColorChange } = renderPicker()

    fireEvent.change(screen.getByLabelText('themePicker.accentLabel'), {
      target: { value: '#1a237e' },
    })

    expect(onAccentColorChange).toHaveBeenCalledWith('#1a237e')
  })

  it('shows the adjusted value and lets the user go back to the theme accent', () => {
    useThemeStore.setState({ accentColor: '#1a237e', customAccent })
    const { onAccentColorChange } = renderPicker()

    expect(screen.getByText('themePicker.accentAdjustedDark')).toBeInTheDocument()
    expect(screen.queryByText('themePicker.accentAdjustedLight')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'themePicker.accentReset' }))

    expect(onAccentColorChange).toHaveBeenCalledWith(null)
  })

  it('applies a valid hex code typed in, with or without the hash', () => {
    const { onAccentColorChange } = renderPicker()
    const hex = screen.getByLabelText('themePicker.accentHexLabel')

    fireEvent.change(hex, { target: { value: '1A237E' } })
    expect(onAccentColorChange).toHaveBeenLastCalledWith('#1a237e')

    fireEvent.change(hex, { target: { value: '#00897b' } })
    expect(onAccentColorChange).toHaveBeenLastCalledWith('#00897b')
  })

  it('ignores an incomplete hex code and flags it once the field is left', () => {
    const { onAccentColorChange } = renderPicker()
    const hex = screen.getByLabelText('themePicker.accentHexLabel')

    fireEvent.change(hex, { target: { value: '#1a2' } })
    expect(onAccentColorChange).not.toHaveBeenCalled()
    expect(screen.queryByText('themePicker.accentHexInvalid')).not.toBeInTheDocument()

    fireEvent.blur(hex)
    expect(screen.getByRole('alert')).toHaveTextContent('themePicker.accentHexInvalid')
  })

  it('shows the colour picked with the picker in the hex field', () => {
    useThemeStore.setState({ accentColor: '#1a237e', customAccent })
    renderPicker()

    expect(screen.getByLabelText('themePicker.accentHexLabel')).toHaveValue('#1a237e')
  })
})
