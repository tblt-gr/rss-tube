import { useMutation } from '@tanstack/react-query'
import { api } from '@/lib/api'

export function useUpdateVideoPosition() {
  return useMutation({
    mutationFn: ({ videoId, position }: { videoId: number; position: number }) =>
      api.patch<void>(`/videos/${videoId}/position`, { position }),
    onError: (err) => {
      if (import.meta.env.DEV) console.warn('[useUpdateVideoPosition] failed:', err)
    },
  })
}
