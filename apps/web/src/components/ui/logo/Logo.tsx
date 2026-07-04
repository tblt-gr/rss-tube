import { useThemeStore } from '@/stores/theme-store'

interface LogoProps {
  className?: string
}

export function Logo({ className }: LogoProps) {
  const theme = useThemeStore((s) => s.theme)
  return (
    <img
      className={className}
      src={theme === 'light' ? '/icons/RssTube-logo.dark.png' : '/icons/RssTube-logo.png'}
      alt="RssTube Logo"
    />
  )
}
