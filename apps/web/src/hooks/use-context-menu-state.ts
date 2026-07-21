import { useCallback, useMemo, useState } from 'react'

interface ContextMenuState<T> {
  anchor: HTMLElement
  data: T
}

export function useContextMenuState<T>() {
  const [state, setState] = useState<ContextMenuState<T> | null>(null)

  const open = useCallback((anchor: HTMLElement, data: T) => {
    setState((prev) => (prev?.anchor === anchor ? null : { anchor, data }))
  }, [])

  const close = useCallback(() => {
    setState(null)
  }, [])

  return useMemo(
    () => ({
      isOpen: state !== null,
      anchor: state?.anchor ?? null,
      data: state?.data ?? null,
      open,
      close,
    }),
    [close, open, state],
  )
}
