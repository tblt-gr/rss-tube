import { useThemeStore } from '@/stores/theme-store'

interface LogoProps {
  className?: string
}

export function Logo({ className }: LogoProps) {
  const theme = useThemeStore((s) => s.theme)
  return (
    <img
      className={className}
      src={theme === 'light' ? '/icons/logo-on-light.svg' : '/icons/logo-on-dark.svg'}
      alt="RssTube"
    />
  )
}
