import { useEffect } from 'react'
import { useSearchStore } from '@/stores/search-store'

export function useSetSearchPlaceholder(placeholder: string | undefined): void {
  const setSearchPlaceholder = useSearchStore((s) => s.setSearchPlaceholder)

  useEffect(() => {
    if (!placeholder) {
      setSearchPlaceholder(null)
      return
    }
    setSearchPlaceholder(placeholder)
    return () => setSearchPlaceholder(null)
  }, [placeholder, setSearchPlaceholder])
}
