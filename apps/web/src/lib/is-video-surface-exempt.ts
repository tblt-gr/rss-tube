export function isVideoSurfaceExempt(target: EventTarget | null) {
  return target instanceof HTMLElement
    ? Boolean(target.closest('button, a, [data-video-surface-exempt="true"]'))
    : false
}
