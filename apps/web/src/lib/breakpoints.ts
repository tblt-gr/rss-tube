const PWA_TOUCH = '(display-mode: standalone) and (pointer: coarse)'

export const BREAKPOINT_WIDTH = {
  xs: 480,
  sm: 640,
  md: 768,
  lg: 900,
  xl: 1400,
} as const

export const MIN_BREAKPOINT_WIDTH = {
  '2xl': 2001,
  '3xl': 2201,
} as const

export type Breakpoint = keyof typeof BREAKPOINT_WIDTH
export type MinBreakpoint = keyof typeof MIN_BREAKPOINT_WIDTH

export const BREAKPOINT_QUERY = Object.fromEntries(
  Object.entries(BREAKPOINT_WIDTH).map(([name, width]) => [
    name,
    `(max-width: ${width}px), ${PWA_TOUCH}`,
  ]),
) as Record<Breakpoint, string>

export const MIN_BREAKPOINT_QUERY = Object.fromEntries(
  Object.entries(MIN_BREAKPOINT_WIDTH).map(([name, width]) => [name, `(min-width: ${width}px)`]),
) as Record<MinBreakpoint, string>
